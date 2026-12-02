// Redaction runs entirely in the browser. The admin's original PDF or photo is read here,
// rendered to page bitmaps, and only the flattened result (page pixels with solid black
// boxes painted over them) ever leaves this module. Nothing here talks to the network,
// apart from pdf.js loading its own font/CMap files from /pdfjs/.

export const MAX_PAGES = 10;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
/** Longest side of a rendered page, in pixels (~170 dpi for A4: readable, not huge). */
const MAX_SIDE = 2000;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SourcePage {
  width: number;
  height: number;
  /** Local page image (object URL, never uploaded). */
  url: string;
  blob: Blob;
}

export class RedactError extends Error {
  readonly code: "tooManyPages" | "fileUnsupported";

  constructor(code: "tooManyPages" | "fileUnsupported") {
    super(code);
    this.code = code;
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the page image."))), type, quality);
  });
}

function releaseCanvas(canvas: HTMLCanvasElement) {
  // iOS keeps canvas memory until the size is reset.
  canvas.width = 0;
  canvas.height = 0;
}

async function toSourcePage(canvas: HTMLCanvasElement): Promise<SourcePage> {
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  const page = { width: canvas.width, height: canvas.height, blob, url: URL.createObjectURL(blob) };
  releaseCanvas(canvas);
  return page;
}

function scaledCanvas(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; scale: number } {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context, scale };
}

async function decodeImage(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close(): void }> {
  try {
    // Applies the photo's EXIF orientation, so phone photos are upright.
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    // Fallback (e.g. HEIC on iOS, which <img> can decode but createImageBitmap may not).
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => undefined };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

async function renderImageFile(file: File): Promise<SourcePage> {
  let image;
  try {
    image = await decodeImage(file);
  } catch {
    throw new RedactError("fileUnsupported");
  }
  const { canvas, context } = scaledCanvas(image.width, image.height);
  context.drawImage(image.source, 0, 0, canvas.width, canvas.height);
  image.close();
  return toSourcePage(canvas);
}

async function renderPdfFile(file: File, alreadyLoaded: number): Promise<SourcePage[]> {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const base = `${import.meta.env.BASE_URL}pdfjs/`;
  let document;
  try {
    document = await pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl: `${base}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${base}standard_fonts/`,
      wasmUrl: `${base}wasm/`,
      iccUrl: `${base}iccs/`,
    }).promise;
  } catch {
    throw new RedactError("fileUnsupported");
  }
  try {
    if (alreadyLoaded + document.numPages > MAX_PAGES) throw new RedactError("tooManyPages");
    const pages: SourcePage[] = [];
    for (let number = 1; number <= document.numPages; number += 1) {
      const page = await document.getPage(number);
      const natural = page.getViewport({ scale: 1 });
      const scale = Math.min(MAX_SIDE / Math.max(natural.width, natural.height), 4);
      const viewport = page.getViewport({ scale });
      const { canvas, context } = scaledCanvas(viewport.width, viewport.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      page.cleanup();
      pages.push(await toSourcePage(canvas));
    }
    return pages;
  } finally {
    await document.destroy();
  }
}

function isPdf(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

/** Reads the chosen files (one PDF and/or several photos) into page images, locally. */
export async function loadFiles(files: File[]): Promise<SourcePage[]> {
  const pages: SourcePage[] = [];
  try {
    for (const file of files) {
      if (isPdf(file)) {
        pages.push(...await renderPdfFile(file, pages.length));
      } else {
        if (pages.length + 1 > MAX_PAGES) throw new RedactError("tooManyPages");
        pages.push(await renderImageFile(file));
      }
    }
    return pages;
  } catch (error) {
    releasePages(pages);
    throw error;
  }
}

export function releasePages(pages: SourcePage[]) {
  for (const page of pages) URL.revokeObjectURL(page.url);
}

/**
 * Paints the page and its boxes into ONE bitmap and encodes it as a new JPEG. The covered
 * pixels are overwritten with solid black before encoding, so nothing under a box survives
 * (unlike blur). Re-encoding also drops any PDF text layer and photo EXIF metadata.
 */
export async function flattenPage(page: SourcePage, boxes: Box[]): Promise<Blob> {
  const image = await decodeImage(page.blob);
  try {
    for (const scale of [1, 0.8, 0.6, 0.45]) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(page.width * scale);
      canvas.height = Math.round(page.height * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is not available.");
      context.drawImage(image.source, 0, 0, canvas.width, canvas.height);
      context.fillStyle = "#000";
      for (const box of boxes) {
        // Round outward and pad by 1px so no anti-aliased edge of the text peeks out.
        const left = Math.floor(box.x * scale) - 1;
        const top = Math.floor(box.y * scale) - 1;
        const right = Math.ceil((box.x + box.w) * scale) + 1;
        const bottom = Math.ceil((box.y + box.h) * scale) + 1;
        context.fillRect(left, top, right - left, bottom - top);
      }
      for (const quality of [0.88, 0.75]) {
        const blob = await canvasToBlob(canvas, "image/jpeg", quality);
        if (blob.size <= MAX_UPLOAD_BYTES) {
          releaseCanvas(canvas);
          return blob;
        }
      }
      releaseCanvas(canvas);
    }
    throw new Error("A page is too large to upload, even after shrinking it.");
  } finally {
    image.close();
  }
}

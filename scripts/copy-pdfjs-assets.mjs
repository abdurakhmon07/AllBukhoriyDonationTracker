// Copies the pdf.js data files (CMaps for Korean/CJK text, standard fonts, wasm image
// decoders, ICC profiles) into public/pdfjs so the redaction tool can render any PDF
// from our own origin. Runs automatically before `npm run dev` and `npm run build`.
import { cpSync, rmSync } from "node:fs";

const source = new URL("../node_modules/pdfjs-dist/", import.meta.url);
const target = new URL("../public/pdfjs/", import.meta.url);
rmSync(target, { recursive: true, force: true });
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  cpSync(new URL(folder, source), new URL(folder, target), { recursive: true });
}

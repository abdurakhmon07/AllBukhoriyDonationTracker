import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  FileText,
  Hand,
  Minus,
  Plus,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { api } from "../api";
import { formatWeek, formatWon, type Language, type messages, type weeklyMessages } from "../i18n";
import type { WeeklyReport, WeeklyReportDetail, WeeklyReportInput } from "../types";
import { flattenPage, loadFiles, RedactError, releasePages, type Box, type SourcePage } from "./redact";
import "./weekly.css";

export type WeeklyText = (typeof weeklyMessages)[Language] &
  Pick<(typeof messages)[Language], "cancel" | "loading" | "loadError" | "saveError">;

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error && caught.message ? caught.message : fallback;
}

function isoDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** The previous full Monday–Sunday week, as the default for a new report. */
function previousWeek(): { startDate: string; endDate: string } {
  const today = new Date();
  const mondayOffset = (today.getDay() + 6) % 7;
  const thisMonday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - mondayOffset);
  const start = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 7);
  const end = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 1);
  return { startDate: isoDay(start), endDate: isoDay(end) };
}

function isRecent(report: WeeklyReport) {
  const tenDaysAgo = new Date();
  tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);
  return report.endDate >= isoDay(tenDaysAgo);
}

function Figures({ report, language, text, withOpening = false }: { report: WeeklyReport; language: Language; text: WeeklyText; withOpening?: boolean }) {
  return <dl className={`weekly-figures ${withOpening ? "with-opening" : ""}`}>
    {withOpening && <div><dt>{text.openingBalance}</dt><dd>{formatWon(report.openingBalance, language)}</dd></div>}
    <div><dt>{text.weekIncome}</dt><dd className="positive">+{formatWon(report.totalIncome, language)}</dd></div>
    <div><dt>{text.weekSpending}</dt><dd>−{formatWon(report.totalExpense, language)}</dd></div>
    <div className="closing"><dt>{text.closingBalance}</dt><dd>{formatWon(report.closingBalance, language)}</dd></div>
  </dl>;
}

// ---------------------------------------------------------------------------
// Public side
// ---------------------------------------------------------------------------

export function WeeklyCard({ report, language, text, onOpen }: { report: WeeklyReport; language: Language; text: WeeklyText; onOpen: (id: number) => void }) {
  return <section className="weekly-card" aria-label={isRecent(report) ? text.thisWeeksReport : text.latestWeeklyReport}>
    <div className="weekly-card-head">
      <span className="weekly-card-icon"><FileText size={19} /></span>
      <div><span className="eyebrow">{isRecent(report) ? text.thisWeeksReport : text.latestWeeklyReport}</span><strong>{formatWeek(report.startDate, report.endDate, language)}</strong></div>
    </div>
    <Figures report={report} language={language} text={text} />
    <button className="primary-button weekly-touch weekly-card-button" onClick={() => onOpen(report.id)}><FileText size={17} />{text.viewDocument}</button>
  </section>;
}

export function WeeklyList({ reports, language, text, canWrite, onOpen, onCreate }: { reports: WeeklyReport[]; language: Language; text: WeeklyText; canWrite: boolean; onOpen: (id: number) => void; onCreate: () => void }) {
  return <section className="weekly-list-section">
    {canWrite && <button className="primary-button weekly-touch weekly-new-button" onClick={onCreate}><Plus size={17} />{text.weeklyNew}</button>}
    {reports.length === 0 ? <div className="empty-state"><span className="empty-icon"><FileText size={25} /></span><h2>{text.noWeeklyReports}</h2><p>{text.noWeeklyReportsHint}</p></div> :
      <ul className="weekly-list">{reports.map((report) => <li key={report.id}>
        <button className={`weekly-row ${report.correctedById ? "superseded" : ""}`} onClick={() => onOpen(report.id)}>
          <span className="weekly-row-main">
            <strong>{formatWeek(report.startDate, report.endDate, language)}</strong>
            <span className="weekly-row-figures"><span className="positive">+{formatWon(report.totalIncome, language)}</span><span>−{formatWon(report.totalExpense, language)}</span></span>
            {report.correctsReportId && <span className="weekly-flag">{fill(text.correctionOf, { id: report.correctsReportId })}</span>}
            {report.correctedById && <span className="weekly-flag warning">{fill(text.correctedBy, { id: report.correctedById })}</span>}
          </span>
          <span className="weekly-row-side"><b>{formatWon(report.closingBalance, language)}</b><small>{text.closingBalance}</small></span>
          <ChevronRight size={18} className="weekly-row-chevron" />
        </button>
      </li>)}</ul>}
  </section>;
}

function PageViewer({ pages, startIndex, text, onClose }: { pages: WeeklyReportDetail["pages"]; startIndex: number; text: WeeklyText; onClose: () => void }) {
  const [index, setIndex] = useState(startIndex);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const go = (next: number) => { setIndex(next); setZoomed(false); };
  return <div className="page-viewer" role="dialog" aria-modal="true" aria-label={fill(text.pageOf, { n: index + 1, total: pages.length })}>
    <div className="page-viewer-bar">
      <button className="viewer-button" aria-label={text.previousPage} disabled={index === 0} onClick={() => go(index - 1)}><ChevronLeft size={22} /></button>
      <span>{fill(text.pageOf, { n: index + 1, total: pages.length })}</span>
      <button className="viewer-button" aria-label={text.nextPage} disabled={index === pages.length - 1} onClick={() => go(index + 1)}><ChevronRight size={22} /></button>
      <button className="viewer-button" aria-label={text.closeViewer} onClick={onClose}><X size={22} /></button>
    </div>
    <div className="page-viewer-stage">
      <img src={pages[index].url} alt={fill(text.pageOf, { n: index + 1, total: pages.length })} className={zoomed ? "zoomed" : ""} onClick={() => setZoomed((value) => !value)} />
    </div>
  </div>;
}

export function WeeklyDetail({ id, language, text, canWrite, onBack, onOpen, onCorrect }: { id: number; language: Language; text: WeeklyText; canWrite: boolean; onBack: () => void; onOpen: (id: number) => void; onCorrect: (report: WeeklyReport) => void }) {
  const [detail, setDetail] = useState<WeeklyReportDetail | null>(null);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.weeklyReport(id)
      .then((data) => { if (!cancelled) { setDetail(data); setError(""); } })
      .catch((caught) => { if (!cancelled) setError(errorMessage(caught, text.loadError)); });
    return () => { cancelled = true; };
  }, [id, text.loadError]);

  async function retryChannel() {
    setBusy(true);
    setNotice("");
    try {
      await api.postWeeklyToChannel(id);
      setNotice(text.channelPosted);
    } catch (caught) {
      setNotice(fill(text.channelFailed, { error: errorMessage(caught, text.saveError) }));
    } finally {
      setBusy(false);
    }
  }

  const back = <button className="text-button weekly-back weekly-touch" onClick={onBack}><ArrowLeft size={17} />{text.allWeeklyReports}</button>;
  if (error) return <>{back}<div className="error-banner" role="alert"><CircleAlert size={18} /><span>{error}</span></div></>;
  if (!detail || detail.report.id !== id) return <>{back}<div className="loading-state"><span className="spinner" />{text.loading}</div></>;
  const { report, pages } = detail;
  return <>
    {back}
    <section className="weekly-detail-head">
      <span className="eyebrow">{text.weekly} · №{report.id}</span>
      <h1><CalendarDays size={22} />{formatWeek(report.startDate, report.endDate, language)}</h1>
      {report.correctedById && <button className="weekly-banner warning weekly-touch" onClick={() => onOpen(report.correctedById!)}><CircleAlert size={17} /><span>{fill(text.correctedBy, { id: report.correctedById })}</span><ChevronRight size={17} /></button>}
      {report.correctsReportId && <button className="weekly-banner weekly-touch" onClick={() => onOpen(report.correctsReportId!)}><ShieldCheck size={17} /><span>{fill(text.correctionOf, { id: report.correctsReportId })}</span><ChevronRight size={17} /></button>}
      <Figures report={report} language={language} text={text} withOpening />
      {report.note && <p className="weekly-note">{report.note}</p>}
    </section>
    <section className="weekly-pages" aria-label={text.document}>
      <div className="weekly-pages-head"><h2>{text.document}</h2><span>{fill(text.pagesCount, { count: pages.length })} · {text.tapToZoom}</span></div>
      {pages.map((page, index) => <button key={page.pageNumber} className="weekly-page" onClick={() => setViewing(index)}>
        <img src={page.url} alt={fill(text.pageOf, { n: page.pageNumber, total: pages.length })} loading={index < 2 ? "eager" : "lazy"} />
        <span>{fill(text.pageOf, { n: page.pageNumber, total: pages.length })}</span>
      </button>)}
    </section>
    {canWrite && <section className="weekly-admin-actions">
      {notice && <p className="weekly-notice" role="status">{notice}</p>}
      {!report.correctedById && <button className="secondary-button weekly-touch" onClick={() => onCorrect(report)}><Undo2 size={16} />{text.publishCorrection}</button>}
      <button className="secondary-button weekly-touch" disabled={busy} onClick={retryChannel}><Send size={16} />{text.retryChannel}</button>
    </section>}
    {viewing !== null && <PageViewer pages={pages} startIndex={viewing} text={text} onClose={() => setViewing(null)} />}
  </>;
}

// ---------------------------------------------------------------------------
// Admin side: details -> redact -> preview & publish
// ---------------------------------------------------------------------------

interface DetailsForm {
  startDate: string;
  endDate: string;
  openingBalance: string;
  closingBalance: string;
  totalIncome: string;
  totalExpense: string;
  note: string;
}

function wholeWon(value: string): number | null {
  if (!/^-?\d+$/.test(value.trim())) return null;
  const number = Number(value.trim());
  return Number.isSafeInteger(number) ? number : null;
}

function Redactor({ pages, boxes, onChange, onUndo, canUndo, text }: { pages: SourcePage[]; boxes: Box[][]; onChange: (pageIndex: number, next: Box[]) => void; onUndo: () => number | null; canUndo: boolean; text: WeeklyText }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [mode, setMode] = useState<"draw" | "move">("draw");
  const [selected, setSelected] = useState<number | null>(null);
  const [drafting, setDrafting] = useState<Box | null>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const tapStart = useRef<{ x: number; y: number } | null>(null);
  const page = pages[Math.min(index, pages.length - 1)];
  const pageBoxes = boxes[index] ?? [];

  function toPage(event: ReactPointerEvent) {
    const rect = overlay.current!.getBoundingClientRect();
    const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));
    return {
      x: clamp(((event.clientX - rect.left) / rect.width) * page.width, page.width),
      y: clamp(((event.clientY - rect.top) / rect.height) * page.height, page.height),
    };
  }

  function boxFrom(start: { x: number; y: number }, end: { x: number; y: number }): Box {
    return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), w: Math.abs(end.x - start.x), h: Math.abs(end.y - start.y) };
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (mode !== "draw" || pointer.current) return; // ignore a second finger
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = toPage(event);
    pointer.current = { id: event.pointerId, ...start };
    setSelected(null);
    setDrafting({ ...start, w: 0, h: 0 });
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    setDrafting(boxFrom(pointer.current, toPage(event)));
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    const box = boxFrom(pointer.current, toPage(event));
    pointer.current = null;
    setDrafting(null);
    // Ignore accidental taps; keep anything at least a few pixels big.
    if (box.w >= page.width * 0.008 && box.h >= page.height * 0.004) onChange(index, [...pageBoxes, box]);
  }

  function onPointerCancel() {
    pointer.current = null;
    setDrafting(null);
  }

  // Boxes are selected on pointerup rather than click: after a touch drag, mobile browsers
  // can drop the synthetic click of the next tap. Scrolling fires pointercancel instead.
  function selectOnTap(event: ReactPointerEvent, boxIndex: number) {
    const start = tapStart.current;
    tapStart.current = null;
    if (mode === "move" && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10) setSelected(boxIndex);
  }

  function goTo(next: number) {
    setIndex(next);
    setSelected(null);
  }

  function undo() {
    const pageIndex = onUndo();
    setSelected(null);
    if (pageIndex !== null) setIndex(pageIndex);
  }

  const percent = (box: Box) => ({
    left: `${(box.x / page.width) * 100}%`,
    top: `${(box.y / page.height) * 100}%`,
    width: `${(box.w / page.width) * 100}%`,
    height: `${(box.h / page.height) * 100}%`,
  });

  return <div className="redactor">
    <p className="redact-hint"><ShieldCheck size={16} />{text.redactHint}</p>
    <div className="redact-toolbar" role="toolbar">
      <div className="segmented-control redact-modes" role="group">
        <button type="button" className={mode === "draw" ? "selected" : ""} aria-pressed={mode === "draw"} onClick={() => { setMode("draw"); setSelected(null); }}><Square size={16} fill="currentColor" />{text.drawMode}</button>
        <button type="button" className={mode === "move" ? "selected" : ""} aria-pressed={mode === "move"} onClick={() => setMode("move")}><Hand size={16} />{text.moveMode}</button>
      </div>
      <button type="button" className="tool-button" aria-label={text.zoomOut} disabled={zoom <= 1} onClick={() => setZoom((value) => Math.max(1, value / 1.5))}><Minus size={18} /></button>
      <button type="button" className="tool-button" aria-label={text.zoomIn} disabled={zoom >= 4} onClick={() => setZoom((value) => Math.min(4, value * 1.5))}><Plus size={18} /></button>
      <button type="button" className="tool-button" aria-label={text.undo} title={text.undo} disabled={!canUndo} onClick={undo}><Undo2 size={18} /></button>
      <button type="button" className="tool-button danger" aria-label={text.deleteBox} title={text.deleteBox} disabled={selected === null} onClick={() => { if (selected !== null) { onChange(index, pageBoxes.filter((_, boxIndex) => boxIndex !== selected)); setSelected(null); } }}><Trash2 size={18} /></button>
    </div>
    <div className={`redact-stage ${mode}`}>
      <div className="redact-canvas" style={{ width: `${zoom * 100}%` }}>
        <img src={page.url} alt="" draggable={false} />
        <div ref={overlay} className="redact-overlay" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
          {pageBoxes.map((box, boxIndex) => <button type="button" key={boxIndex} aria-label={`${text.hiddenArea} ${boxIndex + 1}`} aria-pressed={selected === boxIndex} className={`redact-box ${selected === boxIndex ? "selected" : ""}`} style={percent(box)} onClick={() => setSelected(boxIndex)} onPointerDown={(event) => { tapStart.current = { x: event.clientX, y: event.clientY }; }} onPointerUp={(event) => selectOnTap(event, boxIndex)} />)}
          {drafting && <span className="redact-box drafting" style={percent(drafting)} />}
        </div>
      </div>
    </div>
    <div className="redact-pager">
      <button type="button" className="tool-button" aria-label={text.previousPage} disabled={index === 0} onClick={() => goTo(index - 1)}><ChevronLeft size={20} /></button>
      <span><b>{fill(text.pageOf, { n: index + 1, total: pages.length })}</b><small>{fill(text.boxesOnPage, { count: pageBoxes.length })}</small></span>
      <button type="button" className="tool-button" aria-label={text.nextPage} disabled={index === pages.length - 1} onClick={() => goTo(index + 1)}><ChevronRight size={20} /></button>
    </div>
  </div>;
}

function Steps({ step, text }: { step: 1 | 2 | 3; text: WeeklyText }) {
  const labels = [text.stepDetails, text.stepRedact, text.stepPreview];
  return <ol className="weekly-steps">{labels.map((label, index) => <li key={label} className={index + 1 === step ? "current" : index + 1 < step ? "done" : ""}><span>{index + 1 < step ? <Check size={13} /> : index + 1}</span>{label}</li>)}</ol>;
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={`field-label ${wide ? "field-wide" : ""}`}>{label}{children}</label>;
}

export function WeeklyCreate({ correcting, language, text, onPublished, onCancel }: { correcting: WeeklyReport | null; language: Language; text: WeeklyText; onPublished: (id: number, message: string) => void; onCancel: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<DetailsForm>(() => correcting ? {
    startDate: correcting.startDate, endDate: correcting.endDate,
    openingBalance: String(correcting.openingBalance), closingBalance: String(correcting.closingBalance),
    totalIncome: String(correcting.totalIncome), totalExpense: String(correcting.totalExpense), note: "",
  } : { ...previousWeek(), openingBalance: "", closingBalance: "", totalIncome: "", totalExpense: "", note: "" });
  const [pages, setPages] = useState<SourcePage[]>([]);
  const [boxes, setBoxes] = useState<Box[][]>([]);
  const [history, setHistory] = useState<{ page: number; boxes: Box[] }[]>([]);
  const [flattened, setFlattened] = useState<{ blob: Blob; url: string }[] | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [draftId, setDraftId] = useState<number | null>(null);
  const [phase, setPhase] = useState<"" | "reading" | "preparing" | "creating" | "uploading" | "publishing">("");
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  // Free local page images when leaving the screen.
  const latest = useRef({ pages, flattened });
  useEffect(() => { latest.current = { pages, flattened }; }, [pages, flattened]);
  useEffect(() => () => {
    releasePages(latest.current.pages);
    latest.current.flattened?.forEach((page) => URL.revokeObjectURL(page.url));
  }, []);

  const numbers = {
    openingBalance: wholeWon(form.openingBalance),
    closingBalance: wholeWon(form.closingBalance),
    totalIncome: wholeWon(form.totalIncome),
    totalExpense: wholeWon(form.totalExpense),
  };
  const numbersValid = Object.values(numbers).every((value) => value !== null) && numbers.totalIncome! >= 0 && numbers.totalExpense! >= 0;
  const datesValid = /^\d{4}-\d{2}-\d{2}$/.test(form.startDate) && /^\d{4}-\d{2}-\d{2}$/.test(form.endDate) && form.endDate >= form.startDate;
  const noteValid = form.note.trim().length <= 300 && (!correcting || form.note.trim().length > 0);
  const detailsValid = numbersValid && datesValid && noteValid && pages.length > 0;
  const expected = numbersValid ? numbers.openingBalance! + numbers.totalIncome! - numbers.totalExpense! : null;
  const mismatch = expected !== null && expected !== numbers.closingBalance;

  function update(key: keyof DetailsForm, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setDraftId(null); // draft details are fixed on the server, so changed details need a new draft
  }

  async function chooseFiles(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    setPhase("reading");
    try {
      // The File objects are only read locally inside loadFiles; they are never uploaded.
      const loaded = await loadFiles([...files]);
      releasePages(pages);
      setPages(loaded);
      setBoxes(loaded.map(() => []));
      setHistory([]);
    } catch (caught) {
      setError(caught instanceof RedactError ? text[caught.code] : text.fileUnsupported);
    } finally {
      setPhase("");
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function changeBoxes(pageIndex: number, next: Box[]) {
    setHistory((current) => [...current, { page: pageIndex, boxes: boxes[pageIndex] }]);
    setBoxes((current) => current.map((pageBoxes, index) => (index === pageIndex ? next : pageBoxes)));
  }

  function undo(): number | null {
    const last = history.at(-1);
    if (!last) return null;
    setHistory((current) => current.slice(0, -1));
    setBoxes((current) => current.map((pageBoxes, index) => (index === last.page ? last.boxes : pageBoxes)));
    return last.page;
  }

  function discardPreview() {
    flattened?.forEach((page) => URL.revokeObjectURL(page.url));
    setFlattened(null);
    setConfirmed(false);
  }

  async function toPreview() {
    setError("");
    setPhase("preparing");
    try {
      const result: { blob: Blob; url: string }[] = [];
      for (const [index, page] of pages.entries()) {
        const blob = await flattenPage(page, boxes[index] ?? []);
        result.push({ blob, url: URL.createObjectURL(blob) });
      }
      setFlattened(result);
      setConfirmed(false);
      setStep(3);
    } catch (caught) {
      setError(errorMessage(caught, text.saveError));
    } finally {
      setPhase("");
    }
  }

  async function publish() {
    if (!flattened || !confirmed || !detailsValid) return;
    setError("");
    try {
      let id = draftId;
      if (id === null) {
        setPhase("creating");
        const input: WeeklyReportInput = {
          startDate: form.startDate, endDate: form.endDate,
          openingBalance: numbers.openingBalance!, closingBalance: numbers.closingBalance!,
          totalIncome: numbers.totalIncome!, totalExpense: numbers.totalExpense!,
          note: form.note.trim(), correctsReportId: correcting?.id ?? null,
        };
        id = (await api.createWeeklyReport(input)).id;
        setDraftId(id);
      }
      setPhase("uploading");
      await api.uploadWeeklyPages(id, flattened.map((page) => page.blob));
      setPhase("publishing");
      const result = await api.publishWeeklyReport(id);
      const message = result.channel === "posted" ? text.channelPosted
        : result.channel === "not_configured" ? text.channelNotConfigured
          : fill(text.channelFailed, { error: result.channelError ?? "" });
      onPublished(id, message);
    } catch (caught) {
      setError(errorMessage(caught, text.saveError));
    } finally {
      setPhase("");
    }
  }

  const working = phase !== "";
  const phaseLabel = { "": "", reading: text.readingFile, preparing: text.preparingPages, creating: text.creatingDraft, uploading: text.uploadingPages, publishing: text.publishing }[phase];

  return <div className="weekly-create">
    <Steps step={step} text={text} />
    {correcting && <p className="weekly-banner"><CircleAlert size={17} /><span>{fill(text.correctingReport, { id: correcting.id })}</span></p>}
    {error && <div className="error-banner" role="alert"><CircleAlert size={18} /><span>{error}</span><button aria-label={text.cancel} onClick={() => setError("")}><X size={16} /></button></div>}

    {step === 1 && <section className="weekly-form">
      <div className="weekly-form-grid">
        <Field label={text.weekStart}><input type="date" value={form.startDate} onChange={(event) => update("startDate", event.target.value)} required /></Field>
        <Field label={text.weekEnd}><input type="date" value={form.endDate} min={form.startDate} onChange={(event) => update("endDate", event.target.value)} required /></Field>
        <Field label={text.openingBalanceWon}><input inputMode="numeric" pattern="-?[0-9]*" placeholder="0" value={form.openingBalance} onChange={(event) => update("openingBalance", event.target.value.replace(/[^\d-]/g, ""))} /></Field>
        <Field label={text.totalIncomeWeek}><input inputMode="numeric" pattern="[0-9]*" placeholder="0" value={form.totalIncome} onChange={(event) => update("totalIncome", event.target.value.replace(/\D/g, ""))} /></Field>
        <Field label={text.totalExpenseWeek}><input inputMode="numeric" pattern="[0-9]*" placeholder="0" value={form.totalExpense} onChange={(event) => update("totalExpense", event.target.value.replace(/\D/g, ""))} /></Field>
        <Field label={text.closingBalanceWon}><input inputMode="numeric" pattern="-?[0-9]*" placeholder="0" value={form.closingBalance} onChange={(event) => update("closingBalance", event.target.value.replace(/[^\d-]/g, ""))} /></Field>
        <Field label={correcting ? text.correctionNoteLabel : text.weeklyNote} wide><textarea rows={2} maxLength={300} placeholder={text.weeklyNotePlaceholder} value={form.note} onChange={(event) => update("note", event.target.value)} /></Field>
      </div>
      {mismatch && <p className="weekly-warning"><CircleAlert size={16} />{fill(text.balanceMismatch, { expected: formatWon(expected!, language), closing: formatWon(numbers.closingBalance!, language) })}</p>}
      <div className="weekly-file">
        <h3>{text.document}</h3>
        <p><ShieldCheck size={15} />{text.fileStaysOnPhone}</p>
        <input ref={fileInput} type="file" accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,image/*" multiple hidden onChange={(event) => void chooseFiles(event.target.files)} />
        <button type="button" className="secondary-button weekly-touch" disabled={working} onClick={() => fileInput.current?.click()}><Upload size={17} />{pages.length ? text.changeFile : text.chooseFile}</button>
        {pages.length > 0 && <div className="weekly-thumbs">{pages.map((page, index) => <img key={page.url} src={page.url} alt={fill(text.pageOf, { n: index + 1, total: pages.length })} />)}<span>{fill(text.pagesLoaded, { count: pages.length })}</span></div>}
      </div>
      <div className="weekly-step-actions">
        <button type="button" className="secondary-button weekly-touch" onClick={onCancel}>{text.cancel}</button>
        <button type="button" className="primary-button weekly-touch" disabled={!detailsValid || working} onClick={() => setStep(2)}>{text.next}<ArrowRight size={17} /></button>
      </div>
    </section>}

    {step === 2 && <section>
      <Redactor pages={pages} boxes={boxes} onChange={changeBoxes} onUndo={undo} canUndo={history.length > 0} text={text} />
      <div className="weekly-step-actions">
        <button type="button" className="secondary-button weekly-touch" disabled={working} onClick={() => setStep(1)}><ArrowLeft size={17} />{text.back}</button>
        <button type="button" className="primary-button weekly-touch" disabled={working} onClick={() => void toPreview()}>{text.next}<ArrowRight size={17} /></button>
      </div>
    </section>}

    {step === 3 && flattened && <section>
      <p className="redact-hint"><ShieldCheck size={16} />{text.previewHint}</p>
      <div className="weekly-preview">{flattened.map((page, index) => <figure key={page.url}><img src={page.url} alt={fill(text.pageOf, { n: index + 1, total: flattened.length })} /><figcaption>{fill(text.pageOf, { n: index + 1, total: flattened.length })}</figcaption></figure>)}</div>
      <label className="weekly-confirm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>{text.confirmRedacted}</span></label>
      <div className="weekly-step-actions">
        <button type="button" className="secondary-button weekly-touch" disabled={working} onClick={() => { discardPreview(); setStep(2); }}><ArrowLeft size={17} />{text.back}</button>
        <button type="button" className="primary-button weekly-touch" disabled={!confirmed || working} onClick={() => void publish()}><Send size={17} />{text.publishReport}</button>
      </div>
    </section>}

    {working && <div className="weekly-working" role="status"><span className="spinner" />{phaseLabel}</div>}
  </div>;
}

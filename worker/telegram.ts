// Posts a published weekly report to the masjid's Telegram channel through the Bot API.
// Kept free of other project imports so it can be tested on its own.

export type ChannelLanguage = "uz" | "ru" | "en";

export interface ChannelReport {
  id: number;
  startDate: string;
  endDate: string;
  openingBalance: number;
  closingBalance: number;
  totalIncome: number;
  totalExpense: number;
  note: string | null;
  correctsReportId: number | null;
}

export interface ChannelPage {
  bytes: ArrayBuffer;
  contentType: string;
}

export interface ChannelPostOptions {
  botToken: string;
  chatId: string;
  /** Direct Mini App link, e.g. https://t.me/YourBot/app. Optional: without it no button is added. */
  miniAppUrl?: string;
  language: ChannelLanguage;
  report: ChannelReport;
  pages: ChannelPage[];
  fetchImpl?: typeof fetch;
}

const channelText = {
  uz: { title: "Haftalik moliyaviy hisobot", correction: "Tuzatish: №{id} hisobot o'rniga", income: "Tushum", expense: "Xarajat", opening: "Hafta boshidagi qoldiq", closing: "Hafta oxiridagi qoldiq", open: "Hisobotni ochish", openHint: "To'liq hisobot ilovada:" },
  ru: { title: "Еженедельный финансовый отчёт", correction: "Исправление отчёта №{id}", income: "Поступления", expense: "Расходы", opening: "Остаток на начало недели", closing: "Остаток на конец недели", open: "Открыть отчёт", openHint: "Полный отчёт в приложении:" },
  en: { title: "Weekly financial report", correction: "Correction of report #{id}", income: "Income", expense: "Spending", opening: "Opening balance", closing: "Closing balance", open: "Open report", openHint: "Full report in the app:" },
} as const;

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function won(value: number, language: ChannelLanguage): string {
  return `${new Intl.NumberFormat(language === "en" ? "en-US" : "ru-RU", { maximumFractionDigits: 0 }).format(value)} ₩`;
}

function day(value: string): string {
  const [year, month, date] = value.split("-");
  return `${date}.${month}.${year}`;
}

export function reportLink(miniAppUrl: string, reportId: number): string {
  const url = new URL(miniAppUrl);
  url.searchParams.set("startapp", `report_${reportId}`);
  return url.toString();
}

export function channelCaption(report: ChannelReport, language: ChannelLanguage): string {
  const text = channelText[language];
  const lines = [`<b>${text.title}</b>`, `🗓 ${day(report.startDate)} – ${day(report.endDate)}`];
  if (report.correctsReportId) lines.push(`⚠️ ${text.correction.replace("{id}", String(report.correctsReportId))}`);
  lines.push(
    "",
    `${text.opening}: ${won(report.openingBalance, language)}`,
    `➕ ${text.income}: <b>${won(report.totalIncome, language)}</b>`,
    `➖ ${text.expense}: <b>${won(report.totalExpense, language)}</b>`,
    `${text.closing}: <b>${won(report.closingBalance, language)}</b>`,
  );
  const base = lines.join("\n");
  if (!report.note) return base;
  // Telegram captions are limited to 1024 characters; escaping can lengthen the note.
  let note = report.note;
  while (note && `${base}\n\n📝 ${escapeHtml(note)}`.length > 1024) note = note.slice(0, -1);
  return note ? `${base}\n\n📝 ${escapeHtml(note)}` : base;
}

async function callBotApi(fetchImpl: typeof fetch, botToken: string, method: string, body: FormData): Promise<unknown> {
  const response = await fetchImpl(`https://api.telegram.org/bot${botToken}/${method}`, { method: "POST", body });
  const payload = await response.json().catch(() => null) as { ok?: boolean; description?: string; result?: unknown } | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(`Telegram ${method} failed: ${payload?.description ?? response.status}`);
  }
  return payload.result;
}

function extension(contentType: string): string {
  return contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
}

export async function postWeeklyReportToChannel(options: ChannelPostOptions): Promise<void> {
  const { botToken, chatId, miniAppUrl, language, report, pages } = options;
  const fetchImpl = options.fetchImpl ?? fetch;
  if (pages.length < 1 || pages.length > 10) throw new Error("A channel post needs 1 to 10 pages.");
  const text = channelText[language];
  const caption = channelCaption(report, language);
  const keyboard = miniAppUrl
    ? JSON.stringify({ inline_keyboard: [[{ text: `📄 ${text.open}`, url: reportLink(miniAppUrl, report.id) }]] })
    : null;

  if (pages.length === 1) {
    // A single photo can carry the button directly.
    const form = new FormData();
    form.set("chat_id", chatId);
    form.set("caption", caption);
    form.set("parse_mode", "HTML");
    if (keyboard) form.set("reply_markup", keyboard);
    form.set("photo", new Blob([pages[0].bytes], { type: pages[0].contentType }), `page-1.${extension(pages[0].contentType)}`);
    await callBotApi(fetchImpl, botToken, "sendPhoto", form);
    return;
  }

  // Albums cannot have buttons, so the button goes in a short follow-up message.
  const form = new FormData();
  form.set("chat_id", chatId);
  form.set("media", JSON.stringify(pages.map((_, index) => ({
    type: "photo",
    media: `attach://page${index + 1}`,
    ...(index === 0 ? { caption, parse_mode: "HTML" } : {}),
  }))));
  pages.forEach((page, index) => {
    form.set(`page${index + 1}`, new Blob([page.bytes], { type: page.contentType }), `page-${index + 1}.${extension(page.contentType)}`);
  });
  await callBotApi(fetchImpl, botToken, "sendMediaGroup", form);

  if (keyboard) {
    const follow = new FormData();
    follow.set("chat_id", chatId);
    follow.set("text", `${text.openHint} ${day(report.startDate)} – ${day(report.endDate)}`);
    follow.set("reply_markup", keyboard);
    await callBotApi(fetchImpl, botToken, "sendMessage", follow);
  }
}

import { Hono } from "hono";
import { identifyTelegramUser, requireRoles, type AdminRole, type WorkerEnv } from "./auth";
import { postWeeklyReportToChannel } from "./telegram";

const app = new Hono<WorkerEnv>();
const reportable = `t.corrects_id IS NULL AND NOT EXISTS (
  SELECT 1 FROM transactions correction WHERE correction.corrects_id = t.id
)`;

// Timestamps are stored in UTC; months are counted in Korea time (UTC+9) so an entry
// made on the 1st at 08:00 KST lands in the right month.
const koreaMonth = (column: string) => `strftime('%Y-%m', ${column}, '+9 hours')`;

function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function roleGate(...roles: AdminRole[]) {
  return [requireRoles(...roles)] as const;
}

app.use("/api/*", identifyTelegramUser);

app.get("/api/me", (context) => {
  const admin = context.get("admin");
  return context.json({
    telegramId: context.get("telegramId"),
    admin: admin ? { name: admin.name, role: admin.role } : null,
    weeklyReportsEnabled: Boolean(context.env.REPORTS),
  });
});

app.get("/api/funds", async (context) => {
  const result = await context.env.DB.prepare(`
    SELECT f.id, f.name_uz AS nameUz, f.name_ru AS nameRu, f.name_en AS nameEn,
      COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE -t.amount END), 0) AS balance,
      COALESCE(SUM(CASE WHEN t.method = 'cash' AND t.type = 'income' THEN t.amount WHEN t.method = 'cash' AND t.type = 'expense' THEN -t.amount ELSE 0 END), 0) AS cashBalance,
      COALESCE(SUM(CASE WHEN t.method = 'bank' AND t.type = 'income' THEN t.amount WHEN t.method = 'bank' AND t.type = 'expense' THEN -t.amount ELSE 0 END), 0) AS bankBalance
    FROM funds f
    LEFT JOIN transactions t ON t.fund_id = f.id AND ${reportable}
    WHERE f.active = 1
    GROUP BY f.id
    ORDER BY f.id
  `).all();
  const funds = result.results ?? [];
  const total = funds.reduce((sum, fund) => sum + Number(fund.balance ?? 0), 0);
  return context.json({ funds, total });
});

app.get("/api/campaigns", async (context) => {
  const result = await context.env.DB.prepare(`
    SELECT c.id, c.fund_id AS fundId, c.title_uz AS titleUz, c.title_ru AS titleRu,
      c.title_en AS titleEn, c.goal_amount AS goalAmount, c.start_date AS startDate,
      c.end_date AS endDate, f.name_uz AS fundName, f.name_ru AS fundNameRu, f.name_en AS fundNameEn,
      COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0) AS raised
    FROM campaigns c
    JOIN funds f ON f.id = c.fund_id
    LEFT JOIN transactions t ON t.campaign_id = c.id AND ${reportable}
    WHERE c.status = 'active' AND f.active = 1
    GROUP BY c.id
    ORDER BY c.start_date DESC
  `).all();
  return context.json({ campaigns: result.results ?? [] });
});

app.post("/api/admin/campaigns", ...roleGate("owner", "treasurer"), async (context) => {
  const body = await context.req.json<Record<string, unknown>>().catch(() => null);
  const fundId = Number(body?.fundId);
  const goalAmount = Number(body?.goalAmount);
  const startDate = typeof body?.startDate === "string" ? body.startDate : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (!Number.isSafeInteger(fundId) || !Number.isSafeInteger(goalAmount) || goalAmount <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || title.length < 2 || title.length > 160) {
    return context.json({ message: "Enter a campaign title, a positive whole-won goal, a fund, and a start date." }, 400);
  }
  const fund = await context.env.DB.prepare(
    "SELECT id FROM funds WHERE id = ? AND active = 1",
  ).bind(fundId).first<{ id: number }>();
  if (!fund) return context.json({ message: "That fund is not available." }, 400);
  const result = await context.env.DB.prepare(`
    INSERT INTO campaigns (fund_id, title_uz, title_ru, title_en, goal_amount, start_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(fundId, title, title, title, goalAmount, startDate).run();
  return context.json({ id: result.meta.last_row_id }, 201);
});

app.patch("/api/admin/campaigns/:id", ...roleGate("owner", "treasurer"), async (context) => {
  const id = Number(context.req.param("id"));
  const body = await context.req.json<{ status?: unknown }>().catch(() => null);
  if (!Number.isSafeInteger(id) || id <= 0 || (body?.status !== "completed" && body?.status !== "closed")) {
    return context.json({ message: "Choose completed or closed for this campaign." }, 400);
  }
  const result = await context.env.DB.prepare(`
    UPDATE campaigns SET status = ?, end_date = date('now') WHERE id = ? AND status = 'active'
  `).bind(body.status, id).run();
  if (!result.meta.changes) return context.json({ message: "Active campaign not found." }, 404);
  return context.json({ ok: true });
});

app.get("/api/reports", async (context) => {
  const month = context.req.query("month") ?? "";
  if (!isMonth(month)) return context.json({ message: "Month must use YYYY-MM format." }, 400);
  const result = await context.env.DB.prepare(`
    SELECT f.id AS fundId, f.name_uz AS fundName, f.name_ru AS fundNameRu,
      f.name_en AS fundNameEn,
      COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0) AS income,
      COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) AS expenses
    FROM funds f
    LEFT JOIN transactions t ON t.fund_id = f.id
      AND ${koreaMonth("t.created_at")} = ? AND ${reportable}
    WHERE f.active = 1
    GROUP BY f.id ORDER BY f.id
  `).bind(month).all();
  // Public spending items: what the money was spent on. Corrected entries are left out,
  // and no notes or admin names are exposed here.
  const spending = await context.env.DB.prepare(`
    SELECT t.id, t.amount, t.purpose, t.created_at AS createdAt,
      f.name_uz AS fundName, f.name_ru AS fundNameRu, f.name_en AS fundNameEn
    FROM transactions t
    JOIN funds f ON f.id = t.fund_id
    WHERE t.type = 'expense' AND ${koreaMonth("t.created_at")} = ? AND ${reportable}
    ORDER BY t.created_at DESC, t.id DESC
  `).bind(month).all();
  return context.json({ month, funds: result.results ?? [], spending: spending.results ?? [] });
});

app.get("/api/admin/transactions", ...roleGate("owner", "treasurer", "viewer"), async (context) => {
  const month = context.req.query("month");
  const type = context.req.query("type");
  if (month && !isMonth(month)) return context.json({ message: "Month must use YYYY-MM format." }, 400);
  if (type && type !== "income" && type !== "expense") return context.json({ message: "Invalid transaction type." }, 400);
  // Correction rows are not listed on their own: each original entry carries its
  // correction (who, when, explanation) so the history reads as one story per entry.
  let query = `
    SELECT t.id, t.type, t.fund_id AS fundId, f.name_uz AS fundName, t.amount, t.method,
      t.purpose, t.note, t.campaign_id AS campaignId, t.created_at AS createdAt,
      f.name_ru AS fundNameRu, f.name_en AS fundNameEn,
      a.name AS createdBy,
      correction.id AS correctionId, correction.note AS correctionReason,
      correction.created_at AS correctedAt, corrector.name AS correctedBy
    FROM transactions t
    JOIN funds f ON f.id = t.fund_id
    JOIN admins a ON a.telegram_id = t.created_by
    LEFT JOIN transactions correction ON correction.corrects_id = t.id
    LEFT JOIN admins corrector ON corrector.telegram_id = correction.created_by
    WHERE t.corrects_id IS NULL`;
  const values: (string | number)[] = [];
  if (month) {
    query += ` AND ${koreaMonth("t.created_at")} = ?`;
    values.push(month);
  }
  if (type) {
    query += " AND t.type = ?";
    values.push(type);
  }
  query += " ORDER BY t.created_at DESC, t.id DESC LIMIT 200";
  const statement = context.env.DB.prepare(query);
  const result = await (values.length ? statement.bind(...values) : statement).all();
  return context.json({ transactions: result.results ?? [] });
});

app.post("/api/admin/transactions", ...roleGate("owner", "treasurer"), async (context) => {
  const body = await context.req.json<Record<string, unknown>>().catch(() => null);
  if (!body || (body.type !== "income" && body.type !== "expense")) {
    return context.json({ message: "Choose income or expense." }, 400);
  }
  const amount = Number(body.amount);
  const fundId = Number(body.fundId);
  if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(fundId)) {
    return context.json({ message: "Enter a positive whole-won amount and choose a fund." }, 400);
  }
  const method = body.method === "cash" || body.method === "bank" ? body.method : null;
  if (!method) return context.json({ message: "Choose cash or bank transfer." }, 400);
  const fund = await context.env.DB.prepare(
    "SELECT id FROM funds WHERE id = ? AND active = 1",
  ).bind(fundId).first<{ id: number }>();
  if (!fund) return context.json({ message: "That fund is not available." }, 400);

  const purpose = typeof body.purpose === "string" ? body.purpose.trim() : "";
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (body.type === "expense" && !purpose) {
    return context.json({ message: "Add a short purpose for this expense." }, 400);
  }

  const campaignId = body.campaignId == null || body.campaignId === "" ? null : Number(body.campaignId);
  if (campaignId !== null) {
    const campaign = await context.env.DB.prepare(
      "SELECT id FROM campaigns WHERE id = ? AND fund_id = ? AND status = 'active'",
    ).bind(campaignId, fundId).first();
    if (!campaign || body.type !== "income") {
      return context.json({ message: "Choose an active campaign for this fund." }, 400);
    }
  }

  const result = await context.env.DB.prepare(`
    INSERT INTO transactions (type, fund_id, campaign_id, amount, method, purpose, note, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    body.type,
    fundId,
    campaignId,
    amount,
    method,
    purpose || null,
    note || null,
    context.get("telegramId"),
  ).run();
  return context.json({ id: result.meta.last_row_id }, 201);
});

app.post("/api/admin/transactions/:id/correct", ...roleGate("owner", "treasurer"), async (context) => {
  const id = Number(context.req.param("id"));
  const body = await context.req.json<{ reason?: unknown }>().catch(() => null);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!Number.isSafeInteger(id) || id <= 0 || reason.length < 10 || reason.length > 500) {
    return context.json({ message: "Explain the correction in 10 to 500 characters." }, 400);
  }
  const original = await context.env.DB.prepare(
    "SELECT id, type, fund_id, amount FROM transactions WHERE id = ? AND corrects_id IS NULL",
  ).bind(id).first<{ id: number; type: "income" | "expense"; fund_id: number; amount: number }>();
  if (!original) return context.json({ message: "Transaction not found or already corrected." }, 404);
  const existing = await context.env.DB.prepare(
    "SELECT id FROM transactions WHERE corrects_id = ?",
  ).bind(id).first();
  if (existing) return context.json({ message: "This transaction already has a correction." }, 409);

  const result = await context.env.DB.prepare(`
    INSERT INTO transactions (type, fund_id, amount, method, purpose, note, corrects_id, created_by)
    VALUES (?, ?, ?, NULL, ?, ?, ?, ?)
  `).bind(
    original.type === "income" ? "expense" : "income",
    original.fund_id,
    original.amount,
    "Correction",
    reason,
    original.id,
    context.get("telegramId"),
  ).run();
  return context.json({ id: result.meta.last_row_id }, 201);
});

app.post("/api/admin/admins", ...roleGate("owner"), async (context) => {
  const body = await context.req.json<{ telegramId?: unknown; name?: unknown; role?: unknown }>().catch(() => null);
  const telegramId = Number(body?.telegramId);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const role = body?.role;
  if (!Number.isSafeInteger(telegramId) || telegramId <= 0 || name.length < 2 ||
      (role !== "owner" && role !== "treasurer" && role !== "viewer")) {
    return context.json({ message: "Enter a Telegram ID, display name, and valid role." }, 400);
  }
  const existing = await context.env.DB.prepare(
    "SELECT role, active FROM admins WHERE telegram_id = ?",
  ).bind(telegramId).first<{ role: string; active: number }>();
  if (existing?.role === "owner" && existing.active && role !== "owner") {
    const owners = await context.env.DB.prepare(
      "SELECT COUNT(*) AS count FROM admins WHERE role = 'owner' AND active = 1",
    ).first<{ count: number }>();
    if (Number(owners?.count ?? 0) <= 1) return context.json({ message: "At least one active owner must remain." }, 409);
  }
  await context.env.DB.prepare(`
    INSERT INTO admins (telegram_id, name, role, active) VALUES (?, ?, ?, 1)
    ON CONFLICT(telegram_id) DO UPDATE SET name = excluded.name, role = excluded.role, active = 1
  `).bind(telegramId, name, role).run();
  return context.json({ ok: true }, 201);
});

app.get("/api/admin/admins", ...roleGate("owner"), async (context) => {
  const result = await context.env.DB.prepare(`
    SELECT telegram_id AS telegramId, name, role, active, added_at AS addedAt
    FROM admins ORDER BY active DESC, name
  `).all();
  return context.json({ admins: result.results ?? [] });
});

app.patch("/api/admin/admins/:id", ...roleGate("owner"), async (context) => {
  const telegramId = Number(context.req.param("id"));
  const body = await context.req.json<{ active?: unknown }>().catch(() => null);
  if (!Number.isSafeInteger(telegramId) || telegramId <= 0 || typeof body?.active !== "boolean") {
    return context.json({ message: "Choose whether this admin account should remain active." }, 400);
  }
  const target = await context.env.DB.prepare(
    "SELECT role, active FROM admins WHERE telegram_id = ?",
  ).bind(telegramId).first<{ role: string; active: number }>();
  if (!target) return context.json({ message: "Admin account not found." }, 404);
  if (target.role === "owner" && target.active && !body.active) {
    const owners = await context.env.DB.prepare(
      "SELECT COUNT(*) AS count FROM admins WHERE role = 'owner' AND active = 1",
    ).first<{ count: number }>();
    if (Number(owners?.count ?? 0) <= 1) return context.json({ message: "At least one active owner must remain." }, 409);
  }
  await context.env.DB.prepare("UPDATE admins SET active = ? WHERE telegram_id = ?")
    .bind(body.active ? 1 : 0, telegramId).run();
  return context.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Weekly reports: summary numbers + redacted page images (R2). The original document
// never reaches the server; the Mini App only uploads flattened page images.
// ---------------------------------------------------------------------------

const WEEKLY_MAX_PAGES = 10;
const WEEKLY_MAX_PAGE_BYTES = 5 * 1024 * 1024;
const WEEKLY_MAX_SPAN_DAYS = 31;

const weeklyColumns = `
  r.id, r.start_date AS startDate, r.end_date AS endDate,
  r.opening_balance AS openingBalance, r.closing_balance AS closingBalance,
  r.total_income AS totalIncome, r.total_expense AS totalExpense, r.note,
  r.page_count AS pageCount, r.corrects_report_id AS correctsReportId,
  r.published_at AS publishedAt,
  (SELECT c.id FROM weekly_reports c WHERE c.corrects_report_id = r.id AND c.status = 'published') AS correctedById`;

interface WeeklyReportRow {
  id: number;
  startDate: string;
  endDate: string;
  openingBalance: number;
  closingBalance: number;
  totalIncome: number;
  totalExpense: number;
  note: string | null;
  pageCount: number;
  correctsReportId: number | null;
  publishedAt: string | null;
  correctedById: number | null;
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function positiveId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** Identifies an image by its first bytes; the client's Content-Type is not trusted. */
function detectImage(bytes: Uint8Array): { contentType: string; extension: string } | null {
  const starts = (signature: number[], offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { contentType: "image/png", extension: "png" };
  if (starts([0xff, 0xd8, 0xff])) return { contentType: "image/jpeg", extension: "jpg" };
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return { contentType: "image/webp", extension: "webp" };
  return null;
}

/** Turns a database trigger message into a 409 response body, or null for unexpected errors. */
function weeklyRuleViolation(error: unknown): string | null {
  const message = error instanceof Error ? error.message : String(error);
  const rules = [
    "Weekly report dates overlap a published report",
    "Only a published, uncorrected report can be corrected",
    "Upload the report pages before publishing",
    "Pages can only be added to a draft report",
    "Published weekly reports cannot be changed",
  ];
  return rules.find((rule) => message.includes(rule)) ?? null;
}

const STORAGE_MISSING = "Report storage (R2) is not set up yet, so weekly reports are switched off.";

async function postReportToChannel(env: WorkerEnv["Bindings"], reportId: number): Promise<"posted" | "not_configured"> {
  if (!env.BOT_TOKEN || !env.CHANNEL_ID || !env.REPORTS) return "not_configured";
  const storage = env.REPORTS;
  const report = await env.DB.prepare(`SELECT ${weeklyColumns} FROM weekly_reports r WHERE r.id = ? AND r.status = 'published'`)
    .bind(reportId).first<WeeklyReportRow>();
  if (!report) throw new Error("Published report not found.");
  const pageRows = await env.DB.prepare(
    "SELECT file_key AS fileKey FROM weekly_report_pages WHERE report_id = ? ORDER BY page_number",
  ).bind(reportId).all<{ fileKey: string }>();
  const pages = await Promise.all((pageRows.results ?? []).map(async ({ fileKey }) => {
    const object = await storage.get(fileKey);
    if (!object) throw new Error(`Page image is missing from storage: ${fileKey}`);
    return { bytes: await object.arrayBuffer(), contentType: object.httpMetadata?.contentType ?? "image/jpeg" };
  }));
  const language = env.CHANNEL_LANGUAGE === "ru" || env.CHANNEL_LANGUAGE === "en" ? env.CHANNEL_LANGUAGE : "uz";
  await postWeeklyReportToChannel({
    botToken: env.BOT_TOKEN,
    chatId: env.CHANNEL_ID,
    miniAppUrl: env.MINI_APP_URL || undefined,
    language,
    report,
    pages,
  });
  return "posted";
}

app.get("/api/weekly-reports", async (context) => {
  const result = await context.env.DB.prepare(`
    SELECT ${weeklyColumns} FROM weekly_reports r
    WHERE r.status = 'published'
    ORDER BY r.end_date DESC, r.published_at DESC, r.id DESC
    LIMIT 200
  `).all<WeeklyReportRow>();
  return context.json({ reports: result.results ?? [] });
});

app.get("/api/weekly-reports/:id", async (context) => {
  const id = positiveId(context.req.param("id"));
  if (!id) return context.json({ message: "Report not found." }, 404);
  const report = await context.env.DB.prepare(
    `SELECT ${weeklyColumns} FROM weekly_reports r WHERE r.id = ? AND r.status = 'published'`,
  ).bind(id).first<WeeklyReportRow>();
  if (!report) return context.json({ message: "Report not found." }, 404);
  const pages = await context.env.DB.prepare(
    "SELECT page_number AS pageNumber FROM weekly_report_pages WHERE report_id = ? ORDER BY page_number",
  ).bind(id).all<{ pageNumber: number }>();
  return context.json({
    report,
    pages: (pages.results ?? []).map(({ pageNumber }) => ({ pageNumber, url: `/api/weekly-reports/${id}/pages/${pageNumber}` })),
  });
});

app.get("/api/weekly-reports/:id/pages/:page", async (context) => {
  const id = positiveId(context.req.param("id"));
  const page = positiveId(context.req.param("page"));
  if (!id || !page) return context.json({ message: "Page not found." }, 404);
  const row = await context.env.DB.prepare(`
    SELECT p.file_key AS fileKey FROM weekly_report_pages p
    JOIN weekly_reports r ON r.id = p.report_id
    WHERE p.report_id = ? AND p.page_number = ? AND r.status = 'published'
  `).bind(id, page).first<{ fileKey: string }>();
  if (!row || !context.env.REPORTS) return context.json({ message: "Page not found." }, 404);
  const object = await context.env.REPORTS.get(row.fileKey);
  if (!object) return context.json({ message: "Page not found." }, 404);
  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "image/jpeg",
      // Published pages never change, so browsers and Telegram may cache them for good.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

app.post("/api/admin/weekly-reports", ...roleGate("owner", "treasurer"), async (context) => {
  if (!context.env.REPORTS) return context.json({ message: STORAGE_MISSING }, 503);
  const body = await context.req.json<Record<string, unknown>>().catch(() => null);
  const startDate = body?.startDate;
  const endDate = body?.endDate;
  if (!isDate(startDate) || !isDate(endDate) || endDate < startDate) {
    return context.json({ message: "Enter a valid week: the end date must be on or after the start date." }, 400);
  }
  const spanDays = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000;
  if (spanDays > WEEKLY_MAX_SPAN_DAYS) {
    return context.json({ message: `A report can cover at most ${WEEKLY_MAX_SPAN_DAYS + 1} days.` }, 400);
  }
  const amounts = ["openingBalance", "closingBalance", "totalIncome", "totalExpense"].map((key) => body?.[key]);
  if (!amounts.every((value) => typeof value === "number" && Number.isSafeInteger(value))) {
    return context.json({ message: "Enter every amount as a whole number of won." }, 400);
  }
  const [openingBalance, closingBalance, totalIncome, totalExpense] = amounts as number[];
  if (totalIncome < 0 || totalExpense < 0) {
    return context.json({ message: "Income and spending cannot be negative." }, 400);
  }
  const note = typeof body?.note === "string" ? body.note.trim() : "";
  if (note.length > 300) return context.json({ message: "Keep the note under 300 characters." }, 400);
  const correctsReportId = body?.correctsReportId == null ? null : Number(body.correctsReportId);
  if (correctsReportId !== null && !(Number.isSafeInteger(correctsReportId) && correctsReportId > 0)) {
    return context.json({ message: "Choose a valid report to correct." }, 400);
  }
  if (correctsReportId !== null && !note) {
    return context.json({ message: "A correction needs a note explaining what was wrong." }, 400);
  }
  try {
    const result = await context.env.DB.prepare(`
      INSERT INTO weekly_reports (start_date, end_date, opening_balance, closing_balance,
        total_income, total_expense, note, corrects_report_id, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(startDate, endDate, openingBalance, closingBalance, totalIncome, totalExpense,
      note || null, correctsReportId, context.get("telegramId")).run();
    return context.json({ id: result.meta.last_row_id }, 201);
  } catch (error) {
    const rule = weeklyRuleViolation(error);
    if (rule) return context.json({ message: `${rule}.` }, 409);
    throw error;
  }
});

app.post("/api/admin/weekly-reports/:id/pages", ...roleGate("owner", "treasurer"), async (context) => {
  const storage = context.env.REPORTS;
  if (!storage) return context.json({ message: STORAGE_MISSING }, 503);
  const id = positiveId(context.req.param("id"));
  if (!id) return context.json({ message: "Draft report not found." }, 404);
  const draft = await context.env.DB.prepare("SELECT id FROM weekly_reports WHERE id = ? AND status = 'draft'")
    .bind(id).first<{ id: number }>();
  if (!draft) return context.json({ message: "Draft report not found, or it is already published." }, 404);

  const declaredLength = Number(context.req.header("Content-Length") ?? 0);
  if (declaredLength > WEEKLY_MAX_PAGES * WEEKLY_MAX_PAGE_BYTES + 1024 * 1024) {
    return context.json({ message: "The upload is too large." }, 413);
  }
  const form = await context.req.formData().catch(() => null);
  const files = (form?.getAll("pages") ?? []).filter((entry): entry is File => typeof entry !== "string");
  if (files.length < 1 || files.length > WEEKLY_MAX_PAGES) {
    return context.json({ message: `Upload between 1 and ${WEEKLY_MAX_PAGES} page images.` }, 400);
  }

  const pages: { bytes: Uint8Array; contentType: string; key: string }[] = [];
  for (const [index, file] of files.entries()) {
    if (file.size > WEEKLY_MAX_PAGE_BYTES) {
      return context.json({ message: `Page ${index + 1} is larger than 5 MB.` }, 400);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const image = detectImage(bytes);
    if (!image) return context.json({ message: `Page ${index + 1} is not a PNG, JPEG or WebP image.` }, 400);
    pages.push({ bytes, contentType: image.contentType, key: `weekly/${id}/${crypto.randomUUID()}.${image.extension}` });
  }

  const previous = await context.env.DB.prepare("SELECT file_key AS fileKey FROM weekly_report_pages WHERE report_id = ?")
    .bind(id).all<{ fileKey: string }>();
  await Promise.all(pages.map((page) => storage.put(page.key, page.bytes, {
    httpMetadata: { contentType: page.contentType },
  })));
  try {
    // One D1 batch = one transaction: the draft's page set is replaced all at once.
    await context.env.DB.batch([
      context.env.DB.prepare("DELETE FROM weekly_report_pages WHERE report_id = ?").bind(id),
      ...pages.map((page, index) => context.env.DB.prepare(
        "INSERT INTO weekly_report_pages (report_id, page_number, file_key) VALUES (?, ?, ?)",
      ).bind(id, index + 1, page.key)),
      context.env.DB.prepare("UPDATE weekly_reports SET page_count = ? WHERE id = ? AND status = 'draft'").bind(pages.length, id),
    ]);
  } catch (error) {
    await storage.delete(pages.map((page) => page.key));
    const rule = weeklyRuleViolation(error);
    if (rule) return context.json({ message: `${rule}.` }, 409);
    throw error;
  }
  const oldKeys = (previous.results ?? []).map((row) => row.fileKey);
  if (oldKeys.length) await storage.delete(oldKeys);
  return context.json({ pageCount: pages.length }, 201);
});

app.post("/api/admin/weekly-reports/:id/publish", ...roleGate("owner", "treasurer"), async (context) => {
  if (!context.env.REPORTS) return context.json({ message: STORAGE_MISSING }, 503);
  const id = positiveId(context.req.param("id"));
  if (!id) return context.json({ message: "Draft report not found." }, 404);
  try {
    const result = await context.env.DB.prepare(`
      UPDATE weekly_reports SET status = 'published', published_at = datetime('now')
      WHERE id = ? AND status = 'draft'
    `).bind(id).run();
    if (!result.meta.changes) return context.json({ message: "Draft report not found, or it is already published." }, 404);
  } catch (error) {
    const rule = weeklyRuleViolation(error);
    if (rule) return context.json({ message: `${rule}.` }, 409);
    throw error;
  }
  // The report is published even if the channel post fails; the admin can retry the post.
  try {
    const channel = await postReportToChannel(context.env, id);
    return context.json({ id, channel });
  } catch (error) {
    console.error(error);
    return context.json({ id, channel: "failed", channelError: error instanceof Error ? error.message : "Channel post failed." });
  }
});

app.post("/api/admin/weekly-reports/:id/post-to-channel", ...roleGate("owner", "treasurer"), async (context) => {
  const id = positiveId(context.req.param("id"));
  if (!id) return context.json({ message: "Report not found." }, 404);
  try {
    const channel = await postReportToChannel(context.env, id);
    if (channel === "not_configured") return context.json({ message: "BOT_TOKEN and CHANNEL_ID must be set to post to the channel." }, 503);
    return context.json({ id, channel });
  } catch (error) {
    console.error(error);
    return context.json({ message: error instanceof Error ? error.message : "Channel post failed." }, 502);
  }
});

app.onError((error, context) => {
  console.error(error);
  return context.json({ message: "The request could not be completed." }, 500);
});

app.all("*", async (context) => {
  if (context.req.path.startsWith("/api/")) return context.json({ message: "Not found." }, 404);
  return await context.env.ASSETS.fetch(context.req.raw);
});

export default app;
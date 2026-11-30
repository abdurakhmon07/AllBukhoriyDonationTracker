import { Hono } from "hono";
import { identifyTelegramUser, requireRoles, type AdminRole, type WorkerEnv } from "./auth";

const app = new Hono<WorkerEnv>();
const reportable = `t.corrects_id IS NULL AND NOT EXISTS (
  SELECT 1 FROM transactions correction WHERE correction.corrects_id = t.id
)`;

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
  });
});

app.get("/api/funds", async (context) => {
  const result = await context.env.DB.prepare(`
    SELECT f.id, f.name_uz AS nameUz, f.name_ru AS nameRu, f.name_en AS nameEn,
      f.is_zakat AS isZakat,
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
  const titles = [body?.titleUz, body?.titleRu, body?.titleEn];
  if (!Number.isSafeInteger(fundId) || !Number.isSafeInteger(goalAmount) || goalAmount <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || titles.some((title) => typeof title !== "string" || title.trim().length < 2 || title.trim().length > 160)) {
    return context.json({ message: "Enter campaign titles, a positive whole-won goal, a fund, and a start date." }, 400);
  }
  const fund = await context.env.DB.prepare(
    "SELECT id FROM funds WHERE id = ? AND active = 1",
  ).bind(fundId).first();
  if (!fund) return context.json({ message: "That fund is not available." }, 400);
  const result = await context.env.DB.prepare(`
    INSERT INTO campaigns (fund_id, title_uz, title_ru, title_en, goal_amount, start_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(fundId, ...titles.map((title) => (title as string).trim()), goalAmount, startDate).run();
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
      f.name_en AS fundNameEn, f.is_zakat AS isZakat,
      COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0) AS income,
      COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) AS expenses
    FROM funds f
    LEFT JOIN transactions t ON t.fund_id = f.id
      AND strftime('%Y-%m', t.created_at) = ? AND ${reportable}
    WHERE f.active = 1
    GROUP BY f.id ORDER BY f.id
  `).bind(month).all();
  return context.json({ month, funds: result.results ?? [] });
});

app.get("/api/admin/transactions", ...roleGate("owner", "treasurer", "viewer"), async (context) => {
  const month = context.req.query("month");
  const type = context.req.query("type");
  if (month && !isMonth(month)) return context.json({ message: "Month must use YYYY-MM format." }, 400);
  if (type && type !== "income" && type !== "expense") return context.json({ message: "Invalid transaction type." }, 400);
  let query = `
    SELECT t.id, t.type, t.fund_id AS fundId, f.name_uz AS fundName, t.amount, t.method,
      t.purpose, t.note, t.corrects_id AS correctsId, t.created_at AS createdAt,
      f.name_ru AS fundNameRu, f.name_en AS fundNameEn,
      a.name AS createdBy, r.label AS recipientLabel,
      EXISTS (SELECT 1 FROM transactions reversal WHERE reversal.corrects_id = t.id) AS hasCorrection
    FROM transactions t
    JOIN funds f ON f.id = t.fund_id
    JOIN admins a ON a.telegram_id = t.created_by
    LEFT JOIN zakat_recipients r ON r.id = t.recipient_id
    WHERE 1 = 1`;
  const values: (string | number)[] = [];
  if (month) {
    query += " AND strftime('%Y-%m', t.created_at) = ?";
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
    "SELECT id, is_zakat FROM funds WHERE id = ? AND active = 1",
  ).bind(fundId).first<{ id: number; is_zakat: number }>();
  if (!fund) return context.json({ message: "That fund is not available." }, 400);

  const purpose = typeof body.purpose === "string" ? body.purpose.trim() : "";
  const note = typeof body.note === "string" ? body.note.trim() : "";
  const recipientId = body.recipientId == null || body.recipientId === "" ? null : Number(body.recipientId);
  if (body.type === "expense" && !purpose && !fund.is_zakat) {
    return context.json({ message: "Add a short purpose for this expense." }, 400);
  }
  if (body.type === "expense" && fund.is_zakat) {
    if (!Number.isSafeInteger(recipientId)) {
      return context.json({ message: "Choose an eligible zakat recipient." }, 400);
    }
    const recipient = await context.env.DB.prepare(
      "SELECT id FROM zakat_recipients WHERE id = ? AND eligible = 1 AND active = 1",
    ).bind(recipientId).first();
    if (!recipient) return context.json({ message: "The selected recipient is not eligible." }, 400);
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
    INSERT INTO transactions (type, fund_id, campaign_id, amount, method, purpose, note, recipient_id, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    body.type,
    fundId,
    campaignId,
    amount,
    method,
    purpose || null,
    note || null,
    recipientId,
    context.get("telegramId"),
  ).run();
  return context.json({ id: result.meta.last_row_id }, 201);
});

app.post("/api/admin/transactions/:id/correct", ...roleGate("owner", "treasurer"), async (context) => {
  const id = Number(context.req.param("id"));
  const body = await context.req.json<{ reason?: unknown }>().catch(() => null);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!Number.isSafeInteger(id) || id <= 0 || reason.length < 3) {
    return context.json({ message: "Provide a valid transaction and correction reason." }, 400);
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

app.get("/api/admin/recipients", ...roleGate("owner", "treasurer", "viewer"), async (context) => {
  const result = await context.env.DB.prepare(
    "SELECT id, label, eligible, active FROM zakat_recipients ORDER BY label",
  ).all();
  return context.json({ recipients: result.results ?? [] });
});

app.post("/api/admin/recipients", ...roleGate("owner", "treasurer"), async (context) => {
  const body = await context.req.json<{ label?: unknown }>().catch(() => null);
  const label = typeof body?.label === "string" ? body.label.trim() : "";
  if (label.length < 2 || label.length > 100) return context.json({ message: "Enter a recipient label (2-100 characters)." }, 400);
  const result = await context.env.DB.prepare(
    "INSERT INTO zakat_recipients (label, eligible, active) VALUES (?, 1, 1)",
  ).bind(label).run();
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

app.onError((error, context) => {
  console.error(error);
  return context.json({ message: "The request could not be completed." }, 500);
});

app.all("*", async (context) => {
  if (context.req.path.startsWith("/api/")) return context.json({ message: "Not found." }, 404);
  return await context.env.ASSETS.fetch(context.req.raw);
});

export default app;
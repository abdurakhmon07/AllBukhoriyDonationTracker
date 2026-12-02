import type { Context, MiddlewareHandler } from "hono";

export type AdminRole = "owner" | "treasurer" | "viewer";

export interface AdminUser {
  telegram_id: number;
  name: string;
  role: AdminRole;
  active: number;
}

export interface WorkerBindings {
  DB: D1Database;
  ASSETS: Fetcher;
  /** R2 bucket holding redacted weekly report page images. Weekly reports are off without it. */
  REPORTS?: R2Bucket;
  BOT_TOKEN?: string;
  /** Telegram channel for weekly report posts, e.g. @masjid_channel or -100… (secret). */
  CHANNEL_ID?: string;
  /** Language of channel posts: uz (default), ru or en. */
  CHANNEL_LANGUAGE?: string;
  /** Direct Mini App link used for the channel button, e.g. https://t.me/YourBot/app. */
  MINI_APP_URL?: string;
  DEV_AUTH_ENABLED?: string;
  DEV_TELEGRAM_ID?: string;
  INITIAL_OWNER_IDS?: string;
}

export interface WorkerVariables {
  telegramId: number;
  admin: AdminUser | null;
}

export type WorkerEnv = { Bindings: WorkerBindings; Variables: WorkerVariables };

const encoder = new TextEncoder();

async function sign(keyBytes: Uint8Array, value: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", key, encoder.encode(value));
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

function fromHex(value: string): Uint8Array | null {
  if (!/^[a-f\d]{64}$/i.test(value)) return null;
  return Uint8Array.from(value.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16));
}

async function telegramUserId(initData: string, botToken: string): Promise<number | null> {
  const params = new URLSearchParams(initData);
  const suppliedHash = fromHex(params.get("hash") ?? "");
  const authDate = Number(params.get("auth_date"));
  if (!suppliedHash || !Number.isSafeInteger(authDate)) return null;
  const ageSeconds = Date.now() / 1000 - authDate;
  if (ageSeconds > 86_400 || ageSeconds < -60) return null;

  params.delete("hash");
  const checkString = [...params.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  // Telegram spec: secret_key = HMAC-SHA256(key = "WebAppData", data = bot_token).
  const secret = new Uint8Array(await sign(encoder.encode("WebAppData"), botToken));
  const expected = new Uint8Array(await sign(secret, checkString));
  if (!equalBytes(expected, suppliedHash)) return null;

  try {
    const user = JSON.parse(params.get("user") ?? "") as { id?: number };
    return Number.isSafeInteger(user.id) && (user.id ?? 0) > 0 ? user.id! : null;
  } catch {
    return null;
  }
}

export const identifyTelegramUser: MiddlewareHandler<WorkerEnv> = async (context, next) => {
  const authorization = context.req.header("Authorization") ?? "";
  let telegramId: number | null = null;

  if (context.env.DEV_AUTH_ENABLED === "true" && authorization === "tma dev") {
    const configuredId = Number(context.env.DEV_TELEGRAM_ID ?? "10001");
    telegramId = Number.isSafeInteger(configuredId) && configuredId > 0 ? configuredId : null;
  } else if (authorization.startsWith("tma ") && context.env.BOT_TOKEN) {
    telegramId = await telegramUserId(authorization.slice(4), context.env.BOT_TOKEN);
  }

  if (!telegramId) {
    // Read-only public data may be viewed without a Telegram login (e.g. page images,
    // which an <img> tag loads without an Authorization header). Admin routes never match.
    const publicPaths = ["/api/me", "/api/funds", "/api/campaigns", "/api/reports", "/api/weekly-reports"];
    const isPublic = context.req.method === "GET" &&
      publicPaths.some((path) => context.req.path === path || context.req.path.startsWith(`${path}/`));
    if (isPublic) {
      context.set("telegramId", 0);
      context.set("admin", null);
      await next();
      return;
    }
    return context.json({ message: "Valid Telegram login is required." }, 401);
  }

  const bootstrapIds = (context.env.INITIAL_OWNER_IDS ?? "")
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isSafeInteger(value) && value > 0);
  if (bootstrapIds.includes(telegramId)) {
    await context.env.DB.prepare(
      "INSERT OR IGNORE INTO admins (telegram_id, name, role, active) VALUES (?, ?, 'owner', 1)",
    ).bind(telegramId, `Telegram ${telegramId}`).run();
  }

  const admin = await context.env.DB.prepare(
    "SELECT telegram_id, name, role, active FROM admins WHERE telegram_id = ? AND active = 1",
  ).bind(telegramId).first<AdminUser>();

  context.set("telegramId", telegramId);
  context.set("admin", admin);
  await next();
};

export function requireRoles(...roles: AdminRole[]) {
  return async (context: Context<WorkerEnv>, next: () => Promise<void>) => {
    const admin = context.get("admin");
    if (!admin) return context.json({ message: "Admin access is required." }, 403);
    if (!roles.includes(admin.role)) return context.json({ message: "You do not have permission for this action." }, 403);
    await next();
  };
}
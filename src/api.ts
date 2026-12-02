import type { AdminAccount, Campaign, Fund, PublishResult, Report, Session, Transaction, WeeklyReport, WeeklyReportDetail, WeeklyReportInput } from "./types";

const apiRoot = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function initData(): string {
  const telegramData = window.Telegram?.WebApp?.initData;
  if (telegramData) return telegramData;
  return import.meta.env.DEV ? "dev" : "";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiRoot}${path}`, {
    ...init,
    headers: {
      Authorization: `tma ${initData()}`,
      // FormData sets its own multipart Content-Type (with the boundary).
      ...(typeof init.body === "string" ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, payload.message ?? `Request failed (${response.status}).`);
  return payload as T;
}

export const api = {
  me: () => request<Session>("/api/me"),
  funds: () => request<{ funds: Fund[]; total: number }>("/api/funds"),
  campaigns: () => request<{ campaigns: Campaign[] }>("/api/campaigns"),
  createCampaign: (campaign: Record<string, unknown>) => request<{ id: number }>("/api/admin/campaigns", { method: "POST", body: JSON.stringify(campaign) }),
  closeCampaign: (id: number, status: "completed" | "closed") => request<{ ok: true }>(`/api/admin/campaigns/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  report: (month: string) => request<Report>(`/api/reports?month=${encodeURIComponent(month)}`),
  transactions: (month: string) => request<{ transactions: Transaction[] }>(`/api/admin/transactions?month=${encodeURIComponent(month)}`),
  createTransaction: (entry: Record<string, unknown>) => request<{ id: number }>("/api/admin/transactions", { method: "POST", body: JSON.stringify(entry) }),
  correctTransaction: (id: number, reason: string) => request<{ id: number }>(`/api/admin/transactions/${id}/correct`, { method: "POST", body: JSON.stringify({ reason }) }),
  admins: () => request<{ admins: AdminAccount[] }>("/api/admin/admins"),
  addAdmin: (admin: { telegramId: number; name: string; role: string }) => request<{ ok: true }>("/api/admin/admins", { method: "POST", body: JSON.stringify(admin) }),
  setAdminActive: (telegramId: number, active: boolean) => request<{ ok: true }>(`/api/admin/admins/${telegramId}`, { method: "PATCH", body: JSON.stringify({ active }) }),
  weeklyReports: () => request<{ reports: WeeklyReport[] }>("/api/weekly-reports"),
  weeklyReport: (id: number) => request<WeeklyReportDetail>(`/api/weekly-reports/${id}`),
  createWeeklyReport: (input: WeeklyReportInput) => request<{ id: number }>("/api/admin/weekly-reports", { method: "POST", body: JSON.stringify(input) }),
  /** Uploads ONLY the flattened, redacted page images. The original file is never passed here. */
  uploadWeeklyPages: (id: number, pages: Blob[]) => {
    const form = new FormData();
    pages.forEach((page, index) => form.append("pages", page, `page-${index + 1}.jpg`));
    return request<{ pageCount: number }>(`/api/admin/weekly-reports/${id}/pages`, { method: "POST", body: form });
  },
  publishWeeklyReport: (id: number) => request<PublishResult>(`/api/admin/weekly-reports/${id}/publish`, { method: "POST" }),
  postWeeklyToChannel: (id: number) => request<PublishResult>(`/api/admin/weekly-reports/${id}/post-to-channel`, { method: "POST" }),
};
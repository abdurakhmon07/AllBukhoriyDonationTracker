export type AdminRole = "owner" | "treasurer" | "viewer";

export interface Fund {
  id: number;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  balance: number;
  cashBalance: number;
  bankBalance: number;
}

export interface Campaign {
  id: number;
  fundId: number;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  goalAmount: number;
  startDate: string;
  endDate: string | null;
  fundName: string;
  fundNameRu: string;
  fundNameEn: string;
  raised: number;
}

export interface ReportFund {
  fundId: number;
  fundName: string;
  fundNameRu: string;
  fundNameEn: string;
  income: number;
  expenses: number;
}

export interface SpendingItem {
  id: number;
  amount: number;
  purpose: string | null;
  createdAt: string;
  fundName: string;
  fundNameRu: string;
  fundNameEn: string;
}

export interface Report {
  month: string;
  funds: ReportFund[];
  spending: SpendingItem[];
}

export interface Session {
  telegramId: number;
  admin: { name: string; role: AdminRole } | null;
  /** False until the R2 bucket for report pages is configured on the server. */
  weeklyReportsEnabled?: boolean;
}

export interface Transaction {
  id: number;
  type: "income" | "expense";
  fundId: number;
  fundName: string;
  fundNameRu: string;
  fundNameEn: string;
  amount: number;
  method: "cash" | "bank" | null;
  purpose: string | null;
  note: string | null;
  campaignId: number | null;
  createdAt: string;
  createdBy: string;
  /** Set when this entry was corrected: it no longer counts in totals. */
  correctionId: number | null;
  correctionReason: string | null;
  correctedAt: string | null;
  correctedBy: string | null;
}

export interface AdminAccount {
  telegramId: number;
  name: string;
  role: AdminRole;
  active: boolean | number;
  addedAt: string;
}

export interface WeeklyReport {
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
  correctedById: number | null;
  publishedAt: string;
}

export interface WeeklyReportDetail {
  report: WeeklyReport;
  pages: { pageNumber: number; url: string }[];
}

export interface WeeklyReportInput {
  startDate: string;
  endDate: string;
  openingBalance: number;
  closingBalance: number;
  totalIncome: number;
  totalExpense: number;
  note: string;
  correctsReportId: number | null;
}

export interface PublishResult {
  id: number;
  channel: "posted" | "not_configured" | "failed";
  channelError?: string;
}

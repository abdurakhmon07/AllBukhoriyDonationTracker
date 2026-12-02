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
  correctsId: number | null;
  hasCorrection: number;
  createdAt: string;
  createdBy: string;
}

export interface AdminAccount {
  telegramId: number;
  name: string;
  role: AdminRole;
  active: boolean | number;
  addedAt: string;
}
import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpenText,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  FileBarChart,
  Flag,
  HandCoins,
  History,
  House,
  Landmark,
  Plus,
  ReceiptText,
  Settings2,
  ShieldCheck,
  UsersRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { api } from "./api";
import { adminMessages, campaignMessages, formatWon, fundSectionMessages, localizeFund, localizeTitle, messages, sourceMessages, type Language } from "./i18n";
import type { AdminAccount, Campaign, Fund, Report, Session, Transaction, ZakatRecipient } from "./types";
import "./App.css";

type Screen = "home" | "dedicated" | "reports" | "campaigns" | "record" | "history" | "settings";
type EntryType = "income" | "expense";
type TextSet = (typeof messages)[Language] & (typeof campaignMessages)[Language] & (typeof adminMessages)[Language] & (typeof fundSectionMessages)[Language] & (typeof sourceMessages)[Language];

const today = new Date();
const monthNow = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
const dateToday = `${monthNow}-${String(today.getDate()).padStart(2, "0")}`;

function monthLabel(month: string, language: Language) {
  const [year, value] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(language, { month: "long", year: "numeric" }).format(new Date(year, value - 1, 1));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(`${value.replace(" ", "T")}Z`));
}

function isDedicatedFund(fund: Fund) {
  if (fund.isZakat) return true;
  const names = [fund.nameUz, fund.nameRu, fund.nameEn].map((name) => name.trim().toLocaleLowerCase());
  return names.some((name) => ["ramazon", "ramadan", "рамадан"].includes(name));
}

function App() {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem("masjid-language") as Language) || "uz");
  const [screen, setScreen] = useState<Screen>("home");
  const [session, setSession] = useState<Session | null>(null);
  const [funds, setFunds] = useState<Fund[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recipients, setRecipients] = useState<ZakatRecipient[]>([]);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [month, setMonth] = useState(monthNow);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [entryType, setEntryType] = useState<EntryType>("income");
  const [recordScope, setRecordScope] = useState<"all" | "dedicated">("all");
  const [correcting, setCorrecting] = useState<Transaction | null>(null);

  const text = { ...messages[language], ...campaignMessages[language], ...adminMessages[language], ...fundSectionMessages[language], ...sourceMessages[language] };
  const isAdmin = Boolean(session?.admin);
  const canWrite = session?.admin?.role === "owner" || session?.admin?.role === "treasurer";

  async function refresh() {
    try {
      const [currentSession, fundData, campaignData, reportData] = await Promise.all([
        api.me(), api.funds(), api.campaigns(), api.report(month),
      ]);
      setError("");
      setSession(currentSession);
      setFunds(fundData.funds);
      setCampaigns(campaignData.campaigns);
      setReport(reportData);
      if (currentSession.admin) {
        const [historyData, recipientData] = await Promise.all([api.transactions(month), api.recipients()]);
        setTransactions(historyData.transactions);
        setRecipients(recipientData.recipients);
        if (currentSession.admin.role === "owner") {
          const adminData = await api.admins();
          setAdmins(adminData.admins);
        } else {
          setAdmins([]);
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : messages[language].loadError);
    } finally {
      setLoading(false);
    }
  }

  const loadLatest = useEffectEvent(() => refresh());

  useEffect(() => { void loadLatest(); }, [month, language]);
  useEffect(() => { localStorage.setItem("masjid-language", language); }, [language]);

  async function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api.createTransaction({
        type: entryType,
        amount: Number(formData.get("amount")),
        fundId: Number(formData.get("fundId")),
        method: String(formData.get("method")),
        campaignId: formData.get("campaignId") || null,
        purpose: String(formData.get("purpose") ?? ""),
        recipientId: formData.get("recipientId") || null,
        note: String(formData.get("note") ?? ""),
      });
      setScreen(recordScope === "dedicated" ? "dedicated" : "home");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.saveError);
    } finally {
      setBusy(false);
    }
  }

  async function submitCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!correcting) return;
    const reason = new FormData(event.currentTarget).get("reason");
    setBusy(true);
    try {
      await api.correctTransaction(correcting.id, String(reason ?? ""));
      setCorrecting(null);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.saveError);
    } finally {
      setBusy(false);
    }
  }

  async function submitRecipient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const label = new FormData(form).get("label");
    setBusy(true);
    try {
      await api.addRecipient(String(label ?? ""));
      await refresh();
      form.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.saveError);
    } finally {
      setBusy(false);
    }
  }

  async function submitCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await api.createCampaign({
        fundId: Number(formData.get("fundId")),
        titleUz: formData.get("titleUz"),
        titleRu: formData.get("titleRu"),
        titleEn: formData.get("titleEn"),
        goalAmount: Number(formData.get("goalAmount")),
        startDate: formData.get("startDate"),
      });
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.saveError);
    } finally {
      setBusy(false);
    }
  }

  async function closeCampaign(id: number, status: "completed" | "closed") {
    setBusy(true);
    try {
      await api.closeCampaign(id, status);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.saveError);
    } finally {
      setBusy(false);
    }
  }

  async function submitAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    try {
      await api.addAdmin({
        telegramId: Number(formData.get("telegramId")),
        name: String(formData.get("name") ?? ""),
        role: String(formData.get("role") ?? "viewer"),
      });
      await refresh();
      form.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.saveError);
    } finally {
      setBusy(false);
    }
  }

  async function setAdminActive(telegramId: number, active: boolean) {
    setBusy(true);
    try {
      await api.setAdminActive(telegramId, active);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : text.saveError);
    } finally {
      setBusy(false);
    }
  }

  function navigate(next: Screen) {
    if ((next === "history" || next === "settings" || next === "record") && !isAdmin) return;
    setError("");
    setScreen(next);
  }

  const navigation: { id: Screen; label: string; icon: LucideIcon }[] = [
    { id: "home", label: text.home, icon: House },
    { id: "reports", label: text.reports, icon: FileBarChart },
    { id: "campaigns", label: text.campaigns, icon: Flag },
    { id: "dedicated", label: text.dedicatedFunds, icon: BookOpenText },
    ...(isAdmin ? [
      { id: "history" as const, label: text.history, icon: History },
      { id: "settings" as const, label: text.settings, icon: Settings2 },
    ] : []),
  ];

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); navigate("home"); }}>
        <span className="brand-mark"><Landmark size={21} strokeWidth={1.8} /></span><span className="brand-name">All-Buxoriy <b>Masjidi</b></span>
      </a>
      <div className="sidebar-caption">{text.communitySpace}</div>
      <nav className="side-nav" aria-label={text.navigation}>{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-link ${screen === id ? "active" : ""}`} onClick={() => navigate(id)}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{screen === id && <span className="nav-active-mark" />}</button>)}</nav>
      <div className="sidebar-bottom">
        {session?.admin ? <div className="role-note"><ShieldCheck size={17} /><span>{session.admin.name}<small>{text.roles[session.admin.role]}</small></span></div> : <div className="public-note"><span className="status-dot" />{text.publicView}</div>}
        <p>₩ {text.currencyWon}</p>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="breadcrumb"><span>{text.communitySpace}</span><ChevronRight size={14} /><b>{screen === "dedicated" ? text.dedicatedFunds : text[screen]}</b></div>
        <div className="topbar-actions">
          {import.meta.env.DEV && <span className="dev-indicator"><span />{text.localDemo}</span>}
            {screen !== "record" && <label className="language-select" aria-label={text.language}><span>{language.toUpperCase()}</span><select value={language} onChange={(event) => setLanguage(event.target.value as Language)}><option value="uz">O'zbekcha</option><option value="ru">Русский</option><option value="en">English</option></select></label>}
          {canWrite && <button className="primary-button top-entry" onClick={() => { setRecordScope(screen === "dedicated" ? "dedicated" : "all"); setEntryType("income"); navigate("record"); }}><Plus size={17} />{text.newEntry}</button>}
        </div>
      </header>

      <div className="page-content">
        {error && <div className="error-banner" role="alert"><CircleAlert size={18} /><span>{error}</span><button aria-label={text.dismiss} onClick={() => setError("")}><X size={16} /></button></div>}
        {loading ? <div className="loading-state"><span className="spinner" />{text.loading}</div> : <>
          {screen === "home" && <HomeScreen funds={funds} report={report} campaigns={campaigns} language={language} text={text} onNavigate={navigate} />}
          {screen === "dedicated" && <DedicatedFundsScreen funds={funds} report={report} month={month} onMonth={setMonth} language={language} text={text} />}
          {screen === "reports" && <ReportsScreen report={report} month={month} onMonth={setMonth} language={language} text={text} />}
          {screen === "campaigns" && <CampaignsScreen campaigns={campaigns} funds={funds} language={language} canManage={Boolean(canWrite)} busy={busy} onCreate={submitCampaign} onClose={closeCampaign} text={text} />}
          {screen === "record" && canWrite && <RecordScreen funds={recordScope === "dedicated" ? funds.filter(isDedicatedFund) : funds} campaigns={campaigns} recipients={recipients} language={language} type={entryType} onType={setEntryType} onSubmit={submitEntry} busy={busy} text={text} />}
          {screen === "history" && isAdmin && <HistoryScreen transactions={transactions} month={month} onMonth={setMonth} language={language} canWrite={Boolean(canWrite)} onCorrect={setCorrecting} text={text} />}
          {screen === "settings" && isAdmin && <SettingsScreen recipients={recipients} admins={admins} onSubmitRecipient={submitRecipient} onSubmitAdmin={submitAdmin} onAdminActive={setAdminActive} busy={busy} canWrite={Boolean(canWrite)} canManageAdmins={session?.admin?.role === "owner"} text={text} />}
        </>}
      </div>
    </main>

    <nav className="mobile-nav" aria-label={text.navigation}>{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={screen === id ? "selected" : ""} onClick={() => navigate(id)}><Icon size={19} strokeWidth={1.8} /><span>{id === "dedicated" ? text.dedicatedShort : label}</span></button>)}</nav>

    {correcting && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCorrecting(null); }}>
      <form className="dialog" onSubmit={submitCorrection} aria-labelledby="correction-title">
        <div className="dialog-head"><div><span className="eyebrow">{text.ledgerCorrection}</span><h2 id="correction-title">{text.reverseEntry}</h2></div><button type="button" className="icon-button" aria-label={text.close} onClick={() => setCorrecting(null)}><X size={19} /></button></div>
        <p className="dialog-copy">{text.reverseHint} <strong>{formatWon(correcting.amount, language)}</strong>. {text.reverseKeepsRecord}</p>
        <label className="field-label">{text.correctionReason}<textarea name="reason" required minLength={3} rows={3} placeholder={text.correctionPlaceholder} /></label>
        <div className="dialog-actions"><button type="button" className="secondary-button" onClick={() => setCorrecting(null)}>{text.cancel}</button><button className="primary-button" disabled={busy}><ReceiptText size={17} />{busy ? text.saving : text.confirmCorrection}</button></div>
      </form>
    </div>}
  </div>;
}

function PageIntro({ eyebrow, title, description, right }: { eyebrow: string; title: string; description: string; right?: ReactNode }) {
  return <div className="page-intro"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{right}</div>;
}

function HomeScreen({ funds, report, campaigns, language, text, onNavigate }: { funds: Fund[]; report: Report | null; campaigns: Campaign[]; language: Language; text: TextSet; onNavigate: (screen: Screen) => void }) {
  const generalFunds = funds.filter((fund) => !isDedicatedFund(fund));
  const generalFundIds = new Set(generalFunds.map((fund) => fund.id));
  const generalReport = report?.funds.filter((fund) => generalFundIds.has(fund.fundId)) ?? [];
  const totalBalance = generalFunds.reduce((sum, fund) => sum + Number(fund.balance), 0);
  const cashBalance = generalFunds.reduce((sum, fund) => sum + Number(fund.cashBalance), 0);
  const bankBalance = generalFunds.reduce((sum, fund) => sum + Number(fund.bankBalance), 0);
  const monthlyIncome = generalReport.reduce((sum, fund) => sum + Number(fund.income), 0);
  const monthlyExpenses = generalReport.reduce((sum, fund) => sum + Number(fund.expenses), 0);
  return <>
    <PageIntro eyebrow={text.overview} title={text.welcomeTitle} description={text.welcomeDescription} right={<span className="today-pill"><CalendarDays size={15} />{new Intl.DateTimeFormat(language === "uz" ? "uz-UZ" : language === "ru" ? "ru-RU" : "en-US", { dateStyle: "medium" }).format(today)}</span>} />
    <section className="overview-grid" aria-label={text.financialOverview}>
      <div className="balance-panel"><div className="balance-top"><span>{text.totalFundsAmount}</span><span className="balance-icon"><Wallet size={19} /></span></div><strong>{formatWon(totalBalance, language)}</strong><span className="balance-foot"><span className="status-dot" />{text.acrossFunds.replace("{count}", String(generalFunds.length))}</span></div>
      <div className="metric-panel"><span className="metric-label">{text.monthlyIncome}</span><strong className="positive">{formatWon(monthlyIncome, language)}</strong><span className="metric-foot"><ArrowDownRight size={15} />{text.monthlySummary}</span></div>
      <div className="metric-panel"><span className="metric-label">{text.monthlyExpenses}</span><strong>{formatWon(monthlyExpenses, language)}</strong><span className="metric-foot muted"><ArrowUpRight size={15} />{text.monthlySummary}</span></div>
    </section>
    <section className="source-balance-grid" aria-label={text.sources}>
      <div className="source-balance"><span className="source-icon cash-source"><Wallet size={17} /></span><span>{text.cashOnHand}</span><strong>{formatWon(cashBalance, language)}</strong></div>
      <div className="source-balance"><span className="source-icon bank-source"><Landmark size={17} /></span><span>{text.bankAccountBalance}</span><strong>{formatWon(bankBalance, language)}</strong></div>
    </section>
    <div className="home-columns">
      <section className="data-section"><div className="section-heading"><div><span className="eyebrow">{text.fundManagement}</span><h2>{text.fundBalances}</h2></div><button className="text-button" onClick={() => onNavigate("reports")}>{text.fullReport}<ChevronRight size={15} /></button></div>
        <div className="fund-table-wrap"><table className="fund-table"><thead><tr><th>{text.fund}</th><th>{text.type}</th><th className="align-right">{text.balance}</th></tr></thead><tbody>
          {generalFunds.map((fund, index) => <tr key={fund.id}><td><span className={`fund-symbol fund-symbol-${index % 4}`}><Landmark size={17} /></span><strong>{localizeFund(fund, language)}</strong></td><td><span className="fund-tag">{text.masjidFund}</span></td><td className="align-right amount-cell">{formatWon(Number(fund.balance), language)}</td></tr>)}
          {generalFunds.length === 0 && <tr><td colSpan={3} className="empty-cell">{text.noFunds}</td></tr>}
        </tbody></table></div>
      </section>
      <section className="campaign-section"><div className="section-heading"><div><span className="eyebrow">{text.communityGiving}</span><h2>{text.activeCampaigns}</h2></div><button className="icon-button subtle" aria-label={text.campaigns} onClick={() => onNavigate("campaigns")}><ChevronRight size={18} /></button></div>
        {campaigns.length ? <div className="campaign-list">{campaigns.slice(0, 3).map((campaign) => { const raised = Number(campaign.raised); const goal = Number(campaign.goalAmount); const progress = Math.min(100, Math.round((raised / goal) * 100)); return <div className="campaign-item" key={campaign.id}><div className="campaign-row"><strong>{localizeTitle(campaign, language)}</strong><span>{progress}%</span></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><div className="campaign-row campaign-foot"><span>{formatWon(raised, language)} {text.raised}</span><span>{text.goal} {formatWon(goal, language)}</span></div></div>; })}</div> : <div className="campaign-empty"><span className="campaign-emblem"><HandCoins size={21} /></span><strong>{text.noCampaigns}</strong><p>{text.noCampaignsHint}</p><button className="text-button" onClick={() => onNavigate("campaigns")}>{text.viewCampaigns}<ChevronRight size={15} /></button></div>}
      </section>
    </div>
    <div className="trust-strip"><ShieldCheck size={17} /><span>{text.transparencyNote}</span><span className="trust-divider" /><span>{text.wholeWonOnly}</span></div>
  </>;
}

function DedicatedFundsScreen({ funds, report, month, onMonth, language, text }: { funds: Fund[]; report: Report | null; month: string; onMonth: (month: string) => void; language: Language; text: TextSet }) {
  const dedicatedFunds = funds.filter(isDedicatedFund);
  const dedicatedIds = new Set(dedicatedFunds.map((fund) => fund.id));
  const monthlyFunds = report?.funds.filter((fund) => dedicatedIds.has(fund.fundId)) ?? [];
  const balance = dedicatedFunds.reduce((sum, fund) => sum + Number(fund.balance), 0);
  const cashBalance = dedicatedFunds.reduce((sum, fund) => sum + Number(fund.cashBalance), 0);
  const bankBalance = dedicatedFunds.reduce((sum, fund) => sum + Number(fund.bankBalance), 0);
  const income = monthlyFunds.reduce((sum, fund) => sum + Number(fund.income), 0);
  const expenses = monthlyFunds.reduce((sum, fund) => sum + Number(fund.expenses), 0);

  return <>
    <PageIntro eyebrow={text.fundManagement} title={text.dedicatedFunds} description={text.dedicatedFundsDescription} right={<label className="month-picker"><CalendarDays size={16} /><span>{monthLabel(month, language)}</span><input aria-label={text.selectMonth} type="month" value={month} onChange={(event) => onMonth(event.target.value)} /></label>} />
    <div className="report-stats dedicated-stats"><div><span>{text.totalFundsAmount}</span><strong>{formatWon(balance, language)}</strong></div><div><span>{text.monthlyIncome}</span><strong className="positive">{formatWon(income, language)}</strong></div><div><span>{text.monthlyExpenses}</span><strong>{formatWon(expenses, language)}</strong></div></div>
    <section className="source-balance-grid dedicated-source-balances" aria-label={text.sources}>
      <div className="source-balance"><span className="source-icon cash-source"><Wallet size={17} /></span><span>{text.cashOnHand}</span><strong>{formatWon(cashBalance, language)}</strong></div>
      <div className="source-balance"><span className="source-icon bank-source"><Landmark size={17} /></span><span>{text.bankAccountBalance}</span><strong>{formatWon(bankBalance, language)}</strong></div>
    </section>
    <section className="data-section report-section"><div className="section-heading"><div><span className="eyebrow">{monthLabel(month, language)}</span><h2>{text.dedicatedBreakdown}</h2></div><span className="report-lock"><ShieldCheck size={15} />{text.verifiedTotals}</span></div>
      <div className="fund-table-wrap"><table className="fund-table"><thead><tr><th>{text.fund}</th><th className="align-right">{text.balance}</th><th className="align-right">{text.income}</th><th className="align-right">{text.expenses}</th></tr></thead><tbody>
        {dedicatedFunds.map((fund) => {
          const monthly = monthlyFunds.find((item) => item.fundId === fund.id);
          const fundIncome = Number(monthly?.income ?? 0);
          const fundExpenses = Number(monthly?.expenses ?? 0);
          return <tr key={fund.id}><td><strong>{localizeFund(fund, language)}</strong><span className={fund.isZakat ? "zakat-tag inline-tag" : "seasonal-tag inline-tag"}>{fund.isZakat ? text.zakatFund : text.seasonalFund}</span></td><td className="align-right amount-cell">{formatWon(Number(fund.balance), language)}</td><td className="align-right amount-cell positive">{formatWon(fundIncome, language)}</td><td className="align-right amount-cell">{formatWon(fundExpenses, language)}</td></tr>;
        })}
        {dedicatedFunds.length === 0 && <tr><td colSpan={4} className="empty-cell">{text.noDedicatedFunds}</td></tr>}
      </tbody><tfoot><tr><th>{text.total}</th><th className="align-right">{formatWon(balance, language)}</th><th className="align-right">{formatWon(income, language)}</th><th className="align-right">{formatWon(expenses, language)}</th></tr></tfoot></table></div>
    </section>
  </>;
}

function ReportsScreen({ report, month, onMonth, language, text }: { report: Report | null; month: string; onMonth: (month: string) => void; language: Language; text: TextSet }) {
  const funds = report?.funds ?? [];
  const income = funds.reduce((sum, fund) => sum + Number(fund.income), 0);
  const expenses = funds.reduce((sum, fund) => sum + Number(fund.expenses), 0);
  return <>
    <PageIntro eyebrow={text.reporting} title={text.monthlyReports} description={text.reportDescription} right={<label className="month-picker"><CalendarDays size={16} /><span>{monthLabel(month, language)}</span><input aria-label={text.selectMonth} type="month" value={month} onChange={(event) => onMonth(event.target.value)} /></label>} />
    <div className="report-stats"><div><span>{text.totalIncome}</span><strong className="positive">{formatWon(income, language)}</strong></div><div><span>{text.totalExpenses}</span><strong>{formatWon(expenses, language)}</strong></div><div><span>{text.netMovement}</span><strong className={income - expenses >= 0 ? "positive" : "negative"}>{formatWon(income - expenses, language)}</strong></div></div>
    <section className="data-section report-section"><div className="section-heading"><div><span className="eyebrow">{monthLabel(month, language)}</span><h2>{text.fundBreakdown}</h2></div><span className="report-lock"><ShieldCheck size={15} />{text.verifiedTotals}</span></div>
      <div className="fund-table-wrap"><table className="fund-table"><thead><tr><th>{text.fund}</th><th className="align-right">{text.income}</th><th className="align-right">{text.expenses}</th><th className="align-right">{text.net}</th></tr></thead><tbody>
        {funds.map((fund) => { const net = Number(fund.income) - Number(fund.expenses); const fundLabel = localizeFund({ nameUz: fund.fundName, nameRu: fund.fundNameRu, nameEn: fund.fundNameEn }, language); return <tr key={fund.fundId}><td><strong>{fundLabel}</strong>{fund.isZakat ? <span className="zakat-tag inline-tag">{text.zakatFund}</span> : null}</td><td className="align-right amount-cell positive">{formatWon(Number(fund.income), language)}</td><td className="align-right amount-cell">{formatWon(Number(fund.expenses), language)}</td><td className={`align-right amount-cell ${net >= 0 ? "positive" : "negative"}`}>{formatWon(net, language)}</td></tr>; })}
        {funds.length === 0 && <tr><td colSpan={4} className="empty-cell">{text.noReport}</td></tr>}
      </tbody><tfoot><tr><th>{text.total}</th><th className="align-right">{formatWon(income, language)}</th><th className="align-right">{formatWon(expenses, language)}</th><th className="align-right">{formatWon(income - expenses, language)}</th></tr></tfoot></table></div>
    </section>
    <p className="report-footnote"><ShieldCheck size={15} />{text.correctionsExcluded}</p>
  </>;
}

function CampaignsScreen({ campaigns, funds, language, canManage, busy, onCreate, onClose, text }: { campaigns: Campaign[]; funds: Fund[]; language: Language; canManage: boolean; busy: boolean; onCreate: (event: FormEvent<HTMLFormElement>) => void; onClose: (id: number, status: "completed" | "closed") => void; text: TextSet }) {
  const [creating, setCreating] = useState(false);
  return <><PageIntro eyebrow={text.communityGiving} title={text.campaigns} description={text.campaignDescription} right={canManage ? <button className="primary-button" onClick={() => setCreating((value) => !value)}>{creating ? <X size={16} /> : <Plus size={16} />}{creating ? text.cancel : text.createCampaign}</button> : undefined} />
    {creating && <form className="campaign-form" onSubmit={onCreate}><div className="campaign-form-title"><span className="eyebrow">{text.newCampaign}</span><strong>{text.campaignFormHint}</strong></div><div className="campaign-form-grid">
      <label className="field-label">{text.titleUz}<input name="titleUz" required minLength={2} maxLength={160} /></label><label className="field-label">{text.titleRu}<input name="titleRu" required minLength={2} maxLength={160} /></label><label className="field-label">{text.titleEn}<input name="titleEn" required minLength={2} maxLength={160} /></label>
      <label className="field-label">{text.fund}<select name="fundId" required>{funds.map((fund) => <option key={fund.id} value={fund.id}>{localizeFund(fund, language)}</option>)}</select></label><label className="field-label">{text.goalAmount}<input name="goalAmount" type="number" min="1" step="1" required /></label><label className="field-label">{text.startDate}<input name="startDate" type="date" defaultValue={dateToday} required /></label>
    </div><div className="campaign-form-actions"><span className="form-safe"><ShieldCheck size={15} />{text.wholeNumberOnly}</span><button className="primary-button" disabled={busy || funds.length === 0}><Check size={16} />{busy ? text.saving : text.saveCampaign}</button></div></form>}
    {campaigns.length ? <div className="campaign-grid">{campaigns.map((campaign) => { const raised = Number(campaign.raised); const goal = Number(campaign.goalAmount); const progress = Math.min(100, Math.round((raised / goal) * 100)); return <article className="campaign-card" key={campaign.id}><div className="campaign-card-top"><span className="campaign-emblem"><Flag size={19} /></span><span className="fund-tag">{localizeFund({ nameUz: campaign.fundName, nameRu: campaign.fundNameRu, nameEn: campaign.fundNameEn }, language)}</span></div><h2>{localizeTitle(campaign, language)}</h2><div className="campaign-large-amount">{formatWon(raised, language)} <small>{text.raised}</small></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><div className="campaign-row campaign-foot"><span>{progress}% {text.complete}</span><span>{text.goal} {formatWon(goal, language)}</span></div>{canManage && <div className="campaign-admin-actions"><button className="text-button" disabled={busy} onClick={() => onClose(campaign.id, "completed")}><Check size={14} />{text.markCompleted}</button><button className="text-button close-campaign" disabled={busy} onClick={() => onClose(campaign.id, "closed")}><X size={14} />{text.closeCampaign}</button></div>}</article>; })}</div> : !creating ? <div className="empty-state"><span className="empty-icon"><Flag size={25} /></span><h2>{text.noCampaigns}</h2><p>{text.noCampaignsHint}</p></div> : null}
  </>;
}

function RecordScreen({ funds, campaigns, recipients, language, type, onType, onSubmit, busy, text }: { funds: Fund[]; campaigns: Campaign[]; recipients: ZakatRecipient[]; language: Language; type: EntryType; onType: (type: EntryType) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; busy: boolean; text: TextSet }) {
  const [selectedFund, setSelectedFund] = useState(String(funds[0]?.id ?? ""));
  const fund = funds.find((item) => String(item.id) === selectedFund);
  const availableCampaigns = campaigns.filter((campaign) => String(campaign.fundId) === selectedFund);
  return <><PageIntro eyebrow={text.adminRecording} title={text.newEntry} description={text.entryDescription} />
    <form className="entry-form" onSubmit={onSubmit}>
      <div className="segmented-control" role="group" aria-label={text.entryType}><button type="button" className={type === "income" ? "selected income-selected" : ""} onClick={() => onType("income")}><ArrowDownRight size={17} />{text.income}</button><button type="button" className={type === "expense" ? "selected expense-selected" : ""} onClick={() => onType("expense")}><ArrowUpRight size={17} />{text.expense}</button></div>
      <div className="entry-fields">
        <label className="field-label amount-field">{text.amountWon}<div className="amount-input"><span>₩</span><input name="amount" type="number" min="1" step="1" inputMode="numeric" placeholder="0" required /></div><small>{text.wholeNumberOnly}</small></label>
        <label className="field-label">{text.fund}<select name="fundId" value={selectedFund} onChange={(event) => setSelectedFund(event.target.value)} required>{funds.map((item) => <option value={item.id} key={item.id}>{localizeFund(item, language)}</option>)}</select></label>
        <label className="field-label">{text.sources}<select name="method" required><option value="cash">{text.cashSource}</option><option value="bank">{text.bankSource}</option></select></label>
        {type === "income" && availableCampaigns.length > 0 && <label className="field-label">{text.campaignOptional}<select name="campaignId"><option value="">{text.noCampaign}</option>{availableCampaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{localizeTitle(campaign, language)}</option>)}</select></label>}
        {type === "expense" && fund?.isZakat && <label className="field-label field-wide">{text.eligibleRecipient}<select name="recipientId" required defaultValue=""><option value="" disabled>{text.chooseRecipient}</option>{recipients.filter((recipient) => recipient.eligible && recipient.active).map((recipient) => <option key={recipient.id} value={recipient.id}>{recipient.label}</option>)}</select><small>{text.zakatRecipientPrivacy}</small></label>}
        {type === "expense" && !fund?.isZakat && <label className="field-label field-wide">{text.purpose}<input name="purpose" required maxLength={200} placeholder={text.purposePlaceholder} /></label>}
        <label className="field-label field-wide">{text.noteOptional}<textarea name="note" rows={3} maxLength={500} placeholder={text.notePlaceholder} /></label>
      </div>
      {type === "expense" && fund?.isZakat && <div className="zakat-notice"><ShieldCheck size={17} /><span>{text.zakatRestriction}</span></div>}
      <div className="form-actions"><span className="form-safe"><ShieldCheck size={15} />{text.immutableNotice}</span><button className="primary-button" disabled={busy || funds.length === 0}>{busy ? text.saving : <><Check size={17} />{text.saveEntry}</>}</button></div>
    </form>
  </>;
}

function HistoryScreen({ transactions, month, onMonth, language, canWrite, onCorrect, text }: { transactions: Transaction[]; month: string; onMonth: (month: string) => void; language: Language; canWrite: boolean; onCorrect: (transaction: Transaction) => void; text: TextSet }) {
  const [filter, setFilter] = useState("all");
  const visible = transactions.filter((transaction) => filter === "all" || transaction.type === filter);
  return <><PageIntro eyebrow={text.adminRecording} title={text.transactionHistory} description={text.historyDescription} right={<label className="month-picker"><CalendarDays size={16} /><span>{monthLabel(month, language)}</span><input aria-label={text.selectMonth} type="month" value={month} onChange={(event) => onMonth(event.target.value)} /></label>} />
    <section className="data-section history-section"><div className="table-toolbar"><div className="segmented-control compact" role="group" aria-label={text.filterType}><button className={filter === "all" ? "selected" : ""} onClick={() => setFilter("all")}>{text.all}</button><button className={filter === "income" ? "selected income-selected" : ""} onClick={() => setFilter("income")}>{text.income}</button><button className={filter === "expense" ? "selected expense-selected" : ""} onClick={() => setFilter("expense")}>{text.expense}</button></div><span className="result-count">{visible.length} {text.entries}</span></div>
      <div className="transaction-list">{visible.map((transaction) => { const fundLabel = localizeFund({ nameUz: transaction.fundName, nameRu: transaction.fundNameRu, nameEn: transaction.fundNameEn }, language); return <article className="transaction-row" key={transaction.id}><span className={`transaction-icon ${transaction.type}`}>{transaction.type === "income" ? <ArrowDownRight size={18} /> : <ArrowUpRight size={18} />}</span><div className="transaction-description"><strong>{transaction.purpose || (transaction.correctsId ? `${text.correction} #${transaction.correctsId}` : fundLabel)}</strong><span>{fundLabel} · {formatDate(transaction.createdAt)} · {transaction.createdBy}</span>{transaction.note && <small>{transaction.note}</small>}</div><div className="transaction-amount"><strong className={transaction.type === "income" ? "positive" : ""}>{transaction.type === "income" ? "+" : "−"}{formatWon(transaction.amount, language)}</strong><span>{transaction.correctsId ? text.correction : transaction.method === "bank" ? text.bankTransfer : transaction.method === "cash" ? text.cash : text.reversal}</span></div>{canWrite && !transaction.correctsId && !transaction.hasCorrection && <button className="text-button correction-button" onClick={() => onCorrect(transaction)}>{text.correct}</button>}{transaction.hasCorrection && <span className="corrected-tag"><Check size={13} />{text.corrected}</span>}</article>; })}{visible.length === 0 && <div className="empty-cell">{text.noTransactions}</div>}</div>
      <div className="history-footer"><ShieldCheck size={15} />{text.historyImmutable}</div>
    </section>
  </>;
}

function SettingsScreen({ recipients, admins, onSubmitRecipient, onSubmitAdmin, onAdminActive, busy, canWrite, canManageAdmins, text }: { recipients: ZakatRecipient[]; admins: AdminAccount[]; onSubmitRecipient: (event: FormEvent<HTMLFormElement>) => void; onSubmitAdmin: (event: FormEvent<HTMLFormElement>) => void; onAdminActive: (telegramId: number, active: boolean) => void; busy: boolean; canWrite: boolean; canManageAdmins: boolean; text: TextSet }) {
  return <><PageIntro eyebrow={text.administration} title={text.settings} description={text.settingsDescription} />
    <section className="settings-section"><div className="section-heading"><div><span className="eyebrow">{text.zakatFund}</span><h2>{text.eligibleRecipients}</h2></div><span className="settings-count"><UsersRound size={15} />{recipients.filter((recipient) => recipient.active && recipient.eligible).length}</span></div>
      <p className="settings-copy">{text.recipientsDescription}</p><div className="recipient-list">{recipients.map((recipient) => <div className="recipient-row" key={recipient.id}><span className="recipient-avatar"><UsersRound size={16} /></span><span>{recipient.label}</span><span className={`recipient-status ${recipient.eligible && recipient.active ? "eligible" : "inactive"}`}>{recipient.eligible && recipient.active ? text.eligible : text.inactive}</span></div>)}{recipients.length === 0 && <div className="empty-cell">{text.noRecipients}</div>}</div>
      {canWrite && <form className="recipient-form" onSubmit={onSubmitRecipient}><label className="field-label">{text.recipientLabel}<input name="label" minLength={2} maxLength={100} required placeholder={text.recipientPlaceholder} /></label><button className="primary-button" disabled={busy}><Plus size={16} />{text.addRecipient}</button></form>}
    </section><div className="settings-footnote"><ShieldCheck size={16} /><span>{text.recipientPrivate}</span></div>
    {canManageAdmins && <section className="settings-section admin-settings"><div className="section-heading"><div><span className="eyebrow">{text.administration}</span><h2>{text.adminAccounts}</h2></div><span className="settings-count"><ShieldCheck size={15} />{admins.filter((admin) => admin.active).length}</span></div><p className="settings-copy">{text.adminAccountsDescription}</p>
      <div className="recipient-list">{admins.map((admin) => <div className="recipient-row admin-row" key={admin.telegramId}><span className="recipient-avatar"><ShieldCheck size={16} /></span><span className="admin-name">{admin.name}<small>Telegram ID {admin.telegramId}</small></span><span className="admin-role-label">{text.roles[admin.role]}</span><span className={`recipient-status ${admin.active ? "eligible" : "inactive"}`}>{admin.active ? text.active : text.inactive}</span>{Boolean(admin.active) && <button className="deactivate-button" title={text.deactivateAdmin} aria-label={`${text.deactivateAdmin}: ${admin.name}`} disabled={busy || (admin.role === "owner" && admins.filter((item) => item.active && item.role === "owner").length < 2)} onClick={() => onAdminActive(admin.telegramId, false)}><X size={15} /></button>}</div>)}{admins.length === 0 && <div className="empty-cell">{text.noAdmins}</div>}</div>
      <form className="admin-form" onSubmit={onSubmitAdmin}><label className="field-label">{text.adminName}<input name="name" minLength={2} maxLength={100} required /></label><label className="field-label">{text.telegramId}<input name="telegramId" type="number" min="1" step="1" required /></label><label className="field-label">{text.role}<select name="role"><option value="treasurer">{text.roles.treasurer}</option><option value="viewer">{text.roles.viewer}</option><option value="owner">{text.roles.owner}</option></select></label><button className="primary-button" disabled={busy}><Plus size={16} />{text.addAdmin}</button></form>
    </section>}
  </>;
}

export default App;

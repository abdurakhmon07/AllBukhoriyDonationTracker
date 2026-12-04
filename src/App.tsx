import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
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
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { api } from "./api";
import { adminMessages, campaignMessages, correctionMessages, formatWon, localizeFund, localizeTitle, messages, reportMessages, sourceMessages, weeklyMessages, type Language } from "./i18n";
import type { AdminAccount, Campaign, Fund, Report, Session, Transaction, WeeklyReport } from "./types";
import { WeeklyCard, WeeklyCreate, WeeklyDetail, WeeklyList } from "./weekly/WeeklyScreens";
import "./App.css";

type Screen = "home" | "reports" | "campaigns" | "record" | "history" | "settings" | "weekly" | "weeklyNew";
type EntryType = "income" | "expense";
type TextSet = (typeof messages)[Language] & (typeof campaignMessages)[Language] & (typeof adminMessages)[Language] & (typeof sourceMessages)[Language] & (typeof reportMessages)[Language] & (typeof weeklyMessages)[Language] & (typeof correctionMessages)[Language];

const today = new Date();
const monthNow = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
const dateToday = `${monthNow}-${String(today.getDate()).padStart(2, "0")}`;

// Browsers often lack Uzbek month names ("2026 M12"), so they are spelled out here.
const uzMonths = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];

function monthLabel(month: string, language: Language) {
  const [year, value] = month.split("-").map(Number);
  if (language === "uz") return `${uzMonths[value - 1]} ${year}`;
  return new Intl.DateTimeFormat(language, { month: "long", year: "numeric" }).format(new Date(year, value - 1, 1));
}

/** Report id from the channel button link (?startapp=report_12), if the app was opened that way. */
const startReportId = (() => {
  const match = /^report_(\d+)$/.exec(window.Telegram?.WebApp?.initDataUnsafe?.start_param ?? "");
  return match ? Number(match[1]) : null;
})();

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** Stored UTC timestamp -> "04.12.2026 20:38" in Korea time, readable in uz/ru/en alike. */
const koreaDateTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function formatDate(value: string) {
  return koreaDateTime.format(new Date(`${value.replace(" ", "T")}Z`)).replace(/\//g, ".").replace(", ", " ");
}

function App() {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem("masjid-language") as Language) || "uz");
  const [screen, setScreen] = useState<Screen>(startReportId ? "weekly" : "home");
  const [weeklyReports, setWeeklyReports] = useState<WeeklyReport[]>([]);
  const [weeklyId, setWeeklyId] = useState<number | null>(startReportId);
  const [correctingWeekly, setCorrectingWeekly] = useState<WeeklyReport | null>(null);
  const [reportTab, setReportTab] = useState<"weekly" | "monthly">("weekly");
  const [notice, setNotice] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [funds, setFunds] = useState<Fund[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [month, setMonth] = useState(monthNow);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [entryType, setEntryType] = useState<EntryType>("income");
  const [correcting, setCorrecting] = useState<Transaction | null>(null);
  /** The entry just corrected: offers to record the right entry in its place. */
  const [correctionDone, setCorrectionDone] = useState<Transaction | null>(null);
  /** A corrected entry whose details pre-fill the New entry form. */
  const [entryPrefill, setEntryPrefill] = useState<Transaction | null>(null);

  const text = { ...messages[language], ...campaignMessages[language], ...adminMessages[language], ...sourceMessages[language], ...reportMessages[language], ...weeklyMessages[language], ...correctionMessages[language] };
  const isAdmin = Boolean(session?.admin);
  const canWrite = session?.admin?.role === "owner" || session?.admin?.role === "treasurer";
  const isOwner = session?.admin?.role === "owner";
  const canPublishWeekly = Boolean(canWrite && session?.weeklyReportsEnabled);

  async function refresh() {
    try {
      const [currentSession, fundData, campaignData, reportData, weeklyData] = await Promise.all([
        api.me(), api.funds(), api.campaigns(), api.report(month),
        api.weeklyReports().catch(() => ({ reports: [] as WeeklyReport[] })),
      ]);
      setWeeklyReports(weeklyData.reports);
      setError("");
      setSession(currentSession);
      setFunds(fundData.funds);
      setCampaigns(campaignData.campaigns);
      setReport(reportData);
      if (currentSession.admin) {
        const [historyData] = await Promise.all([api.transactions(month)]);
        setTransactions(historyData.transactions);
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

  useEffect(() => { void loadLatest(); }, [month]);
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
        note: String(formData.get("note") ?? ""),
      });
      const replacing = entryPrefill !== null;
      setEntryPrefill(null);
      setScreen(replacing ? "history" : "home");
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
      await api.correctTransaction(correcting.id, String(reason ?? "").trim());
      setCorrectionDone(correcting);
      setCorrecting(null);
      await refresh();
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
        title: formData.get("title"),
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
    if ((next === "history" || next === "record") && !isAdmin) return;
    if (next === "settings" && !isOwner) return;
    if (next === "weeklyNew" && !canPublishWeekly) return;
    setError("");
    setNotice("");
    setEntryPrefill(null);
    window.scrollTo(0, 0);
    setScreen(next);
  }

  function enterReplacement() {
    if (!correctionDone) return;
    const original = correctionDone;
    setCorrectionDone(null);
    setEntryType(original.type);
    navigate("record");
    setEntryPrefill(original);
  }

  function openWeekly(id: number) {
    setWeeklyId(id);
    navigate("weekly");
  }

  function startWeekly(correcting: WeeklyReport | null) {
    setCorrectingWeekly(correcting);
    navigate("weeklyNew");
  }

  async function weeklyPublished(id: number, message: string) {
    await refresh();
    openWeekly(id);
    setNotice(message);
  }

  const latestWeekly = weeklyReports.find((report) => !report.correctedById) ?? null;
  const navScreen: Screen = screen === "weekly" || screen === "weeklyNew" ? "reports" : screen;

  const navigation: { id: Screen; label: string; icon: LucideIcon }[] = [
    { id: "home", label: text.home, icon: House },
    { id: "reports", label: text.reports, icon: FileBarChart },
    { id: "campaigns", label: text.campaigns, icon: Flag },
    ...(isAdmin ? [
      { id: "history" as const, label: text.history, icon: History },
    ] : []),
    ...(isOwner ? [{ id: "settings" as const, label: text.settings, icon: Settings2 }] : []),
  ];

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); navigate("home"); }}>
        <span className="brand-mark"><Landmark size={21} strokeWidth={1.8} /></span><span className="brand-name">All-Buxoriy <b>Masjidi</b></span>
      </a>
      <div className="sidebar-caption">{text.communitySpace}</div>
      <nav className="side-nav" aria-label={text.navigation}>{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-link ${navScreen === id ? "active" : ""}`} onClick={() => navigate(id)}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{navScreen === id && <span className="nav-active-mark" />}</button>)}</nav>
      <div className="sidebar-bottom">
        {session?.admin ? <div className="role-note"><ShieldCheck size={17} /><span>{session.admin.name}<small>{text.roles[session.admin.role]}</small></span></div> : <div className="public-note"><span className="status-dot" />{text.publicView}</div>}
        <p>₩ {text.currencyWon}</p>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="breadcrumb"><span>{text.communitySpace}</span><ChevronRight size={14} /><b>{text[screen]}</b></div>
        <div className="topbar-actions">
          {import.meta.env.DEV && <span className="dev-indicator"><span />{text.localDemo}</span>}
            {screen !== "record" && <label className="language-select" aria-label={text.language}><span>{language.toUpperCase()}</span><select value={language} onChange={(event) => setLanguage(event.target.value as Language)}><option value="uz">O'zbekcha</option><option value="ru">Русский</option><option value="en">English</option></select></label>}
          {canWrite && <button className="primary-button top-entry" onClick={() => { setEntryType("income"); navigate("record"); }}><Plus size={17} />{text.newEntry}</button>}
        </div>
      </header>

      <div className="page-content">
        {notice && <div className="notice-banner" role="status"><Check size={18} /><span>{notice}</span><button aria-label={text.dismiss} onClick={() => setNotice("")}><X size={16} /></button></div>}
        {error && <div className="error-banner" role="alert"><CircleAlert size={18} /><span>{error}</span><button aria-label={text.dismiss} onClick={() => setError("")}><X size={16} /></button></div>}
        {loading ? <div className="loading-state"><span className="spinner" />{text.loading}</div> : <>
          {screen === "home" && <HomeScreen funds={funds} report={report} month={month} campaigns={campaigns} language={language} text={text} onNavigate={navigate} weekly={latestWeekly} onOpenWeekly={openWeekly} />}
          {screen === "reports" && <>
            <div className="segmented-control report-tabs" role="tablist" aria-label={text.reports}>
              <button role="tab" aria-selected={reportTab === "weekly"} className={reportTab === "weekly" ? "selected" : ""} onClick={() => setReportTab("weekly")}>{text.weeklyTab}</button>
              <button role="tab" aria-selected={reportTab === "monthly"} className={reportTab === "monthly" ? "selected" : ""} onClick={() => setReportTab("monthly")}>{text.monthlyTab}</button>
            </div>
            {reportTab === "weekly" ? <>
              <PageIntro eyebrow={text.overview} title={text.weeklyReports} description={text.weeklyReportsDescription} />
              <WeeklyList reports={weeklyReports} language={language} text={text} canWrite={canPublishWeekly} onOpen={openWeekly} onCreate={() => startWeekly(null)} />
            </> : <ReportsScreen report={report} month={month} onMonth={setMonth} language={language} text={text} />}
          </>}
          {screen === "weekly" && weeklyId !== null && <WeeklyDetail id={weeklyId} language={language} text={text} canWrite={canPublishWeekly} onBack={() => navigate("reports")} onOpen={openWeekly} onCorrect={(item) => startWeekly(item)} />}
          {screen === "weeklyNew" && canPublishWeekly && <PageIntro eyebrow={text.adminRecording} title={correctingWeekly ? text.publishCorrection : text.weeklyNew} description={text.fileStaysOnPhone} />}
          {screen === "weeklyNew" && canPublishWeekly && <WeeklyCreate key={correctingWeekly?.id ?? "new"} correcting={correctingWeekly} language={language} text={text} onPublished={(id, message) => void weeklyPublished(id, message)} onCancel={() => navigate("reports")} />}
          {screen === "campaigns" && <CampaignsScreen campaigns={campaigns} funds={funds} language={language} canManage={Boolean(canWrite)} busy={busy} onCreate={submitCampaign} onClose={closeCampaign} text={text} />}
          {screen === "record" && canWrite && <RecordScreen key={entryPrefill?.id ?? "new"} prefill={entryPrefill} funds={funds} campaigns={campaigns} language={language} type={entryType} onType={setEntryType} onSubmit={submitEntry} busy={busy} text={text} />}
          {screen === "history" && isAdmin && <HistoryScreen transactions={transactions} funds={funds} month={month} onMonth={setMonth} language={language} canWrite={Boolean(canWrite)} onCorrect={setCorrecting} text={text} />}
          {screen === "settings" && isOwner && <SettingsScreen admins={admins} onSubmitAdmin={submitAdmin} onAdminActive={setAdminActive} busy={busy} text={text} />}
        </>}
      </div>
    </main>

    <nav className="mobile-nav" aria-label={text.navigation}>{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={navScreen === id ? "selected" : ""} aria-current={navScreen === id ? "page" : undefined} onClick={() => navigate(id)}><Icon size={19} strokeWidth={1.8} /><span>{label}</span></button>)}</nav>

    {correcting && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCorrecting(null); }}>
      <form className="dialog" onSubmit={submitCorrection} aria-labelledby="correction-title">
        <div className="dialog-head"><div><span className="eyebrow">{fill(text.entryNumber, { id: correcting.id })}</span><h2 id="correction-title">{text.correctTitle}</h2></div><button type="button" className="icon-button dialog-close" aria-label={text.close} onClick={() => setCorrecting(null)}><X size={19} /></button></div>
        <div className="correction-summary"><strong className={correcting.type === "income" ? "positive" : ""}>{correcting.type === "income" ? "+" : "−"}{formatWon(correcting.amount, language)}</strong><span>{correcting.purpose || localizeFund({ nameUz: correcting.fundName, nameRu: correcting.fundNameRu, nameEn: correcting.fundNameEn }, language)} · {formatDate(correcting.createdAt)}</span></div>
        <p className="correction-warning"><CircleAlert size={16} />{text.correctWhatHappens}</p>
        <label className="field-label correction-reason">{text.correctReasonLabel}<textarea name="reason" required minLength={10} maxLength={500} rows={4} placeholder={text.correctReasonPlaceholder} /><small>{text.correctReasonHint}</small></label>
        <div className="dialog-actions"><button type="button" className="secondary-button" onClick={() => setCorrecting(null)}>{text.cancel}</button><button className="primary-button" disabled={busy}><ReceiptText size={17} />{busy ? text.saving : text.confirmCorrect}</button></div>
      </form>
    </div>}

    {correctionDone && <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="correction-done-title">
        <div className="dialog-head"><div><span className="eyebrow">{fill(text.entryNumber, { id: correctionDone.id })}</span><h2 id="correction-done-title"><Check size={20} /> {text.correctedDoneTitle}</h2></div></div>
        <p className="dialog-copy">{text.enterCorrectQuestion}</p>
        <div className="dialog-actions"><button type="button" className="secondary-button" onClick={() => setCorrectionDone(null)}>{text.later}</button><button type="button" className="primary-button" onClick={enterReplacement}><Plus size={17} />{text.enterCorrect}</button></div>
      </div>
    </div>}
  </div>;
}

function PageIntro({ eyebrow, title, description, right }: { eyebrow: string; title: string; description: string; right?: ReactNode }) {
  return <div className="page-intro"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{right}</div>;
}

function HomeScreen({ funds, report, month, campaigns, language, text, onNavigate, weekly, onOpenWeekly }: { weekly: WeeklyReport | null; onOpenWeekly: (id: number) => void; funds: Fund[]; report: Report | null; month: string; campaigns: Campaign[]; language: Language; text: TextSet; onNavigate: (screen: Screen) => void }) {
  const generalFunds = funds;
  const generalFundIds = new Set(generalFunds.map((fund) => fund.id));
  const generalReport = report?.funds.filter((fund) => generalFundIds.has(fund.fundId)) ?? [];
  const totalBalance = generalFunds.reduce((sum, fund) => sum + Number(fund.balance), 0);
  const cashBalance = generalFunds.reduce((sum, fund) => sum + Number(fund.cashBalance), 0);
  const bankBalance = generalFunds.reduce((sum, fund) => sum + Number(fund.bankBalance), 0);
  const monthlyIncome = generalReport.reduce((sum, fund) => sum + Number(fund.income), 0);
  const monthlyExpenses = generalReport.reduce((sum, fund) => sum + Number(fund.expenses), 0);
  return <>
    {weekly && <WeeklyCard report={weekly} language={language} text={text} onOpen={onOpenWeekly} />}
    <PageIntro eyebrow={text.overview} title={text.welcomeTitle} description={text.welcomeDescription} right={<span className="today-pill"><CalendarDays size={15} />{new Intl.DateTimeFormat(language === "uz" ? "uz-UZ" : language === "ru" ? "ru-RU" : "en-US", { dateStyle: "medium" }).format(today)}</span>} />
    <section className="overview-grid" aria-label={text.financialOverview}>
      <div className="balance-panel"><div className="balance-top"><span>{text.totalFundsAmount}</span><span className="balance-icon"><Wallet size={19} /></span></div><strong>{formatWon(totalBalance, language)}</strong><span className="balance-foot"><span className="status-dot" />{text.acrossFunds.replace("{count}", String(generalFunds.length))}</span></div>
      <div className="metric-panel"><span className="metric-label">{text.monthlyIncome}</span><strong className="positive">{formatWon(monthlyIncome, language)}</strong><span className="metric-foot"><ArrowDownRight size={15} />{monthLabel(month, language)}</span></div>
      <div className="metric-panel"><span className="metric-label">{text.monthlyExpenses}</span><strong>{formatWon(monthlyExpenses, language)}</strong><span className="metric-foot muted"><ArrowUpRight size={15} />{monthLabel(month, language)}</span></div>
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

function ReportsScreen({ report, month, onMonth, language, text }: { report: Report | null; month: string; onMonth: (month: string) => void; language: Language; text: TextSet }) {
  const funds = report?.funds ?? [];
  const income = funds.reduce((sum, fund) => sum + Number(fund.income), 0);
  const expenses = funds.reduce((sum, fund) => sum + Number(fund.expenses), 0);
  return <>
    <PageIntro eyebrow={text.reporting} title={text.monthlyReports} description={text.reportDescription} right={<label className="month-picker"><CalendarDays size={16} /><span>{monthLabel(month, language)}</span><input aria-label={text.selectMonth} type="month" value={month} onChange={(event) => onMonth(event.target.value)} /></label>} />
    <div className="report-stats"><div><span>{text.totalIncome}</span><strong className="positive">{formatWon(income, language)}</strong></div><div><span>{text.totalExpenses}</span><strong>{formatWon(expenses, language)}</strong></div><div><span>{text.netMovement}</span><strong className={income - expenses >= 0 ? "positive" : "negative"}>{formatWon(income - expenses, language)}</strong></div></div>
    <section className="data-section report-section"><div className="section-heading"><div><span className="eyebrow">{monthLabel(month, language)}</span><h2>{text.fundBreakdown}</h2></div><span className="report-lock"><ShieldCheck size={15} />{text.verifiedTotals}</span></div>
      <div className="fund-table-wrap"><table className="fund-table"><thead><tr><th>{text.fund}</th><th className="align-right">{text.income}</th><th className="align-right">{text.expenses}</th><th className="align-right">{text.net}</th></tr></thead><tbody>
        {funds.map((fund) => { const net = Number(fund.income) - Number(fund.expenses); const fundLabel = localizeFund({ nameUz: fund.fundName, nameRu: fund.fundNameRu, nameEn: fund.fundNameEn }, language); return <tr key={fund.fundId}><td><strong>{fundLabel}</strong></td><td className="align-right amount-cell positive">{formatWon(Number(fund.income), language)}</td><td className="align-right amount-cell">{formatWon(Number(fund.expenses), language)}</td><td className={`align-right amount-cell ${net >= 0 ? "positive" : "negative"}`}>{formatWon(net, language)}</td></tr>; })}
        {funds.length === 0 && <tr><td colSpan={4} className="empty-cell">{text.noReport}</td></tr>}
      </tbody><tfoot><tr><th>{text.total}</th><th className="align-right">{formatWon(income, language)}</th><th className="align-right">{formatWon(expenses, language)}</th><th className="align-right">{formatWon(income - expenses, language)}</th></tr></tfoot></table></div>
    </section>
    <section className="data-section report-section"><div className="section-heading"><div><span className="eyebrow">{monthLabel(month, language)}</span><h2>{text.spendingItems}</h2></div></div>
      <div className="transaction-list">{(report?.spending ?? []).map((item) => <article className="transaction-row" key={item.id}><span className="transaction-icon expense"><ArrowUpRight size={18} /></span><div className="transaction-description"><strong>{item.purpose}</strong><span>{localizeFund({ nameUz: item.fundName, nameRu: item.fundNameRu, nameEn: item.fundNameEn }, language)} · {formatDate(item.createdAt)}</span></div><div className="transaction-amount"><strong>−{formatWon(Number(item.amount), language)}</strong></div></article>)}{(report?.spending ?? []).length === 0 && <div className="empty-cell">{text.noSpending}</div>}</div>
    </section>
    <p className="report-footnote"><ShieldCheck size={15} />{text.correctionsExcluded}</p>
  </>;
}

function CampaignsScreen({ campaigns, funds, language, canManage, busy, onCreate, onClose, text }: { campaigns: Campaign[]; funds: Fund[]; language: Language; canManage: boolean; busy: boolean; onCreate: (event: FormEvent<HTMLFormElement>) => void; onClose: (id: number, status: "completed" | "closed") => void; text: TextSet }) {
  const [creating, setCreating] = useState(false);
  return <><PageIntro eyebrow={text.communityGiving} title={text.campaigns} description={text.campaignDescription} right={canManage ? <button className="primary-button" onClick={() => setCreating((value) => !value)}>{creating ? <X size={16} /> : <Plus size={16} />}{creating ? text.cancel : text.createCampaign}</button> : undefined} />
    {creating && <form className="campaign-form" onSubmit={onCreate}><div className="campaign-form-title"><span className="eyebrow">{text.newCampaign}</span><strong>{text.campaignFormHint}</strong></div><div className="campaign-form-grid">
      <label className="field-label">{text.campaignTitle}<input name="title" required minLength={2} maxLength={160} /></label>
      <label className="field-label">{text.fund}<select name="fundId" required>{funds.map((fund) => <option key={fund.id} value={fund.id}>{localizeFund(fund, language)}</option>)}</select></label><label className="field-label">{text.goalAmount}<input name="goalAmount" type="number" min="1" step="1" required /></label><label className="field-label">{text.startDate}<input name="startDate" type="date" defaultValue={dateToday} required /></label>
    </div><div className="campaign-form-actions"><span className="form-safe"><ShieldCheck size={15} />{text.wholeNumberOnly}</span><button className="primary-button" disabled={busy || funds.length === 0}><Check size={16} />{busy ? text.saving : text.saveCampaign}</button></div></form>}
    {campaigns.length ? <div className="campaign-grid">{campaigns.map((campaign) => { const raised = Number(campaign.raised); const goal = Number(campaign.goalAmount); const progress = Math.min(100, Math.round((raised / goal) * 100)); return <article className="campaign-card" key={campaign.id}><div className="campaign-card-top"><span className="campaign-emblem"><Flag size={19} /></span><span className="fund-tag">{localizeFund({ nameUz: campaign.fundName, nameRu: campaign.fundNameRu, nameEn: campaign.fundNameEn }, language)}</span></div><h2>{localizeTitle(campaign, language)}</h2><div className="campaign-large-amount">{formatWon(raised, language)} <small>{text.raised}</small></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><div className="campaign-row campaign-foot"><span>{progress}% {text.complete}</span><span>{text.goal} {formatWon(goal, language)}</span></div>{canManage && <div className="campaign-admin-actions"><button className="text-button" disabled={busy} onClick={() => onClose(campaign.id, "completed")}><Check size={14} />{text.markCompleted}</button><button className="text-button close-campaign" disabled={busy} onClick={() => onClose(campaign.id, "closed")}><X size={14} />{text.closeCampaign}</button></div>}</article>; })}</div> : !creating ? <div className="empty-state"><span className="empty-icon"><Flag size={25} /></span><h2>{text.noCampaigns}</h2><p>{text.noCampaignsHint}</p></div> : null}
  </>;
}

function RecordScreen({ funds, campaigns, language, type, onType, onSubmit, busy, text, prefill }: { funds: Fund[]; campaigns: Campaign[]; language: Language; type: EntryType; onType: (type: EntryType) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; busy: boolean; text: TextSet; prefill: Transaction | null }) {
  const [selectedFund, setSelectedFund] = useState(String(prefill?.fundId ?? funds[0]?.id ?? ""));
  const availableCampaigns = campaigns.filter((campaign) => String(campaign.fundId) === selectedFund);
  return <><PageIntro eyebrow={text.adminRecording} title={text.newEntry} description={text.entryDescription} />
    {prefill && <p className="replace-banner"><CircleAlert size={17} /><span>{fill(text.replacingEntry, { id: prefill.id })}</span></p>}
    <form className="entry-form" onSubmit={onSubmit}>
      <div className="segmented-control" role="group" aria-label={text.entryType}><button type="button" className={type === "income" ? "selected income-selected" : ""} onClick={() => onType("income")}><ArrowDownRight size={17} />{text.income}</button><button type="button" className={type === "expense" ? "selected expense-selected" : ""} onClick={() => onType("expense")}><ArrowUpRight size={17} />{text.expense}</button></div>
      <div className="entry-fields">
        <label className="field-label amount-field">{text.amountWon}<div className="amount-input"><span>₩</span><input name="amount" type="number" min="1" step="1" inputMode="numeric" placeholder="0" defaultValue={prefill?.amount} required /></div><small>{text.wholeNumberOnly}</small></label>
        <label className="field-label">{text.fund}<select name="fundId" value={selectedFund} onChange={(event) => setSelectedFund(event.target.value)} required>{funds.map((item) => <option value={item.id} key={item.id}>{localizeFund(item, language)}</option>)}</select></label>
        <label className="field-label">{text.sources}<select name="method" defaultValue={prefill?.method ?? "cash"} required><option value="cash">{text.cashSource}</option><option value="bank">{text.bankSource}</option></select></label>
        {type === "income" && availableCampaigns.length > 0 && <label className="field-label">{text.campaignOptional}<select name="campaignId" defaultValue={prefill?.campaignId ?? ""}><option value="">{text.noCampaign}</option>{availableCampaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{localizeTitle(campaign, language)}</option>)}</select></label>}
        {type === "expense" && <label className="field-label field-wide">{text.purpose}<input name="purpose" required maxLength={200} placeholder={text.purposePlaceholder} defaultValue={prefill?.purpose ?? ""} /></label>}
        <label className="field-label field-wide">{text.noteOptional}<textarea name="note" rows={3} maxLength={500} placeholder={text.notePlaceholder} defaultValue={prefill ? fill(text.replacesNote, { id: prefill.id }) : ""} /></label>
      </div>
      <div className="form-actions"><span className="form-safe"><ShieldCheck size={15} />{text.immutableNotice}</span><button className="primary-button" disabled={busy || funds.length === 0}>{busy ? text.saving : <><Check size={17} />{text.saveEntry}</>}</button></div>
    </form>
  </>;
}

function EntryDetails({ entry, language, canWrite, onCorrect, onClose, text }: { entry: Transaction; language: Language; canWrite: boolean; onCorrect: (transaction: Transaction) => void; onClose: () => void; text: TextSet }) {
  const fundLabel = localizeFund({ nameUz: entry.fundName, nameRu: entry.fundNameRu, nameEn: entry.fundNameEn }, language);
  const corrected = entry.correctionId !== null;
  const method = entry.method === "bank" ? text.bankTransfer : entry.method === "cash" ? text.cash : "";
  return <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog entry-dialog" role="dialog" aria-modal="true" aria-labelledby="entry-title">
      <div className="dialog-head"><div><span className="eyebrow">{fill(text.entryNumber, { id: entry.id })}</span><h2 id="entry-title">{corrected ? text.correctionHistory : entry.type === "income" ? text.income : text.expense}</h2></div><button type="button" className="icon-button dialog-close" aria-label={text.close} onClick={onClose}><X size={19} /></button></div>
      <ol className="entry-timeline">
        <li>
          <span className="timeline-dot"><ReceiptText size={15} /></span>
          <div>
            {corrected && <span className="timeline-label">{text.originalEntry}</span>}
            <strong className={`timeline-amount ${entry.type === "income" ? "positive" : ""} ${corrected ? "struck" : ""}`}>{entry.type === "income" ? "+" : "−"}{formatWon(entry.amount, language)}</strong>
            <dl>
              <dt>{text.fund}</dt><dd>{fundLabel}{method && ` · ${method}`}</dd>
              {entry.purpose && <><dt>{text.purpose}</dt><dd>{entry.purpose}</dd></>}
              {entry.note && <><dt>{text.entryNote}</dt><dd>{entry.note}</dd></>}
              <dt>{text.recordedBy}</dt><dd>{entry.createdBy} · {formatDate(entry.createdAt)}</dd>
            </dl>
          </div>
        </li>
        {corrected && <li className="timeline-correction">
          <span className="timeline-dot"><History size={15} /></span>
          <div>
            <span className="timeline-label">{text.correctionStep}</span>
            <dl>
              <dt>{text.explanation}</dt><dd className="timeline-reason">{entry.correctionReason}</dd>
              <dt>{text.correctedByAdmin}</dt><dd>{entry.correctedBy} · {entry.correctedAt ? formatDate(entry.correctedAt) : ""}</dd>
            </dl>
          </div>
        </li>}
      </ol>
      {corrected && <p className="correction-note"><ShieldCheck size={15} />{text.notCounted}</p>}
      <div className="dialog-actions">
        <button type="button" className="secondary-button" onClick={onClose}>{text.close}</button>
        {canWrite && !corrected && <button type="button" className="primary-button" onClick={() => { onClose(); onCorrect(entry); }}><ReceiptText size={17} />{text.correct}</button>}
      </div>
    </div>
  </div>;
}

function HistoryScreen({ transactions, funds, month, onMonth, language, canWrite, onCorrect, text }: { transactions: Transaction[]; funds: Fund[]; month: string; onMonth: (month: string) => void; language: Language; canWrite: boolean; onCorrect: (transaction: Transaction) => void; text: TextSet }) {
  const [filter, setFilter] = useState("all");
  const [fundFilter, setFundFilter] = useState("all");
  const [opened, setOpened] = useState<Transaction | null>(null);
  const visible = transactions.filter((transaction) => (filter === "all" || transaction.type === filter) && (fundFilter === "all" || String(transaction.fundId) === fundFilter));
  return <><PageIntro eyebrow={text.adminRecording} title={text.transactionHistory} description={text.historyDescription} right={<label className="month-picker"><CalendarDays size={16} /><span>{monthLabel(month, language)}</span><input aria-label={text.selectMonth} type="month" value={month} onChange={(event) => onMonth(event.target.value)} /></label>} />
    <section className="data-section history-section"><div className="table-toolbar"><div className="segmented-control compact" role="group" aria-label={text.filterType}><button className={filter === "all" ? "selected" : ""} onClick={() => setFilter("all")}>{text.all}</button><button className={filter === "income" ? "selected income-selected" : ""} onClick={() => setFilter("income")}>{text.income}</button><button className={filter === "expense" ? "selected expense-selected" : ""} onClick={() => setFilter("expense")}>{text.expense}</button></div><select className="fund-filter" aria-label={text.fund} value={fundFilter} onChange={(event) => setFundFilter(event.target.value)}><option value="all">{text.allFunds}</option>{funds.map((fund) => <option key={fund.id} value={fund.id}>{localizeFund(fund, language)}</option>)}</select><span className="result-count">{visible.length} {text.entries}</span></div>
      <div className="transaction-list">{visible.map((transaction) => {
        const fundLabel = localizeFund({ nameUz: transaction.fundName, nameRu: transaction.fundNameRu, nameEn: transaction.fundNameEn }, language);
        const corrected = transaction.correctionId !== null;
        return <button type="button" className={`transaction-row ${corrected ? "is-corrected" : ""}`} key={transaction.id} onClick={() => setOpened(transaction)}>
          <span className={`transaction-icon ${transaction.type}`}>{transaction.type === "income" ? <ArrowDownRight size={18} /> : <ArrowUpRight size={18} />}</span>
          <span className="transaction-description"><strong>{transaction.purpose || fundLabel}</strong><span>{fundLabel} · {formatDate(transaction.createdAt)} · {transaction.createdBy}</span>{corrected ? <small className="corrected-reason">{transaction.correctionReason}</small> : transaction.note && <small>{transaction.note}</small>}</span>
          <span className="transaction-amount"><strong className={transaction.type === "income" && !corrected ? "positive" : ""}>{transaction.type === "income" ? "+" : "−"}{formatWon(transaction.amount, language)}</strong>{corrected ? <span className="corrected-tag"><History size={12} />{text.corrected}</span> : <span>{transaction.method === "bank" ? text.bankTransfer : text.cash}</span>}</span>
          <ChevronRight size={16} className="transaction-chevron" />
        </button>;
      })}{visible.length === 0 && <div className="empty-cell">{text.noTransactions}</div>}</div>
      <div className="history-footer"><ShieldCheck size={15} />{text.historyImmutable}</div>
    </section>
    {opened && <EntryDetails entry={opened} language={language} canWrite={canWrite} onCorrect={onCorrect} onClose={() => setOpened(null)} text={text} />}
  </>;
}

function SettingsScreen({ admins, onSubmitAdmin, onAdminActive, busy, text }: { admins: AdminAccount[]; onSubmitAdmin: (event: FormEvent<HTMLFormElement>) => void; onAdminActive: (telegramId: number, active: boolean) => void; busy: boolean; text: TextSet }) {
  return <><PageIntro eyebrow={text.administration} title={text.settings} description={text.settingsDescription} />
    <section className="settings-section">
      <div className="section-heading"><div><span className="eyebrow">{text.administration}</span><h2>{text.adminAccounts}</h2></div><span className="settings-count"><ShieldCheck size={15} />{admins.filter((admin) => admin.active).length}</span></div>
      <p className="settings-copy">{text.adminAccountsDescription}</p>
      <div className="recipient-list">{admins.map((admin) => <div className="recipient-row admin-row" key={admin.telegramId}><span className="recipient-avatar"><ShieldCheck size={16} /></span><span className="admin-name">{admin.name}<small>Telegram ID {admin.telegramId}</small></span><span className="admin-role-label">{text.roles[admin.role]}</span><span className={`recipient-status ${admin.active ? "eligible" : "inactive"}`}>{admin.active ? text.active : text.inactive}</span>{Boolean(admin.active) && <button className="deactivate-button" title={text.deactivateAdmin} aria-label={`${text.deactivateAdmin}: ${admin.name}`} disabled={busy || (admin.role === "owner" && admins.filter((item) => item.active && item.role === "owner").length < 2)} onClick={() => onAdminActive(admin.telegramId, false)}><X size={15} /></button>}</div>)}{admins.length === 0 && <div className="empty-cell">{text.noAdmins}</div>}</div>
      <form className="admin-form" onSubmit={onSubmitAdmin}><label className="field-label">{text.adminName}<input name="name" minLength={2} maxLength={100} required /></label><label className="field-label">{text.telegramId}<input name="telegramId" type="number" min="1" step="1" required /></label><label className="field-label">{text.role}<select name="role"><option value="treasurer">{text.roles.treasurer}</option><option value="viewer">{text.roles.viewer}</option><option value="owner">{text.roles.owner}</option></select></label><button className="primary-button" disabled={busy}><Plus size={16} />{text.addAdmin}</button></form>
    </section>
  </>;
}

export default App;

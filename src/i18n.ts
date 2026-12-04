export type Language = "uz" | "ru" | "en";

export const messages = {
  uz: {
    navigation: "Asosiy navigatsiya", communitySpace: "Masjid moliyasi", home: "Bosh sahifa", reports: "Hisobotlar", campaigns: "Loyihalar", record: "Yangi yozuv", history: "Tranzaksiyalar", settings: "Sozlamalar", language: "Til", localDemo: "Mahalliy sinov", publicView: "Ommaviy ko'rinish", currencyWon: "Koreys voni", dismiss: "Yopish", loading: "Ma'lumotlar yuklanmoqda…", loadError: "Ma'lumotlarni yuklab bo'lmadi.", saveError: "Saqlashda xatolik yuz berdi.",
    roles: { owner: "Egasi", treasurer: "Xazinachi", viewer: "Kuzatuvchi" }, newEntry: "Yangi yozuv", overview: "Ochiq va ishonchli hisob", welcomeTitle: "All-Buxoriy Masjidi", welcomeDescription: "Masjid mablag'lari holati va oylik harakati.", financialOverview: "Moliyaviy ko'rsatkichlar", totalBalance: "Jami mablag' qoldig'i", acrossFunds: "{count} ta faol jamg'arma", monthlyIncome: "Oylik tushum", monthlySummary: "Joriy oy", monthlyExpenses: "Oylik xarajat", fundManagement: "Mablag'lar", fundBalances: "Jamg'armalar qoldig'i", fullReport: "Hisobot", fund: "Jamg'arma", type: "Turi", balance: "Qoldiq", masjidFund: "Masjid", noFunds: "Faol jamg'armalar topilmadi.", communityGiving: "Jamoat ehsonlari", activeCampaigns: "Faol loyihalar", raised: "yig'ildi", goal: "Maqsad", noCampaigns: "Hozircha faol loyiha yo'q", noCampaignsHint: "Faol loyihalar ochilganda, ularning maqsadi va yig'im holati shu yerda ko'rsatiladi.", viewCampaigns: "Loyihalarni ko'rish", transparencyNote: "Qoldiqlar tranzaksiyalar asosida hisoblanadi.", wholeWonOnly: "Faqat butun von bilan hisoblanadi.",
    reporting: "Oylik tahlil", monthlyReports: "Moliyaviy hisobotlar", reportDescription: "Har bir jamg'arma bo'yicha tushum va xarajatlar.", selectMonth: "Oyni tanlang", totalIncome: "Jami tushum", totalExpenses: "Jami xarajat", netMovement: "Sof o'zgarish", fundBreakdown: "Jamg'arma bo'yicha", verifiedTotals: "Yozuvlar asosida", income: "Kirim", expenses: "Chiqim", net: "Sof", total: "Jami", noReport: "Bu oy uchun yozuvlar yo'q.", correctionsExcluded: "Tuzatishlar dastlabki kirim yoki chiqimni bekor qiladi va alohida xarajat sifatida hisoblanmaydi.", campaignDescription: "Maqsadli yig'imlarning borishi va yig'ilgan mablag'.", complete: "bajarildi",
    adminRecording: "Xavfsiz boshqaruv", entryDescription: "Yangi kirim yoki xarajatni qayd eting. Saqlangan yozuvni o'zgartirib yoki o'chirib bo'lmaydi.", entryType: "Tranzaksiya turi", amountWon: "Miqdori, ₩", wholeNumberOnly: "Faqat butun son kiriting.", paymentMethod: "To'lov usuli", cash: "Naqd", bankTransfer: "Bank o'tkazmasi", campaignOptional: "Loyiha (ixtiyoriy)", noCampaign: "Loyihaga biriktirilmagan", purpose: "Xarajat maqsadi", purposePlaceholder: "Masalan, elektr to'lovi", noteOptional: "Izoh (ixtiyoriy)", notePlaceholder: "Qo'shimcha ma'lumot", immutableNotice: "Yozuvlar tarixda saqlanadi va o'zgartirilmaydi.", saving: "Saqlanmoqda…", saveEntry: "Yozuvni saqlash", transactionHistory: "Tranzaksiyalar tarixi", historyDescription: "Kirim va chiqimlarni ko'ring, kerak bo'lsa qarshi yozuv bilan tuzating.", filterType: "Turi bo'yicha saralash", all: "Hammasi", entries: "yozuv", expense: "Chiqim", correction: "Tuzatish", corrected: "Tuzatildi", reversal: "Qaytarma yozuv", correct: "Tuzatish", noTransactions: "Bu davrda tranzaksiyalar topilmadi.", historyImmutable: "Har bir yozuv kim tomonidan va qachon kiritilgani bilan saqlanadi.", administration: "Boshqaruv", settingsDescription: "Administratorlar va ularning huquqlari.", inactive: "Faol emas", ledgerCorrection: "Hisobni tuzatish", reverseEntry: "Qarshi yozuv kiritilsinmi?", reverseHint: "Bu amal", reverseKeepsRecord: "miqdoridagi teskari yozuvni qo'shadi. Asl yozuv saqlanib qoladi.", correctionReason: "Tuzatish sababi", correctionPlaceholder: "Sababini yozing", cancel: "Bekor qilish", confirmCorrection: "Qarshi yozuv qo'shish", close: "Yopish",
  },
  ru: {
    navigation: "Основная навигация", communitySpace: "Финансы мечети", home: "Главная", reports: "Отчёты", campaigns: "Сборы", record: "Новая запись", history: "Операции", settings: "Настройки", language: "Язык", localDemo: "Локальный режим", publicView: "Публичный просмотр", currencyWon: "Корейская вона", dismiss: "Закрыть", loading: "Загрузка данных…", loadError: "Не удалось загрузить данные.", saveError: "Не удалось сохранить.",
    roles: { owner: "Владелец", treasurer: "Казначей", viewer: "Наблюдатель" }, newEntry: "Новая запись", overview: "Открытый и понятный учёт", welcomeTitle: "Мечеть Аль-Бухари", welcomeDescription: "Состояние фондов мечети и движение средств за месяц.", financialOverview: "Финансовая сводка", totalBalance: "Общий остаток", acrossFunds: "Активных фондов: {count}", monthlyIncome: "Поступления за месяц", monthlySummary: "Текущий месяц", monthlyExpenses: "Расходы за месяц", fundManagement: "Средства", fundBalances: "Остатки по фондам", fullReport: "Отчёт", fund: "Фонд", type: "Тип", balance: "Остаток", masjidFund: "Мечеть", noFunds: "Активные фонды не найдены.", communityGiving: "Пожертвования общины", activeCampaigns: "Активные сборы", raised: "собрано", goal: "Цель", noCampaigns: "Активных сборов пока нет", noCampaignsHint: "Когда появятся сборы, здесь будут показаны их цели и ход сбора.", viewCampaigns: "Смотреть сборы", transparencyNote: "Остатки рассчитываются по операциям.", wholeWonOnly: "Суммы учитываются целыми вонами.",
    reporting: "Ежемесячный обзор", monthlyReports: "Финансовые отчёты", reportDescription: "Поступления и расходы по каждому фонду.", selectMonth: "Выберите месяц", totalIncome: "Всего поступило", totalExpenses: "Всего потрачено", netMovement: "Чистое изменение", fundBreakdown: "По фондам", verifiedTotals: "По записям", income: "Поступление", expenses: "Расход", net: "Итого", total: "Всего", noReport: "За этот месяц записей нет.", correctionsExcluded: "Корректировки отменяют исходную операцию и не считаются отдельным расходом.", campaignDescription: "Ход целевых сборов и собранные суммы.", complete: "выполнено",
    adminRecording: "Управление записями", entryDescription: "Добавьте поступление или расход. Сохранённую запись нельзя изменить или удалить.", entryType: "Тип операции", amountWon: "Сумма, ₩", wholeNumberOnly: "Введите целое число.", paymentMethod: "Способ оплаты", cash: "Наличные", bankTransfer: "Банковский перевод", campaignOptional: "Сбор (необязательно)", noCampaign: "Без привязки к сбору", purpose: "Назначение расхода", purposePlaceholder: "Например, оплата электричества", noteOptional: "Примечание (необязательно)", notePlaceholder: "Дополнительная информация", immutableNotice: "Записи сохраняются в истории без возможности изменения.", saving: "Сохранение…", saveEntry: "Сохранить запись", transactionHistory: "История операций", historyDescription: "Просматривайте поступления и расходы и исправляйте их обратной записью.", filterType: "Фильтр по типу", all: "Все", entries: "записей", expense: "Расход", correction: "Корректировка", corrected: "Исправлено", reversal: "Обратная запись", correct: "Исправить", noTransactions: "За этот период операций нет.", historyImmutable: "Для каждой записи сохраняются автор и время создания.", administration: "Администрирование", settingsDescription: "Администраторы и их права доступа.", inactive: "Неактивен", ledgerCorrection: "Корректировка учёта", reverseEntry: "Добавить обратную запись?", reverseHint: "Будет добавлена обратная запись на сумму", reverseKeepsRecord: ". Исходная запись останется в истории.", correctionReason: "Причина корректировки", correctionPlaceholder: "Укажите причину", cancel: "Отмена", confirmCorrection: "Добавить запись", close: "Закрыть",
  },
  en: {
    navigation: "Main navigation", communitySpace: "Masjid finances", home: "Home", reports: "Reports", campaigns: "Campaigns", record: "New entry", history: "Transactions", settings: "Settings", language: "Language", localDemo: "Local demo", publicView: "Public view", currencyWon: "Korean won", dismiss: "Dismiss", loading: "Loading records…", loadError: "Could not load the records.", saveError: "Could not save your change.",
    roles: { owner: "Owner", treasurer: "Treasurer", viewer: "Viewer" }, newEntry: "New entry", overview: "Transparent community ledger", welcomeTitle: "All-Buxoriy Masjidi", welcomeDescription: "A clear view of masjid funds and monthly activity.", financialOverview: "Financial overview", totalBalance: "Total available balance", acrossFunds: "Across {count} active funds", monthlyIncome: "Monthly income", monthlySummary: "Current month", monthlyExpenses: "Monthly expenses", fundManagement: "Funds", fundBalances: "Fund balances", fullReport: "Full report", fund: "Fund", type: "Type", balance: "Balance", masjidFund: "Masjid", noFunds: "No active funds were found.", communityGiving: "Community giving", activeCampaigns: "Active campaigns", raised: "raised", goal: "Goal", noCampaigns: "No active campaigns yet", noCampaignsHint: "When a campaign opens, its target and progress will appear here.", viewCampaigns: "View campaigns", transparencyNote: "Balances are calculated from ledger entries.", wholeWonOnly: "All amounts use whole won.",
    reporting: "Monthly review", monthlyReports: "Financial reports", reportDescription: "Income and expenses grouped by fund.", selectMonth: "Choose month", totalIncome: "Total income", totalExpenses: "Total expenses", netMovement: "Net movement", fundBreakdown: "By fund", verifiedTotals: "Ledger totals", income: "Income", expenses: "Expenses", net: "Net", total: "Total", noReport: "No entries for this month.", correctionsExcluded: "Corrections reverse the original entry and are not counted as separate spending.", campaignDescription: "Progress and totals for active community campaigns.", complete: "complete",
    adminRecording: "Admin ledger", entryDescription: "Record an incoming donation or outgoing expense. Saved entries cannot be edited or deleted.", entryType: "Entry type", amountWon: "Amount, ₩", wholeNumberOnly: "Use a whole number.", paymentMethod: "Payment method", cash: "Cash", bankTransfer: "Bank transfer", campaignOptional: "Campaign (optional)", noCampaign: "Not linked to a campaign", purpose: "Expense purpose", purposePlaceholder: "For example, electricity bill", noteOptional: "Note (optional)", notePlaceholder: "Additional details", immutableNotice: "Entries remain in the ledger and cannot be changed.", saving: "Saving…", saveEntry: "Save entry", transactionHistory: "Transaction history", historyDescription: "Review entries and correct mistakes with a reversing entry.", filterType: "Filter by type", all: "All", entries: "entries", expense: "Expense", correction: "Correction", corrected: "Corrected", reversal: "Reversal", correct: "Correct", noTransactions: "No transactions for this period.", historyImmutable: "Every entry keeps its author and creation time.", administration: "Administration", settingsDescription: "Manage who can record and review the ledger.", inactive: "Inactive", ledgerCorrection: "Ledger correction", reverseEntry: "Add a reversing entry?", reverseHint: "This adds an opposite entry for", reverseKeepsRecord: ". The original record stays in the ledger.", correctionReason: "Correction reason", correctionPlaceholder: "Explain why this entry is being corrected", cancel: "Cancel", confirmCorrection: "Add reversal", close: "Close",
  },
} as const;

export function formatWon(value: number, language: Language): string {
  const formatted = new Intl.NumberFormat(language, { maximumFractionDigits: 0 }).format(value);
  return `${formatted} ₩`;
}

type LocalizedFund = Pick<import("./types").Fund, "nameUz" | "nameRu" | "nameEn">;
type LocalizedCampaign = Pick<import("./types").Campaign, "titleUz" | "titleRu" | "titleEn">;

export function localizeFund(fund: LocalizedFund, language: Language): string {
  return fund[language === "ru" ? "nameRu" : language === "en" ? "nameEn" : "nameUz"] || fund.nameUz;
}

export function localizeTitle(campaign: LocalizedCampaign, language: Language): string {
  return campaign[language === "ru" ? "titleRu" : language === "en" ? "titleEn" : "titleUz"] || campaign.titleUz;
}

export const campaignMessages = {
  uz: { createCampaign: "Loyiha yaratish", newCampaign: "Yangi loyiha", campaignFormHint: "Loyiha nomini bitta maydonga kiriting.", campaignTitle: "Loyiha nomi", goalAmount: "Maqsad miqdori, ₩", startDate: "Boshlanish sanasi", saveCampaign: "Loyihani saqlash", markCompleted: "Yakunlandi", closeCampaign: "Yopish" },
  ru: { createCampaign: "Создать сбор", newCampaign: "Новый сбор", campaignFormHint: "Введите название сбора в одно поле.", campaignTitle: "Название сбора", goalAmount: "Целевая сумма, ₩", startDate: "Дата начала", saveCampaign: "Сохранить сбор", markCompleted: "Завершён", closeCampaign: "Закрыть сбор" },
  en: { createCampaign: "Create campaign", newCampaign: "New campaign", campaignFormHint: "Enter one campaign title in the title field.", campaignTitle: "Campaign title", goalAmount: "Goal amount, ₩", startDate: "Start date", saveCampaign: "Save campaign", markCompleted: "Mark complete", closeCampaign: "Close campaign" },
} as const;

export const adminMessages = {
  uz: { adminAccounts: "Administratorlar", adminAccountsDescription: "Telegram ID orqali kirish huquqini boshqaring.", active: "Faol", deactivateAdmin: "Faolsizlantirish", noAdmins: "Administratorlar ro'yxati bo'sh.", adminName: "Ism", telegramId: "Telegram ID", role: "Huquq darajasi", addAdmin: "Admin qo'shish" },
  ru: { adminAccounts: "Администраторы", adminAccountsDescription: "Управляйте доступом по Telegram ID.", active: "Активен", deactivateAdmin: "Отключить", noAdmins: "Список администраторов пуст.", adminName: "Имя", telegramId: "Telegram ID", role: "Уровень доступа", addAdmin: "Добавить админа" },
  en: { adminAccounts: "Admin accounts", adminAccountsDescription: "Control admin access using Telegram IDs.", active: "Active", deactivateAdmin: "Deactivate", noAdmins: "No admin accounts are listed.", adminName: "Name", telegramId: "Telegram ID", role: "Access role", addAdmin: "Add admin" },
} as const;

export const reportMessages = {
  uz: { spendingItems: "Xarajatlar ro'yxati", noSpending: "Bu oyda xarajat qayd etilmagan.", allFunds: "Barcha jamg'armalar" },
  ru: { spendingItems: "На что потрачено", noSpending: "В этом месяце расходов нет.", allFunds: "Все фонды" },
  en: { spendingItems: "Spending items", noSpending: "No spending recorded this month.", allFunds: "All funds" },
} as const;

export const sourceMessages = {
  uz: { totalFundsAmount: "Jami mablag' miqdori", sources: "Manbalar", cashSource: "Naqd pul", bankSource: "Bank hisobi orqali", cashOnHand: "Naqd puldagi mablag'", bankAccountBalance: "Bank hisobidagi mablag'" },
  ru: { totalFundsAmount: "Общая сумма средств", sources: "Источники", cashSource: "Наличные", bankSource: "Через банковский счёт", cashOnHand: "Наличные средства", bankAccountBalance: "Средства на банковском счёте" },
  en: { totalFundsAmount: "Total funds", sources: "Sources", cashSource: "Cash", bankSource: "Through bank account", cashOnHand: "Cash on hand", bankAccountBalance: "Bank account balance" },
} as const;
export const weeklyMessages = {
  uz: {
    weekly: "Haftalik hisobot", weeklyNew: "Yangi haftalik hisobot",
    thisWeeksReport: "Shu haftaning hisoboti", latestWeeklyReport: "So'nggi haftalik hisobot", viewDocument: "Hujjatni ko'rish",
    weeklyTab: "Haftalik", monthlyTab: "Oylik", weeklyReports: "Haftalik hisobotlar", weeklyReportsDescription: "Har hafta e'lon qilinadigan hisobot va uning hujjatlari.",
    noWeeklyReports: "Hali haftalik hisobot e'lon qilinmagan", noWeeklyReportsHint: "Xazinachi hisobotni e'lon qilganda u shu yerda paydo bo'ladi.",
    openingBalance: "Hafta boshidagi qoldiq", closingBalance: "Hafta oxiridagi qoldiq", weekIncome: "Tushum", weekSpending: "Xarajat", pagesCount: "{count} sahifa",
    correctionOf: "№{id} hisobotning tuzatilgan varianti", correctedBy: "Bu hisobot tuzatilgan. Yangi variant: №{id}", openReport: "Ochish",
    publishCorrection: "Tuzatish e'lon qilish", allWeeklyReports: "Barcha hisobotlar", tapToZoom: "Kattalashtirish uchun bosing", closeViewer: "Yopish", pageOf: "{n}-sahifa / {total}", previousPage: "Oldingi sahifa", nextPage: "Keyingi sahifa",
    stepDetails: "Ma'lumotlar", stepRedact: "Maxfiy joylarni yopish", stepPreview: "Tekshirish va e'lon qilish",
    weekStart: "Hafta boshlanishi", weekEnd: "Hafta tugashi", totalIncomeWeek: "Haftalik tushum, ₩", totalExpenseWeek: "Haftalik xarajat, ₩", openingBalanceWon: "Boshlang'ich qoldiq, ₩", closingBalanceWon: "Yakuniy qoldiq, ₩",
    weeklyNote: "Qisqa izoh (ixtiyoriy)", weeklyNotePlaceholder: "Masalan, dekabr ijarasi to'landi", correctionNoteLabel: "Nima xato bo'lgan (majburiy)",
    balanceMismatch: "Boshlang'ich qoldiq + tushum − xarajat = {expected}, lekin yakuniy qoldiq {closing}. Raqamlarni tekshiring.",
    document: "Hujjat", chooseFile: "PDF yoki rasm tanlash", changeFile: "Boshqa fayl tanlash", fileStaysOnPhone: "Asl fayl telefoningizda qoladi. Faqat qora bilan yopilgan sahifa rasmlari yuklanadi.",
    readingFile: "Fayl o'qilmoqda…", tooManyPages: "Bitta hisobotda ko'pi bilan 10 sahifa bo'lishi mumkin.", fileUnsupported: "Faylni ochib bo'lmadi. PDF, JPG, PNG yoki WebP ishlating.", pagesLoaded: "{count} sahifa tayyor",
    redactHint: "Ism, hisob raqami, tug'ilgan sana kabi maxfiy ma'lumotlar ustidan barmoq bilan torting — qora to'rtburchak paydo bo'ladi.",
    drawMode: "Chizish", moveMode: "Surish", undo: "Bekor qilish", deleteBox: "Qutini o'chirish", hiddenArea: "Yopilgan joy", zoomIn: "Kattalashtirish", zoomOut: "Kichraytirish", boxesOnPage: "Bu sahifada {count} ta yopiq joy",
    next: "Keyingi", back: "Orqaga", preparingPages: "Sahifalar tayyorlanmoqda…",
    previewHint: "Aynan shu rasmlar e'lon qilinadi. Har bir sahifani diqqat bilan tekshiring.", confirmRedacted: "Hech qanday ism yoki hisob raqami ko'rinmayotganini tekshirdim.",
    publishReport: "Hisobotni e'lon qilish", creatingDraft: "Qoralama yaratilmoqda…", uploadingPages: "Sahifalar yuklanmoqda…", publishing: "E'lon qilinmoqda…",
    channelPosted: "Hisobot e'lon qilindi va kanalga yuborildi.", channelNotConfigured: "Hisobot e'lon qilindi. Kanalga yuborish hali sozlanmagan.", channelFailed: "Hisobot e'lon qilindi, lekin kanalga yuborilmadi: {error}", retryChannel: "Kanalga qayta yuborish",
    correctingReport: "№{id} hisobot tuzatilmoqda. E'lon qilingan hisobot o'zgarmaydi, yangisi unga bog'lanadi.", newWeeklyReport: "Haftalik hisobot",
  },
  ru: {
    weekly: "Недельный отчёт", weeklyNew: "Новый недельный отчёт",
    thisWeeksReport: "Отчёт за эту неделю", latestWeeklyReport: "Последний недельный отчёт", viewDocument: "Смотреть документ",
    weeklyTab: "Недельные", monthlyTab: "Месячные", weeklyReports: "Недельные отчёты", weeklyReportsDescription: "Еженедельные отчёты и их документы.",
    noWeeklyReports: "Недельных отчётов пока нет", noWeeklyReportsHint: "Когда казначей опубликует отчёт, он появится здесь.",
    openingBalance: "Остаток на начало недели", closingBalance: "Остаток на конец недели", weekIncome: "Поступления", weekSpending: "Расходы", pagesCount: "Страниц: {count}",
    correctionOf: "Исправленная версия отчёта №{id}", correctedBy: "Этот отчёт исправлен. Новая версия: №{id}", openReport: "Открыть",
    publishCorrection: "Опубликовать исправление", allWeeklyReports: "Все отчёты", tapToZoom: "Нажмите, чтобы увеличить", closeViewer: "Закрыть", pageOf: "Стр. {n} из {total}", previousPage: "Предыдущая страница", nextPage: "Следующая страница",
    stepDetails: "Данные", stepRedact: "Скрыть личные данные", stepPreview: "Проверка и публикация",
    weekStart: "Начало недели", weekEnd: "Конец недели", totalIncomeWeek: "Поступления за неделю, ₩", totalExpenseWeek: "Расходы за неделю, ₩", openingBalanceWon: "Остаток на начало, ₩", closingBalanceWon: "Остаток на конец, ₩",
    weeklyNote: "Короткое примечание (необязательно)", weeklyNotePlaceholder: "Например, оплачена аренда за декабрь", correctionNoteLabel: "Что было неверно (обязательно)",
    balanceMismatch: "Начальный остаток + поступления − расходы = {expected}, а конечный остаток {closing}. Проверьте цифры.",
    document: "Документ", chooseFile: "Выбрать PDF или фото", changeFile: "Выбрать другой файл", fileStaysOnPhone: "Исходный файл остаётся на телефоне. Загружаются только страницы с чёрными плашками.",
    readingFile: "Чтение файла…", tooManyPages: "В одном отчёте не больше 10 страниц.", fileUnsupported: "Не удалось открыть файл. Используйте PDF, JPG, PNG или WebP.", pagesLoaded: "Готово страниц: {count}",
    redactHint: "Проведите пальцем по именам, номерам счетов, датам рождения — их закроет чёрный прямоугольник.",
    drawMode: "Рисовать", moveMode: "Двигать", undo: "Отменить", deleteBox: "Удалить плашку", hiddenArea: "Скрытая область", zoomIn: "Увеличить", zoomOut: "Уменьшить", boxesOnPage: "Скрытых мест на странице: {count}",
    next: "Далее", back: "Назад", preparingPages: "Подготовка страниц…",
    previewHint: "Будут опубликованы именно эти изображения. Внимательно проверьте каждую страницу.", confirmRedacted: "Я проверил(а): имён и номеров счетов не видно.",
    publishReport: "Опубликовать отчёт", creatingDraft: "Создание черновика…", uploadingPages: "Загрузка страниц…", publishing: "Публикация…",
    channelPosted: "Отчёт опубликован и отправлен в канал.", channelNotConfigured: "Отчёт опубликован. Отправка в канал ещё не настроена.", channelFailed: "Отчёт опубликован, но не отправлен в канал: {error}", retryChannel: "Отправить в канал ещё раз",
    correctingReport: "Исправление отчёта №{id}. Опубликованный отчёт не меняется, новый будет связан с ним.", newWeeklyReport: "Недельный отчёт",
  },
  en: {
    weekly: "Weekly report", weeklyNew: "New weekly report",
    thisWeeksReport: "This week's report", latestWeeklyReport: "Latest weekly report", viewDocument: "View document",
    weeklyTab: "Weekly", monthlyTab: "Monthly", weeklyReports: "Weekly reports", weeklyReportsDescription: "Each week's published report and its documents.",
    noWeeklyReports: "No weekly reports yet", noWeeklyReportsHint: "When the treasurer publishes a report, it will appear here.",
    openingBalance: "Opening balance", closingBalance: "Closing balance", weekIncome: "Income", weekSpending: "Spending", pagesCount: "{count} pages",
    correctionOf: "Corrected version of report #{id}", correctedBy: "This report was corrected. New version: #{id}", openReport: "Open",
    publishCorrection: "Publish a correction", allWeeklyReports: "All reports", tapToZoom: "Tap to zoom", closeViewer: "Close", pageOf: "Page {n} of {total}", previousPage: "Previous page", nextPage: "Next page",
    stepDetails: "Details", stepRedact: "Hide private details", stepPreview: "Check and publish",
    weekStart: "Week start", weekEnd: "Week end", totalIncomeWeek: "Income this week, ₩", totalExpenseWeek: "Spending this week, ₩", openingBalanceWon: "Opening balance, ₩", closingBalanceWon: "Closing balance, ₩",
    weeklyNote: "Short note (optional)", weeklyNotePlaceholder: "For example, rent for December paid", correctionNoteLabel: "What was wrong (required)",
    balanceMismatch: "Opening balance + income − spending = {expected}, but the closing balance is {closing}. Check the numbers.",
    document: "Document", chooseFile: "Choose PDF or photos", changeFile: "Choose a different file", fileStaysOnPhone: "The original file stays on your phone. Only the blacked-out page images are uploaded.",
    readingFile: "Reading file…", tooManyPages: "A report can have at most 10 pages.", fileUnsupported: "This file could not be opened. Use a PDF, JPG, PNG or WebP.", pagesLoaded: "{count} pages ready",
    redactHint: "Drag your finger over names, account numbers and birth dates to cover them with a black box.",
    drawMode: "Draw", moveMode: "Move", undo: "Undo", deleteBox: "Delete box", hiddenArea: "Hidden area", zoomIn: "Zoom in", zoomOut: "Zoom out", boxesOnPage: "{count} hidden areas on this page",
    next: "Next", back: "Back", preparingPages: "Preparing pages…",
    previewHint: "These exact images will be published. Check every page carefully.", confirmRedacted: "I checked that no names or account numbers are visible.",
    publishReport: "Publish report", creatingDraft: "Creating draft…", uploadingPages: "Uploading pages…", publishing: "Publishing…",
    channelPosted: "Report published and posted to the channel.", channelNotConfigured: "Report published. Channel posting is not set up yet.", channelFailed: "Report published, but the channel post failed: {error}", retryChannel: "Post to channel again",
    correctingReport: "Correcting report #{id}. The published report stays as it is; the new one links to it.", newWeeklyReport: "Weekly report",
  },
} as const;

export function formatWeek(startDate: string, endDate: string, language: Language): string {
  const locale = language === "uz" ? "uz-UZ" : language === "ru" ? "ru-RU" : "en-US";
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  const format = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  return typeof format.formatRange === "function" ? format.formatRange(start, end) : `${format.format(start)} – ${format.format(end)}`;
}

export const correctionMessages = {
  uz: {
    correctTitle: "Yozuvni tuzatish", correctWhatHappens: "Bu yozuv kirim va chiqim jamlariga endi qo'shilmaydi. Asl yozuv va tushuntirishingiz tarixda saqlanadi — hech narsa o'chirilmaydi.",
    correctReasonLabel: "Tushuntirish (majburiy)", correctReasonHint: "Jamoat ishonchi uchun nima xato bo'lganini aniq yozing (kamida 10 ta belgi).", correctReasonPlaceholder: "Masalan: 50 000 o'rniga 500 000 deb yozib yuborilgan",
    confirmCorrect: "Tuzatishni tasdiqlash", correctedDoneTitle: "Yozuv tuzatildi", enterCorrectQuestion: "To'g'ri yozuvni hozir kiritasizmi? Eski ma'lumotlar oldindan to'ldiriladi, faqat xatoni to'g'rilaysiz.",
    enterCorrect: "To'g'ri yozuvni kiritish", later: "Keyinroq", replacingEntry: "№{id} tuzatilgan yozuv o'rniga yangi yozuv. Ma'lumotlarni tekshirib, xatoni to'g'rilang.", replacesNote: "№{id} tuzatilgan yozuv o'rniga",
    correctionHistory: "Tuzatish tarixi", originalEntry: "Asl yozuv", correctionStep: "Tuzatish", recordedBy: "Kiritgan", correctedByAdmin: "Tuzatgan", explanation: "Tushuntirish", entryNote: "Izoh", notCounted: "Bu yozuv kirim va chiqim jamlariga qo'shilmaydi. Ikkala yozuv ham o'zgartirilmagan holda saqlanadi.", entryNumber: "Yozuv №{id}",
  },
  ru: {
    correctTitle: "Исправить запись", correctWhatHappens: "Эта запись больше не будет учитываться в итогах поступлений и расходов. Исходная запись и ваше объяснение останутся в истории — ничего не удаляется.",
    correctReasonLabel: "Объяснение (обязательно)", correctReasonHint: "Ради доверия общины точно напишите, в чём была ошибка (не менее 10 символов).", correctReasonPlaceholder: "Например: вместо 50 000 записали 500 000",
    confirmCorrect: "Подтвердить исправление", correctedDoneTitle: "Запись исправлена", enterCorrectQuestion: "Ввести правильную запись сейчас? Старые данные будут подставлены — исправьте только ошибку.",
    enterCorrect: "Ввести правильную запись", later: "Позже", replacingEntry: "Новая запись вместо исправленной №{id}. Проверьте данные и исправьте ошибку.", replacesNote: "Вместо исправленной записи №{id}",
    correctionHistory: "История исправления", originalEntry: "Исходная запись", correctionStep: "Исправление", recordedBy: "Внёс", correctedByAdmin: "Исправил", explanation: "Объяснение", entryNote: "Примечание", notCounted: "Эта запись не учитывается в итогах. Обе записи хранятся без изменений.", entryNumber: "Запись №{id}",
  },
  en: {
    correctTitle: "Correct this entry", correctWhatHappens: "This entry will no longer count in the income and expense totals. The original entry and your explanation stay in the history — nothing is deleted.",
    correctReasonLabel: "Explanation (required)", correctReasonHint: "For the community's trust, say exactly what was wrong (at least 10 characters).", correctReasonPlaceholder: "For example: entered 500,000 instead of 50,000",
    confirmCorrect: "Confirm correction", correctedDoneTitle: "Entry corrected", enterCorrectQuestion: "Enter the correct entry now? The old details are filled in for you, so you only fix the mistake.",
    enterCorrect: "Enter the correct entry", later: "Later", replacingEntry: "New entry replacing corrected entry #{id}. Check the details and fix the mistake.", replacesNote: "Replaces corrected entry #{id}",
    correctionHistory: "Correction history", originalEntry: "Original entry", correctionStep: "Correction", recordedBy: "Recorded by", correctedByAdmin: "Corrected by", explanation: "Explanation", entryNote: "Note", notCounted: "This entry is not counted in the totals. Both records are kept unchanged.", entryNumber: "Entry #{id}",
  },
} as const;

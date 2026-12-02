interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: { start_param?: string };
  ready(): void;
  expand(): void;
  colorScheme?: "light" | "dark";
}

interface Window {
  Telegram?: { WebApp?: TelegramWebApp };
}
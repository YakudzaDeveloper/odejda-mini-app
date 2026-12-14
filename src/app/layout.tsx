import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { AppRoot } from "@/components/telegram/AppRoot";
import "./globals.css";

export const metadata: Metadata = {
  title: "Odejda — kiyimlar doʻkoni",
  description: "Zamonaviy kiyimlar doʻkoni — Telegram ichida qulay xarid",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

function Splash() {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ background: "var(--tg-theme-bg-color, #ffffff)" }}
    >
      <div
        className="size-7 animate-spin rounded-full border-[2.5px] border-current border-t-transparent opacity-30"
        style={{ color: "var(--tg-theme-text-color, #000)" }}
      />
    </div>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <head>
        <script id="tg-sdk" src="/telegram-web-app.js" async />
      </head>
      <body>
        <Suspense fallback={<Splash />}>
          <AppRoot>{children}</AppRoot>
        </Suspense>
      </body>
    </html>
  );
}

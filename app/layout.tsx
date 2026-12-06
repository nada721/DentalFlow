import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"], weight: ["400", "500", "700"], variable: "--font-plex",
});

export const metadata: Metadata = { title: "DentalFlow", description: "متابعة استفسارات مرضى العيادة" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${plex.variable} font-sans bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100`}>
        <div className="mx-auto min-h-screen max-w-2xl px-4 py-6">{children}</div>
      </body>
    </html>
  );
}

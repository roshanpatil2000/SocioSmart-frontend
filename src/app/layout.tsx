import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@flaticon/flaticon-uicons/css/regular/rounded.css";
import { ThemeSync } from "@/components/common/ThemeSync";
import { QueryProvider } from "@/components/common/QueryProvider";
import { ActiveSocietyProvider } from "@/components/common/ActiveSocietyProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SocioSmart – Smart Society & Building Management Platform",
  description: "Multi-tenant housing society management platform.",
};

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('sm_theme');var t=(s==='dark'||s==='light')?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeSync />
        <QueryProvider>
          <ActiveSocietyProvider>{children}</ActiveSocietyProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

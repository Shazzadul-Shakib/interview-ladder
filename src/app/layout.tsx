import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import { ThemeProvider } from "next-themes";

import { Backdrop } from "@/components/backdrop";
import { BottomNav, TopBar } from "@/components/nav";
import { getMe } from "@/lib/api";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import type { Me } from "@/lib/types";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_TAGLINE,
  applicationName: SITE_NAME,
  verification: { google: "WFz1ZVJZCdOCcnnFPAfqUau5Vrd7CCfMHOTB9X1M4f8" }, // Search Console ownership
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // The shell must still render when the database is unreachable.
  const me: Me = await getMe().catch(() => ({ user: null }));
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        <ThemeProvider attribute="class" nonce={nonce}>
          <a href="#main" className="btn sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">
            Skip to content
          </a>
          <Backdrop />
          <TopBar me={me} />
          <main id="main" className={`mx-auto w-full max-w-5xl px-4 pt-8 ${me.user ? "pb-28 md:pb-16" : "pb-16"}`}>
            {children}
          </main>
          <BottomNav signedIn={me.user !== null} />
        </ThemeProvider>
      </body>
    </html>
  );
}

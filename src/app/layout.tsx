import type { Metadata } from "next";
import { Atkinson_Hyperlegible, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";

import { BottomNav, TopBar } from "@/components/nav";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible({ variable: "--font-atkinson", weight: ["400", "700"], subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_TAGLINE,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${atkinson.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        <ThemeProvider attribute="class">
          <TopBar />
          <main className="mx-auto w-full max-w-5xl px-4 pt-8 pb-28 sm:pb-12">{children}</main>
          <BottomNav />
        </ThemeProvider>
      </body>
    </html>
  );
}

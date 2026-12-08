import { Intro } from "@/components/frame/Intro";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Ducky Data", template: "%s · Ducky Data" },
  description: "Cricket, told through win chance. Stories, forecasts, records and daily puzzles.",
  openGraph: { siteName: "Ducky Data", type: "article" },
  icons: { icon: "/icon.svg", apple: "/icon-180.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1016", // the dark page: dark is the default look
};

// Runs before the page paints, so a reader who chose dark never sees a flash of light.
const APPLY_THEME = `try { const t = localStorage.getItem("innings.theme");
  if (t) document.documentElement.dataset.theme = JSON.parse(t); } catch {}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/fonts/BarlowCondensed-Bold.ttf"
          as="font"
          type="font/ttf"
          crossOrigin=""
        />
        <link rel="preload" href="/fonts/geist.woff" as="font" type="font/woff" crossOrigin="" />
        <script dangerouslySetInnerHTML={{ __html: APPLY_THEME }} />
      </head>
      <body>
        <Intro />
        {children}
      </body>
    </html>
  );
}

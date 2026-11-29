import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Big Top",
  description: "Paradise Circus party game",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14100c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;800&family=DM+Mono:wght@500&family=Newsreader:ital,opsz,wght@0,6..72,500;1,6..72,500&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

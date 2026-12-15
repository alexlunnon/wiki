import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "react-tweet/theme.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Wiki", template: "%s · Wiki" },
  description: "A beautiful place to write things down.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./latin-typography.css";
import "./globals.css";
import "./study-tools.css";
import "./reader-refinement.css";
import "./reader-typography.css";
import "./daily-reading.css";
import "./reader-details.css";

export const metadata: Metadata = {
  title: "知序 · 金融研习",
  description: "每天读懂一篇金融分析。双语带读、原文标注、练习与复盘。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
import "./rating.css";
import "./reader-questions.css";

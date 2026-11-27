import type { Metadata, Viewport } from "next";
import Header from "@/components/Header";
import ResetDataButton from "@/components/ResetDataButton";
import "./globals.css";

export const metadata: Metadata = {
  title: "顧客・案件管理｜株式会社KAERO",
  description: "株式会社KAERO 社内用 顧客・案件管理システム",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Header />
        <div className="training-banner">研修用：ダミーデータで動いています（入力内容はこのブラウザにだけ保存されます）</div>
        <main className="container">{children}</main>
        <footer className="footer container">
          <ResetDataButton />
          <p className="muted">株式会社KAERO 社内用</p>
        </footer>
      </body>
    </html>
  );
}

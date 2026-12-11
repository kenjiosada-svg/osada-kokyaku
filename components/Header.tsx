"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU: { href: string; label: string; match?: string }[] = [
  { href: "/customers", label: "顧客一覧" },
  { href: "/deals", label: "案件ボード" },
  { href: "/properties", label: "案件（物件別）" },
  { href: "/property-sheet", label: "物件表" },
  { href: "/sales", label: "売上" },
  // 日報一覧（順番13）ができるまでは「日報を書く」を開く
  { href: "/reports/new", label: "日報", match: "/reports" },
  { href: "/settings/staff", label: "設定" },
];

export default function Header() {
  const pathname = usePathname();
  return (
    <header className="header">
      <div className="header-inner container">
        <Link href="/customers" className="logo">
          KAERO 顧客・案件管理
        </Link>
        <nav className="nav">
          {MENU.map((m) => {
            const base = m.match ?? m.href;
            const active = pathname === base || pathname.startsWith(`${base}/`);
            return (
              <Link key={m.href} href={m.href} className={active ? "nav-link active" : "nav-link"}>
                {m.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

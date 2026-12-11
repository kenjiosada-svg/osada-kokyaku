"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getDataStore } from "@/lib/data-store";
import { formatDate } from "@/lib/format";
import { customerName, normalizeForSearch, staffName } from "@/lib/helpers";
import { INQUIRY_TYPES, MEDIA, RANKS } from "@/lib/master";
import { useLoad } from "@/lib/use-load";

export default function CustomersPage() {
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [customers, staff, logs] = await Promise.all([
      store.listCustomers(),
      store.listStaff(),
      store.listContactLogs(),
    ]);
    return { customers, staff, logs };
  }, []);

  const [keyword, setKeyword] = useState("");
  const [inquiryType, setInquiryType] = useState("");
  const [media, setMedia] = useState("");
  const [staffId, setStaffId] = useState("");
  const [rank, setRank] = useState("");

  const rows = useMemo(() => {
    if (!data) return [];
    const lastContact = new Map<string, string>();
    for (const l of data.logs) {
      const cur = lastContact.get(l.customerId);
      if (!cur || l.date > cur) lastContact.set(l.customerId, l.date);
    }
    const kw = normalizeForSearch(keyword);
    return data.customers
      .filter((c) => {
        if (kw) {
          const target = normalizeForSearch(
            [c.name, c.companyName, c.contactPerson, c.phone].join(" "),
          );
          if (!target.includes(kw)) return false;
        }
        if (inquiryType && c.inquiryType !== inquiryType) return false;
        if (media && c.sellerMedia !== media && c.buyerMedia !== media) return false;
        if (staffId && c.staffId !== staffId) return false;
        if (rank === "なし" ? c.rank !== null : rank && c.rank !== rank) return false;
        return true;
      })
      .map((c) => ({ customer: c, lastContact: lastContact.get(c.id) ?? null }))
      .sort((a, b) => (b.lastContact ?? b.customer.updatedAt).localeCompare(a.lastContact ?? a.customer.updatedAt));
  }, [data, keyword, inquiryType, media, staffId, rank]);

  const filtered = keyword || inquiryType || media || staffId || rank;

  function clearFilters() {
    setKeyword("");
    setInquiryType("");
    setMedia("");
    setStaffId("");
    setRank("");
  }

  return (
    <section>
      <div className="page-head">
        <h1>顧客一覧</h1>
        <Link href="/customers/new" className="button">
          ＋ 新規登録
        </Link>
      </div>

      <div className="card filters">
        <label className="field field-wide">
          <span>名前・電話番号で検索</span>
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="例：山田、090-0000"
          />
        </label>
        <label className="field">
          <span>問合せ種別</span>
          <select value={inquiryType} onChange={(e) => setInquiryType(e.target.value)}>
            <option value="">すべて</option>
            {INQUIRY_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>問合せ媒体</span>
          <select value={media} onChange={(e) => setMedia(e.target.value)}>
            <option value="">すべて</option>
            {MEDIA.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>担当者</span>
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">すべて</option>
            {data?.staff.filter((s) => !s.deleted).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.active ? "" : "（使用停止）"}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>ランク</span>
          <select value={rank} onChange={(e) => setRank(e.target.value)}>
            <option value="">すべて</option>
            {RANKS.map((r) => (
              <option key={r}>{r}</option>
            ))}
            <option value="なし">未設定</option>
          </select>
        </label>
        {filtered && (
          <button type="button" className="button secondary small" onClick={clearFilters}>
            条件をクリア
          </button>
        )}
      </div>

      {!data ? (
        <p className="muted">読み込み中…</p>
      ) : (
        <>
          <p className="muted">
            {rows.length}件{filtered ? `（全${data.customers.length}件中）` : ""}
          </p>
          {rows.length === 0 ? (
            <div className="card">条件に合う顧客はいません。</div>
          ) : (
            <table className="list-table">
              <thead>
                <tr>
                  <th>氏名・会社名</th>
                  <th>電話番号</th>
                  <th>問合せ種別</th>
                  <th>媒体</th>
                  <th>担当者</th>
                  <th>ランク</th>
                  <th>最終対応日</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ customer: c, lastContact }) => (
                  <tr key={c.id}>
                    <td data-label="氏名・会社名" className="cell-title">
                      <Link href={`/customers/${c.id}`}>{customerName(c)}</Link>
                      {c.kind === "法人" && c.contactPerson && (
                        <span className="muted small"> 担当：{c.contactPerson}</span>
                      )}
                    </td>
                    <td data-label="電話番号">
                      {c.phone ? <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a> : "―"}
                    </td>
                    <td data-label="問合せ種別">{c.inquiryType}</td>
                    <td data-label="媒体">
                      {[c.sellerMedia && `売：${c.sellerMedia}`, c.buyerMedia && `買：${c.buyerMedia}`]
                        .filter(Boolean)
                        .join(" ／ ") || "―"}
                    </td>
                    <td data-label="担当者">{staffName(data.staff, c.staffId)}</td>
                    <td data-label="ランク">
                      {c.rank ? <span className={`rank rank-${c.rank}`}>{c.rank}</span> : "―"}
                    </td>
                    <td data-label="最終対応日">{formatDate(lastContact)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}

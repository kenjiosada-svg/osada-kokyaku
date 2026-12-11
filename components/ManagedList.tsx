"use client";

import Link from "next/link";
import { useState } from "react";
import { getDataStore } from "@/lib/data-store";
import { formatMonth, formatYen } from "@/lib/format";
import { customerName, staffName } from "@/lib/helpers";
import { useLoad } from "@/lib/use-load";

/** 管理物件の一覧（案件ボードの「管理」タブの中） */
export default function ManagedList() {
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [properties, customers, staff] = await Promise.all([
      store.listManagedProperties(),
      store.listCustomers(),
      store.listStaff(),
    ]);
    return { properties, customers, staff };
  }, []);
  const [showEnded, setShowEnded] = useState(false);
  const [staffId, setStaffId] = useState("");

  if (!data) return <p className="muted">読み込み中…</p>;
  const rows = data.properties
    .filter((p) => (showEnded || p.status === "管理中") && (!staffId || p.staffId === staffId))
    .sort((a, b) => a.startMonth.localeCompare(b.startMonth) || a.name.localeCompare(b.name, "ja"));
  const active = data.properties.filter((p) => p.status === "管理中");
  const units = active.reduce((a, p) => a + (p.unitCount ?? p.rooms.length), 0);

  return (
    <>
      <div className="board-toolbar">
        <label className="field">
          <span>担当者</span>
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">すべて</option>
            {data.staff.filter((s) => !s.deleted).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={showEnded} onChange={(e) => setShowEnded(e.target.checked)} />
          管理終了も表示
        </label>
        <Link href="/managed/new" className="button">
          ＋ 管理物件を登録
        </Link>
      </div>
      <p className="small muted">
        管理中 {active.length}物件・{units}戸。管理の案件が「契約」まで進んだら、カードの「管理物件として登録」からも登録できます。
      </p>

      {rows.length === 0 ? (
        <p className="muted">管理物件はまだありません。</p>
      ) : (
        <table className="list-table">
          <thead>
            <tr>
              <th>物件名</th>
              <th>オーナー</th>
              <th>担当</th>
              <th className="num">戸数</th>
              <th className="num">賃料＋共益費（月額）</th>
              <th className="num">管理手数料</th>
              <th>管理開始月</th>
              <th>状態</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const owner = data.customers.find((c) => c.id === p.ownerId);
              const total = p.rooms.reduce((a, r) => a + (r.rent ?? 0) + (r.commonFee ?? 0), 0);
              return (
                <tr key={p.id} className={p.status === "管理終了" ? "listing-closed" : ""}>
                  <td data-label="物件名" className="cell-title">
                    <Link href={`/managed/${p.id}/edit`}>{p.name}</Link>
                    {p.address && <div className="small muted">{p.address}</div>}
                  </td>
                  <td data-label="オーナー">
                    {owner ? <Link href={`/customers/${owner.id}`}>{customerName(owner)}</Link> : "―"}
                  </td>
                  <td data-label="担当">{staffName(data.staff, p.staffId)}</td>
                  <td data-label="戸数" className="num">
                    {p.unitCount ?? p.rooms.length}戸
                  </td>
                  <td data-label="賃料＋共益費" className="num">
                    {formatYen(total)}
                  </td>
                  <td data-label="管理手数料" className="num">
                    {p.managementFeeRate != null ? `${p.managementFeeRate}％（月 ${formatYen(Math.floor((total * p.managementFeeRate) / 100 + 1e-6))}）` : "―"}
                  </td>
                  <td data-label="管理開始月">{formatMonth(p.startMonth)}</td>
                  <td data-label="状態">
                    {p.status === "管理中" ? (
                      <span className="badge on-sale">管理中</span>
                    ) : (
                      <span className="badge muted-badge">管理終了（{formatMonth(p.endMonth)}）</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}

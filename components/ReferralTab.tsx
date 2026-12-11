"use client";

import { useState } from "react";
import { getDataStore } from "@/lib/data-store";
import { periodLabel, periodMonths, periodOf } from "@/lib/fiscal";
import { formatYen, today } from "@/lib/format";
import { parseYen } from "@/lib/helpers";
import { REFERRAL_ITEMS, type ReferralItemKey, referralTotal } from "@/lib/managed";
import type { ReferralMonthly } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

/** 「紹介料（月別）」タブ：担当者を選んで、月 × 3項目を入力する */
export default function ReferralTab() {
  const [period, setPeriod] = useState(periodOf(today()));
  const [staffId, setStaffId] = useState("");
  const { data, reload } = useLoad(async () => {
    const store = getDataStore();
    const [staff, referrals] = await Promise.all([store.listStaff(), store.listReferralMonthly()]);
    return { staff, referrals };
  }, []);

  if (!data) return <p className="muted">読み込み中…</p>;
  const staffList = data.staff.filter((s) => s.active || data.referrals.some((r) => r.staffId === s.id));
  const current = staffId || staffList[0]?.id || "";
  const periods = Array.from(
    new Set([periodOf(today()), ...data.referrals.map((r) => periodOf(`${r.month}-01`))]),
  ).sort((a, b) => b - a);
  const months = periodMonths(period);

  return (
    <>
      <div className="month-tabs-bar">
        <label className="field field-period">
          <span>期</span>
          <select value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
            {periods.map((p) => (
              <option key={p} value={p}>
                {periodLabel(p)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="month-tabs" role="tablist" aria-label="担当者">
        {staffList.map((s) => {
          const sum = data.referrals
            .filter((r) => r.staffId === s.id && months.includes(r.month))
            .reduce((a, r) => a + referralTotal(r), 0);
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={current === s.id}
              className={current === s.id ? "month-tab active" : "month-tab"}
              onClick={() => setStaffId(s.id)}
            >
              {s.name}
              <span className="small staff-tab-sum">{formatYen(sum)}</span>
            </button>
          );
        })}
      </div>
      {current ? (
        <ReferralEditor
          key={`${current}-${period}`}
          staffName={staffList.find((s) => s.id === current)?.name ?? ""}
          staffId={current}
          months={months}
          saved={data.referrals.filter((r) => r.staffId === current && months.includes(r.month))}
          onSaved={reload}
        />
      ) : (
        <p className="muted">担当者がいません。設定から担当者を登録してください。</p>
      )}
    </>
  );
}

type Texts = Record<string, Record<ReferralItemKey, string>>;

function ReferralEditor({
  staffName,
  staffId,
  months,
  saved,
  onSaved,
}: {
  staffName: string;
  staffId: string;
  months: string[];
  saved: ReferralMonthly[];
  onSaved: () => void;
}) {
  const thisMonth = today().slice(0, 7);
  const toText = (v: number | null | undefined) => (v == null ? "" : v.toLocaleString("ja-JP"));
  const [texts, setTexts] = useState<Texts>(() =>
    Object.fromEntries(
      months.map((m) => {
        const r = saved.find((x) => x.month === m);
        return [m, Object.fromEntries(REFERRAL_ITEMS.map((it) => [it.key, toText(r?.[it.key])])) as Record<ReferralItemKey, string>];
      }),
    ),
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const value = (m: string, key: ReferralItemKey) => parseYen(texts[m][key]);
  const num = (v: number | null) => (typeof v === "number" && !Number.isNaN(v) ? v : 0);
  const rowTotal = (m: string) => REFERRAL_ITEMS.reduce((a, it) => a + num(value(m, it.key)), 0);
  const colTotal = (key: ReferralItemKey) => months.reduce((a, m) => a + num(value(m, key)), 0);
  const grand = months.reduce((a, m) => a + rowTotal(m), 0);

  function set(m: string, key: ReferralItemKey, v: string) {
    setMessage("");
    setTexts((prev) => ({ ...prev, [m]: { ...prev[m], [key]: v } }));
  }
  function blur(m: string, key: ReferralItemKey) {
    const v = value(m, key);
    if (typeof v === "number" && !Number.isNaN(v)) set(m, key, v.toLocaleString("ja-JP"));
  }

  async function save() {
    if (months.some((m) => REFERRAL_ITEMS.some((it) => Number.isNaN(value(m, it.key))))) {
      setError("金額は数字で入れてください。");
      return;
    }
    setError("");
    const now = today();
    // 入力のある月と、以前保存していた月だけを保存する（空の月は作らない）
    const rows = months
      .filter((m) => saved.some((x) => x.month === m) || REFERRAL_ITEMS.some((it) => value(m, it.key) !== null))
      .map((m) => ({
        staffId,
        month: m,
        nsRescue: value(m, "nsRescue"),
        contentsInsurance: value(m, "contentsInsurance"),
        guarantee: value(m, "guarantee"),
        updatedAt: now,
      }));
    await getDataStore().saveReferralMonthly(rows);
    setMessage(`${staffName}さんの紹介料を保存しました。`);
    onSaved();
  }

  return (
    <div className="monthly">
      <h2>{staffName}さんの紹介料（税抜）</h2>
      <p className="small muted">
        月ごとに、NSレスキュー・家財保険・保証会社からの紹介料を入れます。物件には結び付けず、{staffName}
        さんの売上として、売上一覧に対象月で入ります。
      </p>
      {error && <p className="text-danger">{error}</p>}
      <div className="table-scroll">
        <table className="list-table monthly-table referral-table">
          <thead>
            <tr>
              <th>月</th>
              {REFERRAL_ITEMS.map((it) => (
                <th key={it.key} className="num">
                  {it.label}
                </th>
              ))}
              <th className="num">合計</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m} className={m === thisMonth ? "this-month-row" : ""}>
                <td data-label="月" className="cell-title">
                  {`${m.slice(0, 4)}年${Number(m.slice(5, 7))}月`}
                  {m === thisMonth && <span className="badge">今月</span>}
                </td>
                {REFERRAL_ITEMS.map((it) => (
                  <td key={it.key} data-label={it.label} className="num">
                    <input
                      inputMode="numeric"
                      value={texts[m][it.key]}
                      onChange={(e) => set(m, it.key, e.target.value)}
                      onBlur={() => blur(m, it.key)}
                      placeholder="―"
                      aria-label={`${m.slice(0, 4)}年${Number(m.slice(5, 7))}月の${it.label}`}
                    />
                    {Number.isNaN(value(m, it.key)) && <div className="small text-danger">数字で入れてください</div>}
                  </td>
                ))}
                <td data-label="合計" className="num">
                  <strong>{formatYen(rowTotal(m))}</strong>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>期の合計</td>
              {REFERRAL_ITEMS.map((it) => (
                <td key={it.key} data-label={it.label} className="num">
                  {formatYen(colTotal(it.key))}
                </td>
              ))}
              <td data-label="合計" className="num">
                <strong>{formatYen(grand)}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="form-actions monthly-actions">
        {message && <span className="text-ok">{message}</span>}
        <button type="button" className="button" onClick={save}>
          {staffName}さんの紹介料を保存する
        </button>
      </div>
    </div>
  );
}

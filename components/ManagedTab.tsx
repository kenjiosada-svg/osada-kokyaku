"use client";

import Link from "next/link";
import { useState } from "react";
import ManagedList from "@/components/ManagedList";
import { getDataStore } from "@/lib/data-store";
import { periodLabel, periodMonths, periodOf } from "@/lib/fiscal";
import { formatYen, today } from "@/lib/format";
import { parseYen, staffName } from "@/lib/helpers";
import {
  MANAGED_ITEMS,
  type ManagedItemKey,
  expectedMonthlyFee,
  managedInMonth,
  monthlyTotal,
} from "@/lib/managed";
import type { ManagedMonthly, ManagedProperty, Staff } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

/** 「管理物件」タブの中：物件一覧と月ごとのタブ */
export default function ManagedTab() {
  const thisMonth = today().slice(0, 7);
  const [period, setPeriod] = useState(periodOf(today()));
  // "list"＝物件一覧、それ以外は月（"2026-12"）
  const [tab, setTab] = useState<string>(thisMonth);
  const { data, reload } = useLoad(async () => {
    const store = getDataStore();
    const [properties, monthly, staff] = await Promise.all([
      store.listManagedProperties(),
      store.listManagedMonthly(),
      store.listStaff(),
    ]);
    return { properties, monthly, staff };
  }, []);

  if (!data) return <p className="muted">読み込み中…</p>;
  const months = periodMonths(period);
  const periods = Array.from(
    new Set([periodOf(today()), ...data.monthly.map((m) => periodOf(`${m.month}-01`)), ...data.properties.map((p) => periodOf(`${p.startMonth}-01`))]),
  ).sort((a, b) => b - a);

  /** 管理手数料が入っていない物件の数（今月までの月だけ数える） */
  function missingCount(month: string) {
    if (month > thisMonth) return 0;
    return data!.properties.filter(
      (p) =>
        managedInMonth(p, month) &&
        data!.monthly.find((x) => x.propertyId === p.id && x.month === month)?.managementFee == null,
    ).length;
  }

  return (
    <>
      <div className="month-tabs-bar">
        <label className="field field-period">
          <span>期</span>
          <select
            value={period}
            onChange={(e) => {
              const p = Number(e.target.value);
              setPeriod(p);
              if (tab !== "list") setTab(periodMonths(p).includes(thisMonth) ? thisMonth : periodMonths(p)[0]);
            }}
          >
            {periods.map((p) => (
              <option key={p} value={p}>
                {periodLabel(p)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="month-tabs" role="tablist" aria-label="管理物件の月">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "list"}
          className={tab === "list" ? "month-tab list active" : "month-tab list"}
          onClick={() => setTab("list")}
        >
          物件一覧
        </button>
        {months.map((m) => {
          const missing = missingCount(m);
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={tab === m}
              className={`month-tab${tab === m ? " active" : ""}${m === thisMonth ? " this-month" : ""}`}
              onClick={() => setTab(m)}
              title={missing > 0 ? `管理手数料が未入力の物件が${missing}件あります` : undefined}
            >
              {Number(m.slice(5, 7))}月
              {missing > 0 && <span className="missing-dot" aria-label={`未入力${missing}件`} />}
            </button>
          );
        })}
      </div>

      {tab === "list" ? (
        <ManagedList />
      ) : (
        <MonthlyEditor
          key={tab}
          month={tab}
          properties={data.properties.filter((p) => managedInMonth(p, tab))}
          monthly={data.monthly.filter((x) => x.month === tab)}
          staff={data.staff}
          isPastOrNow={tab <= thisMonth}
          onSaved={reload}
        />
      )}
    </>
  );
}

type Texts = Record<string, Record<ManagedItemKey, string>>;

function MonthlyEditor({
  month,
  properties,
  monthly,
  staff,
  isPastOrNow,
  onSaved,
}: {
  month: string;
  properties: ManagedProperty[];
  monthly: ManagedMonthly[];
  staff: Staff[];
  isPastOrNow: boolean;
  onSaved: () => void;
}) {
  const toText = (v: number | null | undefined) => (v == null ? "" : v.toLocaleString("ja-JP"));
  const [texts, setTexts] = useState<Texts>(() =>
    Object.fromEntries(
      properties.map((p) => {
        const m = monthly.find((x) => x.propertyId === p.id);
        return [p.id, Object.fromEntries(MANAGED_ITEMS.map((it) => [it.key, toText(m?.[it.key])])) as Record<ManagedItemKey, string>];
      }),
    ),
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const label = `${month.slice(0, 4)}年${Number(month.slice(5, 7))}月`;
  const value = (id: string, key: ManagedItemKey) => parseYen(texts[id][key]);
  const num = (v: number | null) => (typeof v === "number" && !Number.isNaN(v) ? v : 0);
  const rowTotal = (id: string) => MANAGED_ITEMS.reduce((a, it) => a + num(value(id, it.key)), 0);
  const colTotal = (key: ManagedItemKey) => properties.reduce((a, p) => a + num(value(p.id, key)), 0);
  const grand = properties.reduce((a, p) => a + rowTotal(p.id), 0);
  const savedTotal = properties.reduce((a, p) => a + monthlyTotal(monthly.find((x) => x.propertyId === p.id)), 0);
  const dirty = properties.some((p) =>
    MANAGED_ITEMS.some((it) => {
      const saved = monthly.find((x) => x.propertyId === p.id)?.[it.key] ?? null;
      const v = value(p.id, it.key);
      return (Number.isNaN(v) ? "x" : v) !== saved;
    }),
  );

  function set(id: string, key: ManagedItemKey, v: string) {
    setMessage("");
    setTexts((prev) => ({ ...prev, [id]: { ...prev[id], [key]: v } }));
  }
  function blur(id: string, key: ManagedItemKey) {
    const v = value(id, key);
    if (typeof v === "number" && !Number.isNaN(v)) set(id, key, v.toLocaleString("ja-JP"));
  }
  /** 管理手数料が空欄の物件に目安を入れる */
  function fillExpected() {
    setMessage("");
    setTexts((prev) => {
      const next = { ...prev };
      for (const p of properties) {
        const fee = expectedMonthlyFee(p);
        if (fee !== null && !prev[p.id].managementFee) next[p.id] = { ...prev[p.id], managementFee: fee.toLocaleString("ja-JP") };
      }
      return next;
    });
  }

  async function save() {
    const bad = properties.some((p) => MANAGED_ITEMS.some((it) => Number.isNaN(value(p.id, it.key))));
    if (bad) {
      setError("金額は数字で入れてください。");
      return;
    }
    setError("");
    const now = today();
    await getDataStore().saveManagedMonthly(
      properties.map((p) => ({
        propertyId: p.id,
        month,
        managementFee: value(p.id, "managementFee"),
        renewalFeeLandlord: value(p.id, "renewalFeeLandlord"),
        renewalFeeTenant: value(p.id, "renewalFeeTenant"),
        keyFee: value(p.id, "keyFee"),
        brokerageFee: value(p.id, "brokerageFee"),
        updatedAt: now,
      })),
    );
    setMessage(`${label}分を保存しました。`);
    onSaved();
  }

  if (properties.length === 0) {
    return (
      <div className="card">
        <p className="muted">{label}に管理している物件はありません。</p>
        <Link href="/managed/new" className="button secondary small">
          ＋ 管理物件を登録
        </Link>
      </div>
    );
  }

  const missing = properties.filter((p) => !texts[p.id].managementFee.trim());

  return (
    <div className="monthly">
      <div className="page-head">
        <h2>{label}の売上（税抜）</h2>
        <button type="button" className="button secondary small" onClick={fillExpected}>
          管理手数料の空欄に目安を入れる
        </button>
      </div>
      {isPastOrNow && missing.length > 0 && (
        <div className="error-box">
          <p>
            管理手数料が未入力の物件が{missing.length}件あります（{missing.map((p) => p.name).join("、")}）。
          </p>
        </div>
      )}
      <p className="small muted">
        空欄は「未入力」として扱います（受け取りがない月は 0 を入れてください）。仲介手数料はオーナーから受け取る分だけを入れます。
        売上はこの物件の担当者の売上として、売上一覧に対象月で入ります。
      </p>
      {error && <p className="text-danger">{error}</p>}

      <div className="table-scroll">
      <table className="list-table monthly-table">
        <thead>
          <tr>
            <th>物件</th>
            {MANAGED_ITEMS.map((it) => (
              <th key={it.key} className="num">
                {it.label}
              </th>
            ))}
            <th className="num">合計</th>
          </tr>
        </thead>
        <tbody>
          {properties.map((p) => {
            const fee = expectedMonthlyFee(p);
            return (
              <tr key={p.id}>
                <td data-label="物件" className="cell-title">
                  <Link href={`/managed/${p.id}/edit`}>{p.name}</Link>
                  <div className="small muted">担当：{staffName(staff, p.staffId)}</div>
                </td>
                {MANAGED_ITEMS.map((it) => {
                  const v = value(p.id, it.key);
                  const isMissing = it.key === "managementFee" && isPastOrNow && !texts[p.id][it.key].trim();
                  return (
                    <td key={it.key} data-label={it.label} className={isMissing ? "num cell-missing" : "num"}>
                      <input
                        inputMode="numeric"
                        value={texts[p.id][it.key]}
                        onChange={(e) => set(p.id, it.key, e.target.value)}
                        onBlur={() => blur(p.id, it.key)}
                        placeholder={it.key === "managementFee" && fee !== null ? `目安 ${fee.toLocaleString("ja-JP")}` : "―"}
                        aria-label={`${p.name}の${it.label}`}
                      />
                      {Number.isNaN(v) && <div className="small text-danger">数字で入れてください</div>}
                      {isMissing && <div className="small text-danger">未入力</div>}
                    </td>
                  );
                })}
                <td data-label="合計" className="num">
                  <strong>{formatYen(rowTotal(p.id))}</strong>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td>月の合計</td>
            {MANAGED_ITEMS.map((it) => (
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
        {dirty && !message && <span className="small muted">保存していない変更があります（保存済みの合計 {formatYen(savedTotal)}）</span>}
        <button type="button" className="button" onClick={save}>
          {label}分を保存する
        </button>
      </div>
    </div>
  );
}

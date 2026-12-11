"use client";

import Link from "next/link";
import { useState } from "react";
import CurrentUserPicker from "@/components/CurrentUserPicker";
import { useCurrentStaffId } from "@/lib/current-user";
import { getDataStore } from "@/lib/data-store";
import { formatDate, today } from "@/lib/format";
import { staffName } from "@/lib/helpers";
import { useLoad } from "@/lib/use-load";

type Tab = "mine" | "all";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

function weekday(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** 日付を n 日ずらす */
function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export default function ReportsPage() {
  const [me, setMe] = useCurrentStaffId();
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [staff, reports] = await Promise.all([store.listStaff(), store.listDailyReports()]);
    return { staff, reports };
  }, []);

  const t = today();
  const [tab, setTab] = useState<Tab>("mine");
  const [from, setFrom] = useState(`${t.slice(0, 7)}-01`);
  const [to, setTo] = useState(t);
  const [staffId, setStaffId] = useState("");

  if (!data || me === null) return <p className="muted">読み込み中…</p>;

  const list = data.reports.filter(
    (r) =>
      (!from || r.date >= from) &&
      (!to || r.date <= to) &&
      (tab === "mine" ? r.staffId === me : !staffId || r.staffId === staffId),
  );
  const wroteToday = me ? data.reports.some((r) => r.staffId === me && r.date === t) : false;

  const ranges: [string, string, string][] = [
    ["今月", `${t.slice(0, 7)}-01`, t],
    ["直近7日", addDays(t, -6), t],
    ["直近30日", addDays(t, -29), t],
    ["すべて", "", ""],
  ];

  return (
    <section>
      <div className="page-head">
        <h1>日報</h1>
        {me && (
          <Link href="/reports/new" className="button">
            {wroteToday ? "今日の日報を直す" : "今日の日報を書く"}
          </Link>
        )}
      </div>
      <CurrentUserPicker staff={data.staff} value={me} onChange={setMe} />

      <div className="tabs" role="tablist">
        {(
          [
            ["mine", "自分の日報"],
            ["all", "全員の日報"],
          ] as [Tab, string][]
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={tab === v}
            className={tab === v ? "tab active" : "tab"}
            onClick={() => setTab(v)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="card filters report-filters">
        <label className="field">
          <span>日付（から）</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          <span>日付（まで）</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        {tab === "all" && (
          <label className="field">
            <span>担当者</span>
            <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="">全員</option>
              {data.staff
                .filter((s) => s.active || data.reports.some((r) => r.staffId === s.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        <div className="button-row range-buttons">
          {ranges.map(([label, f, tt]) => (
            <button
              key={label}
              type="button"
              className={from === f && to === tt ? "button small" : "button secondary small"}
              onClick={() => {
                setFrom(f);
                setTo(tt);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "mine" && !me ? (
        <div className="card">上の「使っている人」で、自分の名前を選んでください。</div>
      ) : list.length === 0 ? (
        <div className="card muted">この条件の日報はありません。</div>
      ) : (
        <>
          <p className="small muted">{list.length}件（新しい日付から）</p>
          <ul className="report-list">
            {list.map((r) => (
              <li key={r.id} className="card report-item">
                <div className="report-item-head">
                  <Link href={`/reports/${r.id}/edit`} className="report-date">
                    {formatDate(r.date)}（{weekday(r.date)}）
                  </Link>
                  {tab === "all" && <span className="badge">{staffName(data.staff, r.staffId)}</span>}
                  {r.staffId === me && <span className="small muted">自分の日報（押すと直せます）</span>}
                </div>
                <dl className="report-body">
                  <dt>業務内容</dt>
                  <dd className="pre-wrap">{r.work}</dd>
                  {r.impression && (
                    <>
                      <dt>所感</dt>
                      <dd className="pre-wrap">{r.impression}</dd>
                    </>
                  )}
                  {r.nextTodo && (
                    <>
                      <dt>次回出社時にやること</dt>
                      <dd className="pre-wrap">{r.nextTodo}</dd>
                    </>
                  )}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

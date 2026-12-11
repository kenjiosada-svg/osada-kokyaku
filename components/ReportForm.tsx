"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import { formatDate, today } from "@/lib/format";
import type { DailyReport } from "@/lib/types";

/** その人の、指定の日付より前で一番新しい日報 */
export function previousReport(reports: DailyReport[], staffId: string, date: string): DailyReport | null {
  return (
    reports
      .filter((r) => r.staffId === staffId && r.date < date)
      .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
  );
}

/** 日報を書く・直すフォーム。前回の「次回出社時にやること」を上に出す */
export default function ReportForm({
  staffId,
  staffName,
  initial,
  reports,
  startDate,
  savedMessage,
}: {
  staffId: string;
  staffName: string;
  /** 編集のときは日報、新規のときは null */
  initial: DailyReport | null;
  /** その人の日報（前回の表示と、同じ日付の確認に使う） */
  reports: DailyReport[];
  startDate?: string;
  savedMessage?: string;
}) {
  const router = useRouter();
  const [date, setDate] = useState(initial?.date ?? startDate ?? today());
  const [work, setWork] = useState(initial?.work ?? "");
  const [impression, setImpression] = useState(initial?.impression ?? "");
  const [nextTodo, setNextTodo] = useState(initial?.nextTodo ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState(savedMessage ?? "");
  const [saving, setSaving] = useState(false);

  const prev = date ? previousReport(reports, staffId, date) : null;
  // 同じ日付の日報（自分以外）がすでにあるか
  const sameDay = reports.find((r) => r.staffId === staffId && r.date === date && r.id !== initial?.id) ?? null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (!date) errs.push("日付を入れてください。");
    if (sameDay) errs.push(`${formatDate(date)}の日報はすでにあります。その日報を開いて直してください。`);
    if (!work.trim()) errs.push("業務内容を入れてください。");
    setErrors(errs);
    setMessage("");
    if (errs.length > 0) return;

    setSaving(true);
    const now = today();
    const saved = await getDataStore().saveDailyReport({
      id: initial?.id ?? newId("rp"),
      staffId,
      date,
      work: work.trim(),
      impression: impression.trim(),
      nextTodo: nextTodo.trim(),
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    });
    setSaving(false);
    if (!initial) {
      router.replace(`/reports/${saved.id}/edit?saved=1`);
      return;
    }
    setMessage("日報を保存しました。");
  }

  return (
    <>
      <div className="card prev-todo">
        <h2>前回の「次回出社時にやること」</h2>
        {prev ? (
          <>
            <p className="small muted">{formatDate(prev.date)}の日報より</p>
            {prev.nextTodo ? <p className="pre-wrap">{prev.nextTodo}</p> : <p className="muted">（書かれていません）</p>}
          </>
        ) : (
          <p className="muted">この日付より前の日報はありません。</p>
        )}
      </div>

      <form className="card form report-form" onSubmit={handleSubmit} noValidate>
        <h2>
          {staffName}さんの日報{initial ? "（編集）" : ""}
        </h2>
        {errors.length > 0 && (
          <div className="error-box">
            {errors.map((e) => (
              <p key={e}>{e}</p>
            ))}
          </div>
        )}

        <label className="field field-date">
          <span>
            日付 <span className="required">必須</span>
          </span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {sameDay && (
          <div className="notice-box warn">
            {formatDate(date)}の日報はすでにあります（1人1日1件）。
            <Link href={`/reports/${sameDay.id}/edit`} className="button small">
              その日報を開く
            </Link>
          </div>
        )}

        <label className="field">
          <span>
            業務内容 <span className="required">必須</span>
          </span>
          <textarea rows={6} value={work} onChange={(e) => setWork(e.target.value)} placeholder="例：○○様の案内2件、査定書の作成" />
        </label>
        <label className="field">
          <span>所感</span>
          <textarea rows={3} value={impression} onChange={(e) => setImpression(e.target.value)} />
        </label>
        <label className="field">
          <span>次回出社時にやること</span>
          <textarea rows={3} value={nextTodo} onChange={(e) => setNextTodo(e.target.value)} placeholder="次の日報を書くときに、上に表示されます" />
        </label>

        <div className="form-actions">
          {message && <span className="text-ok">{message}</span>}
          <button type="submit" className="button" disabled={saving}>
            {initial ? "保存する" : "日報を保存する"}
          </button>
        </div>
      </form>
    </>
  );
}

/** 日報を見るだけの表示（他の人の日報） */
export function ReportView({ report, staffName }: { report: DailyReport; staffName: string }) {
  return (
    <div className="card report-view">
      <h2>
        {staffName}さんの日報（{formatDate(report.date)}）
      </h2>
      <p className="small muted">他の人の日報は見るだけです（直せるのは書いた本人だけ）。</p>
      <h3>業務内容</h3>
      <p className="pre-wrap">{report.work}</p>
      <h3>所感</h3>
      <p className="pre-wrap">{report.impression || "―"}</p>
      <h3>次回出社時にやること</h3>
      <p className="pre-wrap">{report.nextTodo || "―"}</p>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import { formatDate, formatYen, today } from "@/lib/format";
import { customerName, documentProgress, staffName } from "@/lib/helpers";
import { DOCUMENT_DEAL_TYPES } from "@/lib/master";
import { useLoad } from "@/lib/use-load";

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, reload } = useLoad(async () => {
    const store = getDataStore();
    const [customer, staff, logs, deals, docs] = await Promise.all([
      store.getCustomer(id),
      store.listStaff(),
      store.listContactLogs(id),
      store.listDeals(),
      store.listDealDocuments(),
    ]);
    return {
      customer,
      staff,
      logs: logs.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
      deals: deals.filter((d) => d.customerId === id),
      docs,
    };
  }, [id]);

  const [logDate, setLogDate] = useState(today());
  const [logContent, setLogContent] = useState("");
  const [logStaffId, setLogStaffId] = useState("");
  const [logError, setLogError] = useState("");

  if (!data) return <p className="muted">読み込み中…</p>;
  const { customer: c, staff } = data;
  if (!c) {
    return (
      <section>
        <h1>顧客が見つかりません</h1>
        <Link href="/customers">顧客一覧へ戻る</Link>
      </section>
    );
  }

  const activeStaff = staff.filter((s) => s.active);
  const selectedLogStaff = logStaffId || c.staffId;

  async function addLog(e: React.FormEvent) {
    e.preventDefault();
    if (!logDate) return setLogError("日付を入れてください。");
    if (!logContent.trim()) return setLogError("内容を入れてください。");
    setLogError("");
    await getDataStore().saveContactLog({
      id: newId("lg"),
      customerId: id,
      date: logDate,
      content: logContent.trim(),
      staffId: selectedLogStaff,
    });
    await getDataStore().saveCustomer({ ...c!, updatedAt: today() });
    setLogContent("");
    setLogDate(today());
    reload();
  }

  const info: [string, React.ReactNode][] = [
    ["区分", c.kind],
    ...(c.kind === "法人"
      ? ([
          ["会社名", c.companyName || "―"],
          ["先方担当者", c.contactPerson || "―"],
        ] as [string, React.ReactNode][])
      : ([["氏名", c.name || "―"]] as [string, React.ReactNode][])),
    ["住所", c.address || "―"],
    ["電話番号", c.phone ? <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a> : "―"],
    ["メール", c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : "―"],
    ["問合せ種別", c.inquiryType],
    ["媒体（売主側）", c.sellerMedia ?? "―"],
    ["媒体（買主側）", c.buyerMedia ?? "―"],
    ["担当者", staffName(staff, c.staffId)],
    ["ランク", c.rank ? <span className={`rank rank-${c.rank}`}>{c.rank}</span> : "未設定"],
    ["登録日", formatDate(c.createdAt)],
    ["更新日", formatDate(c.updatedAt)],
  ];

  return (
    <section>
      <p className="breadcrumb">
        <Link href="/customers">顧客一覧</Link> ＞ {customerName(c)}
      </p>
      <div className="page-head">
        <h1>
          {customerName(c)}
          {c.kind === "個人" ? " 様" : " 御中"}
        </h1>
        <Link href={`/customers/${c.id}/edit`} className="button secondary">
          編集
        </Link>
      </div>

      <div className="detail-grid">
        <div className="card">
          <h2>基本情報</h2>
          <dl className="info-list">
            {info.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h3>メモ</h3>
          <p className="memo">{c.memo || "（なし）"}</p>
        </div>

        <div className="stack">
          <div className="card">
            <div className="page-head">
              <h2>案件</h2>
              <Link href={`/deals/new?customerId=${c.id}`} className="button small">
                ＋ 案件を追加
              </Link>
            </div>
            {data.deals.length === 0 ? (
              <p className="muted">案件はまだありません。</p>
            ) : (
              <ul className="plain-list">
                {data.deals.map((d) => {
                  const progress = DOCUMENT_DEAL_TYPES.includes(d.type)
                    ? documentProgress(d, data.docs)
                    : null;
                  return (
                    <li key={d.id} className="deal-row">
                      <div>
                        <span className="badge">{d.type}</span>{" "}
                        <Link href={`/deals/${d.id}/edit`}>{d.title}</Link>
                      </div>
                      <div className="small muted">
                        段階：{d.stage}（{d.status}）／ 金額：{formatYen(d.amount)} ／ 担当：
                        {staffName(staff, d.staffId)}
                      </div>
                      {d.type === "管理" ? (
                        <div className="small muted">
                          見込み 年額{formatYen(d.amount)}
                          {d.unitCount != null && `・${d.unitCount}戸`}
                        </div>
                      ) : (
                        <div className="small">
                          <Link href={`/deals/${d.id}/sales`}>
                            {d.type === "再販" || d.type === "仕入" ? "収支計算" : "売上の入力"}
                          </Link>
                        </div>
                      )}
                      {progress && (
                        <div className="small">
                          <Link href={`/deals/${d.id}/documents`}>必要書類</Link>：
                          {progress.remaining > 0 ? (
                            <span className="text-danger">残り{progress.remaining}件</span>
                          ) : (
                            <span>すべてそろっています</span>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card">
            <h2>対応履歴</h2>
            <form className="log-form" onSubmit={addLog}>
              <div className="form-row">
                <label className="field">
                  <span>日付</span>
                  <input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} />
                </label>
                <label className="field">
                  <span>担当者</span>
                  <select value={selectedLogStaff} onChange={(e) => setLogStaffId(e.target.value)}>
                    {activeStaff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                    {!activeStaff.some((s) => s.id === selectedLogStaff) && (
                      <option value={selectedLogStaff}>{staffName(staff, selectedLogStaff)}</option>
                    )}
                  </select>
                </label>
              </div>
              <label className="field">
                <span>内容</span>
                <textarea
                  rows={3}
                  value={logContent}
                  onChange={(e) => setLogContent(e.target.value)}
                  placeholder="例：電話で査定日を12/5に決定"
                />
              </label>
              {logError && <p className="text-danger">{logError}</p>}
              <button type="submit" className="button">
                履歴を追加
              </button>
            </form>

            {data.logs.length === 0 ? (
              <p className="muted">対応履歴はまだありません。</p>
            ) : (
              <ul className="timeline">
                {data.logs.map((l) => (
                  <li key={l.id}>
                    <div className="small muted">
                      {formatDate(l.date)}　{staffName(staff, l.staffId)}
                    </div>
                    <div className="memo">{l.content}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

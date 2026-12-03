"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { getDataStore } from "@/lib/data-store";
import { documentsForDeal } from "@/lib/documents";
import { formatDate, today } from "@/lib/format";
import { dealCustomerName, documentProgress, staffName } from "@/lib/helpers";
import { DOCUMENT_DEAL_TYPES } from "@/lib/master";
import type { DealDocument, DocumentMaster, DocumentTiming } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

const TIMINGS: DocumentTiming[] = ["契約時", "決済時"];

export default function DocumentsPage() {
  const { id } = useParams<{ id: string }>();
  const { data, reload } = useLoad(async () => {
    const store = getDataStore();
    const deal = await store.getDeal(id);
    const [customer, staff, checks] = await Promise.all([
      deal ? store.getCustomer(deal.customerId) : Promise.resolve(null),
      store.listStaff(),
      store.listDealDocuments(id),
    ]);
    return { deal, customer, staff, checks };
  }, [id]);
  const [checkerId, setCheckerId] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);

  if (!data) return <p className="muted">読み込み中…</p>;
  const { deal, staff, checks } = data;
  if (!deal || !DOCUMENT_DEAL_TYPES.includes(deal.type)) {
    return (
      <section>
        <h1>必要書類チェックの対象ではありません</h1>
        <p>必要書類チェックは売却・購入の案件で使えます。</p>
        <Link href="/deals">案件ボードへ戻る</Link>
      </section>
    );
  }

  const checker = checkerId || deal.staffId;
  const docs = documentsForDeal(deal);
  const progress = documentProgress(deal, checks);
  const missingConditions = !deal.propertyType || !deal.position;

  function checkOf(doc: DocumentMaster): DealDocument {
    return (
      checks.find((c) => c.documentId === doc.id) ?? {
        dealId: deal!.id,
        documentId: doc.id,
        done: false,
        checkedAt: null,
        checkedBy: null,
        notApplicable: false,
        memo: "",
      }
    );
  }

  async function save(doc: DocumentMaster, changes: Partial<DealDocument>, record = true) {
    const current = checkOf(doc);
    const next: DealDocument = {
      ...current,
      ...changes,
      ...(record ? { checkedAt: today(), checkedBy: checker } : {}),
    };
    await getDataStore().saveDealDocument(next);
    reload();
  }

  return (
    <section>
      <p className="breadcrumb">
        <Link href={`/deals?type=${encodeURIComponent(deal.type)}`}>案件ボード</Link> ＞{" "}
        <Link href={`/deals/${deal.id}/edit`}>{deal.title}</Link> ＞ 必要書類
      </p>
      <h1>必要書類チェック</h1>

      <div className="card doc-summary">
        <div>
          <div className="deal-title">{deal.title}</div>
          <div className="small muted">
            顧客：{deal.customerId ? <Link href={`/customers/${deal.customerId}`}>{dealCustomerName(deal, data.customer)}</Link> : dealCustomerName(deal, data.customer)} ／ {deal.type} ／{" "}
            {deal.propertyType ?? "物件種別未設定"} ／ {deal.position ?? "立場未設定"} ／ 段階：{deal.stage}
          </div>
        </div>
        <div className={progress.remaining > 0 ? "doc-count missing" : "doc-count ok"}>
          {progress.remaining > 0 ? (
            <>
              足りない書類 <strong>{progress.remaining}</strong>件
            </>
          ) : (
            "すべてそろっています"
          )}
          <div className="small">
            {progress.done} / {progress.total}件 そろい済み
          </div>
        </div>
      </div>

      {missingConditions && (
        <div className="error-box">
          <p>
            物件種別・当社の立場が未設定のため、書類を正しく出し分けできません。
            <Link href={`/deals/${deal.id}/edit`}>案件の編集</Link>で設定してください。
          </p>
        </div>
      )}

      <div className="board-toolbar">
        <label className="field">
          <span>チェックする人</span>
          <select value={checker} onChange={(e) => setCheckerId(e.target.value)}>
            {staff
              .filter((s) => s.active || s.id === checker)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
          足りない書類だけ表示
        </label>
      </div>

      {TIMINGS.map((timing) => {
        const list = docs
          .filter((doc) => doc.timing === timing)
          .filter((doc) => {
            const c = checkOf(doc);
            return !onlyMissing || (!c.done && !c.notApplicable);
          });
        const all = docs.filter((doc) => doc.timing === timing);
        const missing = all.filter((doc) => {
          const c = checkOf(doc);
          return !c.done && !c.notApplicable;
        }).length;
        return (
          <div key={timing} className="card doc-group">
            <h2>
              {timing}の書類
              {missing > 0 ? (
                <span className="doc-chip missing">残り{missing}件</span>
              ) : (
                <span className="doc-chip ok">そろい済み</span>
              )}
            </h2>
            {list.length === 0 ? (
              <p className="muted small">表示する書類はありません。</p>
            ) : (
              <ul className="doc-list">
                {list.map((doc) => {
                  const c = checkOf(doc);
                  const state = c.notApplicable ? "na" : c.done ? "done" : "missing";
                  return (
                    <li key={doc.id} className={`doc-item ${state}`}>
                      <label className="doc-check">
                        <input
                          type="checkbox"
                          checked={c.done}
                          disabled={c.notApplicable}
                          onChange={(e) => save(doc, { done: e.target.checked })}
                        />
                        <span className="doc-name">
                          {doc.name}
                          {doc.note && <span className="small muted">（{doc.note}）</span>}
                          {doc.positions?.every((p) => p === "自社買取" || p === "自社再販") && (
                            <span className="badge">KAERO追加</span>
                          )}
                        </span>
                        {state === "missing" && <span className="missing-label">未</span>}
                        {state === "na" && <span className="badge muted-badge">対象外</span>}
                      </label>
                      <div className="doc-meta">
                        {c.checkedAt && (
                          <span className="small muted">
                            {formatDate(c.checkedAt)} {staffName(staff, c.checkedBy)}
                          </span>
                        )}
                        {doc.note && (
                          <button
                            type="button"
                            className="link-button small"
                            onClick={() => save(doc, { notApplicable: !c.notApplicable, done: false })}
                          >
                            {c.notApplicable ? "対象に戻す" : "対象外にする"}
                          </button>
                        )}
                      </div>
                      <input
                        className="doc-memo"
                        defaultValue={c.memo}
                        placeholder="メモ（例：12/5に郵送予定）"
                        aria-label={`${doc.name}のメモ`}
                        onBlur={(e) => {
                          if (e.target.value !== c.memo) save(doc, { memo: e.target.value }, false);
                        }}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}

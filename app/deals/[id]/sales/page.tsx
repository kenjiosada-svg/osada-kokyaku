"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import ResaleForm from "@/components/ResaleForm";
import SaleItemForm from "@/components/SaleItemForm";
import { getDataStore } from "@/lib/data-store";
import { formatDate, formatYen, today } from "@/lib/format";
import { dealCustomerName, staffName } from "@/lib/helpers";
import type { SaleItem } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export default function DealSalesPage() {
  const { id } = useParams<{ id: string }>();
  const { data, reload } = useLoad(async () => {
    const store = getDataStore();
    const deal = await store.getDeal(id);
    const source = deal?.sourceDealId ? await store.getDeal(deal.sourceDealId) : null;
    const [customer, staff, items, resale] = await Promise.all([
      deal ? store.getCustomer(deal.customerId) : Promise.resolve(null),
      store.listStaff(),
      store.listSaleItems(id),
      store.listResaleProfits(id),
    ]);
    items.sort(
      (a, b) =>
        (a.contractDate ?? "9999").localeCompare(b.contractDate ?? "9999") || a.createdAt.localeCompare(b.createdAt),
    );
    return { deal, customer, staff, items, resale: resale[0] ?? null, source };
  }, [id]);
  // null：フォームを閉じている、"new"：追加、それ以外：編集中の明細
  const [editing, setEditing] = useState<"new" | SaleItem | null>(null);

  if (!data) return <p className="muted">読み込み中…</p>;
  const { deal, staff, items } = data;
  if (!deal) {
    return (
      <section>
        <h1>案件が見つかりません</h1>
        <Link href="/deals">案件ボードへ戻る</Link>
      </section>
    );
  }

  const total = items.reduce((a, s) => a + s.amount, 0);
  const paid = items.filter((s) => s.paymentDate).reduce((a, s) => a + s.amount, 0);
  const unpaidCount = items.filter((s) => !s.paymentDate).length;
  const isResale = deal.type === "再販";
  const isPurchase = deal.type === "仕入";

  async function toggleNoSales(checked: boolean) {
    await getDataStore().saveDeal({ ...deal!, noSales: checked, updatedAt: today() });
    reload();
  }

  async function remove(item: SaleItem) {
    if (!window.confirm(`「${item.category} ${formatYen(item.amount)}」を削除しますか？`)) return;
    await getDataStore().deleteSaleItem(item.id);
    reload();
  }

  function closeForm() {
    setEditing(null);
    reload();
  }

  return (
    <section>
      <p className="breadcrumb">
        <Link href={`/deals?type=${encodeURIComponent(deal.type)}`}>案件ボード</Link> ＞{" "}
        <Link href={`/deals/${deal.id}/edit`}>{deal.title}</Link> ＞ 売上
      </p>
      <h1>{isResale ? "収支計算（自社再販）" : "売上の入力"}</h1>

      <div className="card doc-summary">
        <div>
          <div className="deal-title">{deal.title}</div>
          <div className="small muted">
            顧客：{deal.customerId ? <Link href={`/customers/${deal.customerId}`}>{dealCustomerName(deal, data.customer)}</Link> : dealCustomerName(deal, data.customer)} ／ {deal.type}
            {deal.position && ` ／ ${deal.position}`} ／ 段階：{deal.stage}（{deal.status}）
          </div>
        </div>
        {!isResale && !isPurchase && (
          <div className="sale-totals">
            <div>
              売上合計（税抜）<strong>{formatYen(total)}</strong>
            </div>
            <div className="small">
              入金済み {formatYen(paid)} ／{" "}
              {unpaidCount > 0 ? <span className="text-danger">未入金 {unpaidCount}件</span> : "未入金なし"}
            </div>
          </div>
        )}
      </div>

      {isPurchase ? (
        <div className="card">
          <p>仕入の案件には売上はありません。</p>
          <p className="muted">
            再販の案件で「もとになった仕入の案件」にこの案件を選ぶと、収支計算で仕入価格・評価額を引き継げます。
          </p>
        </div>
      ) : isResale ? (
        <>
          <p className="small muted">
            自社再販（KAERO売却）の案件は、売上明細の代わりに収支を入力します。売上一覧では売上総利益で数えます（経常利益・売上でも見られます）。
          </p>
          <ResaleForm deal={deal} staff={staff} initial={data.resale} source={data.source} onSaved={reload} />
        </>
      ) : (
        <>
          <label className="checkbox no-sales">
            <input type="checkbox" checked={Boolean(deal.noSales)} onChange={(e) => toggleNoSales(e.target.checked)} />
            この案件は売上なし（無報酬の相談など。入力漏れのアラートを出しません）
          </label>

          {editing === null && (
            <div className="page-head">
              <h2>売上明細（{items.length}件）</h2>
              <button type="button" className="button" onClick={() => setEditing("new")}>
                ＋ 明細を追加
              </button>
            </div>
          )}

          {editing !== null && (
            <SaleItemForm
              key={editing === "new" ? "new" : editing.id}
              deal={deal}
              staff={staff}
              initial={editing === "new" ? null : editing}
              templateShares={items.length > 0 ? items[items.length - 1].shares : null}
              onSaved={closeForm}
              onCancel={() => setEditing(null)}
            />
          )}

          {items.length === 0 ? (
            <div className="card muted">売上明細はまだありません。</div>
          ) : (
            <ul className="sale-list">
              {items.map((s) => (
                <li key={s.id} className={`card sale-item${s.paymentDate ? "" : " unpaid"}`}>
                  <div className="sale-item-head">
                    <span className="badge">{s.category}</span>
                    <strong className="sale-amount">{formatYen(s.amount)}</strong>
                  </div>
                  <div className="sale-dates small">
                    <span>契約日：{s.contractDate ? formatDate(s.contractDate) : <span className="text-danger">未入力</span>}</span>
                    <span>入金日：{s.paymentDate ? formatDate(s.paymentDate) : <span className="text-danger">未入金</span>}</span>
                  </div>
                  <div className="small">
                    按分：
                    {s.shares.map((sh) => `${staffName(staff, sh.staffId)} ${formatYen(sh.amount)}`).join(" ／ ")}
                  </div>
                  {s.memo && <div className="small muted">{s.memo}</div>}
                  <div className="button-row">
                    <button
                      type="button"
                      className="button secondary small"
                      onClick={() => setEditing(s)}
                      disabled={editing !== null}
                    >
                      編集
                    </button>
                    <button type="button" className="link-button small" onClick={() => remove(s)}>
                      削除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

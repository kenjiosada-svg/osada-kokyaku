"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import { linkResaleFromPurchase } from "@/lib/resale-link";
import { formatYen, today } from "@/lib/format";
import { customerName, parseYen } from "@/lib/helpers";
import {
  AUTO_POSITION,
  DEAL_STATUSES,
  DEAL_TYPES,
  POSITIONS_BY_DEAL_TYPE,
  PROPERTY_DEAL_TYPES,
  PROPERTY_TYPES,
  RENOVATION_STATUSES,
  SALES_STATUSES,
  STAGES,
} from "@/lib/master";
import type {
  Customer,
  Deal,
  DealStatus,
  DealType,
  Position,
  PropertyType,
  RenovationStatus,
  SalesStatus,
  Room,
  Staff,
} from "@/lib/types";

const AMOUNT_HINT: Partial<Record<DealType, string>> = {
  仕入: "仕入価格（税込）",
  再販: "売出価格・売却価格（税込）",
};

export function emptyDeal(customerId: string, staffId: string, type: DealType = "売却"): Deal {
  return {
    id: "",
    customerId,
    type,
    title: "",
    address: "",
    amount: null,
    stage: STAGES[type][0],
    status: "進行中",
    staffId,
    propertyType: null,
    position: null,
    stageHistory: [],
    createdAt: "",
    updatedAt: "",
  };
}

export default function DealForm({
  initial,
  staff,
  customers,
  deals = [],
}: {
  initial: Deal;
  staff: Staff[];
  customers: Customer[];
  /** 再販の「もとになった仕入の案件」を選ぶために使う */
  deals?: Deal[];
}) {
  const router = useRouter();
  const [d, setD] = useState<Deal>(initial);
  const [amountText, setAmountText] = useState(initial.amount === null ? "" : String(initial.amount));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const isNew = !initial.id;
  const needsProperty = PROPERTY_DEAL_TYPES.includes(d.type);
  const positionOptions = POSITIONS_BY_DEAL_TYPE[d.type] ?? [];
  const needsPosition = positionOptions.length > 0;
  const isPurchase = d.type === "仕入";
  const isResale = d.type === "再販";
  const [landText, setLandText] = useState(initial.landValue == null ? "" : initial.landValue.toLocaleString("ja-JP"));
  const [buildingText, setBuildingText] = useState(
    initial.buildingValue == null ? "" : initial.buildingValue.toLocaleString("ja-JP"),
  );
  const landValue = parseYen(landText);
  const buildingValue = parseYen(buildingText);
  const purchaseDeals = deals.filter((x) => x.type === "仕入" && x.id !== d.id);
  const staffOptions = staff.filter((s) => s.active || s.id === d.staffId);
  const amount = parseYen(amountText);

  // 管理の案件：戸数・各部屋の賃料
  const isManagement = d.type === "管理";
  const [unitText, setUnitText] = useState(initial.unitCount == null ? "" : String(initial.unitCount));
  const [roomRows, setRoomRows] = useState<{ roomNo: string; rentText: string }[]>(() =>
    (initial.rooms ?? []).map((x) => ({ roomNo: x.roomNo, rentText: x.rent == null ? "" : x.rent.toLocaleString("ja-JP") })),
  );
  const unitCount = parseYen(unitText);
  const roomRents = roomRows.map((x) => parseYen(x.rentText));
  const rentTotal = roomRents.reduce<number>((a, v) => a + (typeof v === "number" && !Number.isNaN(v) ? v : 0), 0);
  function setRoom(i: number, patch: Partial<{ roomNo: string; rentText: string }>) {
    setRoomRows((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  function addRoom() {
    setRoomRows((prev) => [...prev, { roomNo: "", rentText: prev.length ? prev[prev.length - 1].rentText : "" }]);
  }

  function set<K extends keyof Deal>(key: K, value: Deal[K]) {
    setD((prev) => ({ ...prev, [key]: value }));
  }

  function changeType(type: DealType) {
    setD((prev) => ({
      ...prev,
      type,
      stage: STAGES[type].includes(prev.stage) ? prev.stage : STAGES[type][0],
      position: prev.position && POSITIONS_BY_DEAL_TYPE[type]?.includes(prev.position) ? prev.position : null,
      propertyType: PROPERTY_DEAL_TYPES.includes(type) ? prev.propertyType : null,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (!d.customerId && !isResale) errs.push("顧客を選んでください。");
    if (!d.title.trim()) errs.push("案件名を入れてください。");
    if (Number.isNaN(amount)) errs.push("金額は数字で入れてください（例：35800000 または 35,800,000）。");
    if (!d.staffId) errs.push("担当者を選んでください。");
    if (needsProperty && !d.propertyType) errs.push("物件種別を選んでください（必要書類の判定に使います）。");
    if (needsPosition && !d.position) errs.push("当社の立場を選んでください（必要書類の判定に使います）。");
    if (isPurchase && (Number.isNaN(landValue) || Number.isNaN(buildingValue)))
      errs.push("評価額は数字で入れてください。");
    if (isManagement && Number.isNaN(unitCount)) errs.push("戸数は数字で入れてください。");
    if (isManagement && roomRents.some((v) => typeof v === "number" && Number.isNaN(v)))
      errs.push("賃料は数字で入れてください。");
    if (isResale && d.renovationStatus === "リフォーム中" && !d.renovationDueDate)
      errs.push("リフォーム中のときは完工予定日を入れてください。");
    setErrors(errs);
    if (errs.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    const now = today();
    const stageChanged = isNew || d.stage !== initial.stage;
    const saved = await getDataStore().saveDeal({
      ...d,
      id: d.id || newId("dl"),
      title: d.title.trim(),
      address: d.address.trim(),
      amount: amount as number | null,
      propertyType: needsProperty ? d.propertyType : null,
      position: AUTO_POSITION[d.type] ?? (needsPosition ? d.position : null),
      landValue: isPurchase ? (landValue as number | null) : null,
      buildingValue: isPurchase ? (buildingValue as number | null) : null,
      salesStatus: isResale ? (d.salesStatus ?? "販売前") : null,
      renovationStatus: isResale ? (d.renovationStatus ?? null) : null,
      renovationDueDate: isResale && d.renovationStatus === "リフォーム中" ? (d.renovationDueDate ?? null) : null,
      sourceDealId: isResale ? (d.sourceDealId ?? null) : null,
      unitCount: isManagement ? (unitCount as number | null) : null,
      rooms: isManagement
        ? roomRows
            .map((x, i): Room => ({ roomNo: x.roomNo.trim(), rent: roomRents[i] as number | null }))
            .filter((x) => x.roomNo || x.rent !== null)
        : [],
      stageHistory: stageChanged
        ? [...d.stageHistory, { stage: d.stage, date: now, staffId: d.staffId }]
        : d.stageHistory,
      createdAt: d.createdAt || now,
      updatedAt: now,
    });
    const linked = await linkResaleFromPurchase(saved);
    if (linked) {
      router.push(`/deals?type=${encodeURIComponent("再販")}&linked=${linked.id}`);
      return;
    }
    router.push(
      isNew || !saved.customerId ? `/deals?type=${encodeURIComponent(saved.type)}` : `/customers/${saved.customerId}`,
    );
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      {errors.length > 0 && (
        <div className="error-box">
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}

      <label className="field">
        <span>
          {isResale ? (
            "顧客（買主。決まっていなければ空欄）"
          ) : (
            <>
              顧客 <span className="required">必須</span>
            </>
          )}
        </span>
        <select value={d.customerId} onChange={(e) => set("customerId", e.target.value)}>
          <option value="">{isResale ? "買主未定" : "選んでください"}</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {customerName(c)}（{c.inquiryType}）
            </option>
          ))}
        </select>
      </label>

      <div className="form-row">
        <label className="field">
          <span>
            種別 <span className="required">必須</span>
          </span>
          <select value={d.type} onChange={(e) => changeType(e.target.value as DealType)}>
            {DEAL_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>
            担当者 <span className="required">必須</span>
          </span>
          <select value={d.staffId} onChange={(e) => set("staffId", e.target.value)}>
            <option value="">選んでください</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>
          案件名 <span className="required">必須</span>
        </span>
        <input value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="例：中原区○○ マンション売却" />
      </label>

      <div className="form-row">
        <label className="field">
          <span>物件所在地</span>
          <input value={d.address} onChange={(e) => set("address", e.target.value)} />
        </label>
        <label className="field">
          <span>{isManagement ? "売上見込み額（月額・税抜）" : "金額（円）"}</span>
          <input
            inputMode="numeric"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder={isManagement ? "例：26,800" : (AMOUNT_HINT[d.type] ?? "査定額・価格・賃料など")}
          />
          {amountText && !Number.isNaN(amount) && (
            <span className="small muted">
              → {formatYen(amount)}
              {isManagement && amount !== null && `（年額 ${formatYen(amount * 12)}）`}
            </span>
          )}
          {isManagement && <span className="small muted">管理の案件は見込みだけで、売上には入りません</span>}
        </label>
      </div>

      {needsProperty && (
        <div className="form-row">
          <label className="field">
            <span>
              物件種別 <span className="required">必須</span>
            </span>
            <select
              value={d.propertyType ?? ""}
              onChange={(e) => set("propertyType", (e.target.value || null) as PropertyType | null)}
            >
              <option value="">選んでください</option>
              {PROPERTY_TYPES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          {needsPosition ? (
            <label className="field">
              <span>
                当社の立場 <span className="required">必須</span>
              </span>
              <select
                value={d.position ?? ""}
                onChange={(e) => set("position", (e.target.value || null) as Position | null)}
              >
                <option value="">選んでください</option>
                {positionOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="field">
              <span>当社の立場</span>
              <p className="fixed-value">
                {isPurchase ? "自社買取（KAERO購入）" : "自社再販（KAERO売却）"}
              </p>
            </div>
          )}
        </div>
      )}

      {isManagement && (
        <div className="rooms-box">
          <label className="field rooms-units">
            <span>戸数</span>
            <div className="unit-input">
              <input inputMode="numeric" value={unitText} onChange={(e) => setUnitText(e.target.value)} placeholder="例：8" />
              <span>戸</span>
            </div>
            {roomRows.length > 0 && unitCount !== null && !Number.isNaN(unitCount) && unitCount !== roomRows.length && (
              <span className="small text-danger">下の部屋の数（{roomRows.length}部屋）と合っていません</span>
            )}
          </label>
          <div className="field">
            <span>各部屋の賃料</span>
            {roomRows.length === 0 && <p className="small muted">まだ部屋はありません。</p>}
            {roomRows.map((x, i) => (
              <div key={i} className="room-row">
                <input
                  value={x.roomNo}
                  onChange={(e) => setRoom(i, { roomNo: e.target.value })}
                  placeholder="部屋番号"
                  aria-label={`${i + 1}行目の部屋番号`}
                />
                <div className="unit-input">
                  <input
                    inputMode="numeric"
                    value={x.rentText}
                    onChange={(e) => setRoom(i, { rentText: e.target.value })}
                    onBlur={() => {
                      const v = parseYen(x.rentText);
                      if (typeof v === "number" && !Number.isNaN(v)) setRoom(i, { rentText: v.toLocaleString("ja-JP") });
                    }}
                    placeholder="賃料"
                    aria-label={`${i + 1}行目の賃料`}
                  />
                  <span>円</span>
                </div>
                <button
                  type="button"
                  className="link-button small"
                  onClick={() => setRoomRows((prev) => prev.filter((_, j) => j !== i))}
                >
                  外す
                </button>
              </div>
            ))}
            <div className="room-foot">
              <button type="button" className="button secondary small" onClick={addRoom}>
                ＋ 部屋を追加
              </button>
              <span>
                賃料の合計 <strong>{formatYen(rentTotal)}</strong>（{roomRows.length}部屋）
              </span>
            </div>
          </div>
        </div>
      )}

      {isPurchase && (
        <div className="form-row">
          <label className="field">
            <span>土地の評価額</span>
            <input inputMode="numeric" value={landText} onChange={(e) => setLandText(e.target.value)} />
          </label>
          <label className="field">
            <span>建物の評価額</span>
            <input inputMode="numeric" value={buildingText} onChange={(e) => setBuildingText(e.target.value)} />
            <span className="small muted">再販の収支計算（消費税）に引き継ぎます</span>
          </label>
        </div>
      )}

      {isResale && (
        <>
          <label className="field">
            <span>もとになった仕入の案件</span>
            <select value={d.sourceDealId ?? ""} onChange={(e) => set("sourceDealId", e.target.value || null)}>
              <option value="">選んでいない</option>
              {purchaseDeals.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
            <span className="small muted">選ぶと、収支計算で仕入価格・評価額を引き継げます</span>
          </label>
          <div className="form-row">
            <label className="field">
              <span>販売状況</span>
              <select
                value={d.salesStatus ?? "販売前"}
                onChange={(e) => set("salesStatus", e.target.value as SalesStatus)}
              >
                {SALES_STATUSES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>リフォーム状況</span>
              <select
                value={d.renovationStatus ?? ""}
                onChange={(e) => set("renovationStatus", (e.target.value || null) as RenovationStatus | null)}
              >
                <option value="">なし・未定</option>
                {RENOVATION_STATUSES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {d.renovationStatus === "リフォーム中" && (
              <label className="field">
                <span>
                  完工予定日 <span className="required">必須</span>
                </span>
                <input
                  type="date"
                  value={d.renovationDueDate ?? ""}
                  onChange={(e) => set("renovationDueDate", e.target.value || null)}
                />
              </label>
            )}
          </div>
        </>
      )}

      <div className="form-row">
        <label className="field">
          <span>段階</span>
          <select value={d.stage} onChange={(e) => set("stage", e.target.value)}>
            {STAGES[d.type].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>状態</span>
          <select value={d.status} onChange={(e) => set("status", e.target.value as DealStatus)}>
            {DEAL_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="form-actions">
        <button type="button" className="button secondary" onClick={() => router.back()}>
          キャンセル
        </button>
        <button type="submit" className="button" disabled={saving}>
          {isNew ? "登録する" : "保存する"}
        </button>
      </div>
    </form>
  );
}

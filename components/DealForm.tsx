"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import { linkResaleFromPurchase } from "@/lib/resale-link";
import { formatYen, today } from "@/lib/format";
import { customerName, normalizeForSearch, parseYen } from "@/lib/helpers";
import { LEASING_RATES, RENEWAL_RATE, calcManagementPlan } from "@/lib/management";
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

type RoomRow = { roomNo: string; rentText: string; commonText: string };

/** ％の入力（小数可）。空は null、数字でなければ NaN */
function parseRate(text: string): number | null {
  const t = normalizeForSearch(text).replace(/[%％]/g, "").trim();
  if (t === "") return null;
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}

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

  // 管理の案件：戸数・各部屋の賃料・共益費・管理手数料・見込みの計算
  const isManagement = d.type === "管理";
  const yenText = (v: number | null | undefined) => (v == null ? "" : v.toLocaleString("ja-JP"));
  const [unitText, setUnitText] = useState(initial.unitCount == null ? "" : String(initial.unitCount));
  const [roomRows, setRoomRows] = useState<RoomRow[]>(() =>
    (initial.rooms ?? []).map((x) => ({ roomNo: x.roomNo, rentText: yenText(x.rent), commonText: yenText(x.commonFee) })),
  );
  const [feeRateText, setFeeRateText] = useState(initial.managementFeeRate == null ? "" : String(initial.managementFeeRate));
  const unitCount = parseYen(unitText);
  const roomRents = roomRows.map((x) => parseYen(x.rentText));
  const roomCommons = roomRows.map((x) => parseYen(x.commonText));
  const okNum = (v: number | null) => (typeof v === "number" && !Number.isNaN(v) ? v : null);
  const feeRate = parseRate(feeRateText);
  const roomsForCalc: Room[] = roomRows.map((x, i) => ({
    roomNo: x.roomNo,
    rent: okNum(roomRents[i]),
    commonFee: okNum(roomCommons[i]),
  }));
  const plan = calcManagementPlan(
    roomsForCalc,
    okNum(feeRate),
    Boolean(d.feeIncludesCommon),
    d.leasingRate ?? null,
  );
  // 部屋を入れていれば見込みは自動計算、まだなら手で入れる
  const autoPlan = isManagement && roomRows.length > 0;
  function setRoom(i: number, patch: Partial<RoomRow>) {
    setRoomRows((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  function addRoom() {
    setRoomRows((prev) => {
      const last = prev[prev.length - 1];
      return [...prev, { roomNo: "", rentText: last?.rentText ?? "", commonText: last?.commonText ?? "" }];
    });
  }
  function yenBlur(i: number, key: "rentText" | "commonText") {
    const v = parseYen(roomRows[i][key]);
    if (typeof v === "number" && !Number.isNaN(v)) setRoom(i, { [key]: v.toLocaleString("ja-JP") });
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
    if (isManagement && roomCommons.some((v) => typeof v === "number" && Number.isNaN(v)))
      errs.push("共益費は数字で入れてください。");
    if (isManagement && typeof feeRate === "number" && (Number.isNaN(feeRate) || feeRate > 100))
      errs.push("管理手数料は0〜100の数字（％）で入れてください。");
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
      amount: autoPlan ? plan.total : (amount as number | null),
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
        ? roomsForCalc
            .map((x): Room => ({ ...x, roomNo: x.roomNo.trim() }))
            .filter((x) => x.roomNo || x.rent !== null || x.commonFee !== null)
        : [],
      managementFeeRate: isManagement ? okNum(feeRate) : null,
      feeIncludesCommon: isManagement ? Boolean(d.feeIncludesCommon) : false,
      leasingRate: isManagement ? (d.leasingRate ?? null) : null,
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
        {isManagement ? (
          <div className="field">
            <label htmlFor="fee-rate">管理手数料（総賃料の○％）</label>
            <div className="unit-input fee-rate">
              <input
                id="fee-rate"
                inputMode="decimal"
                value={feeRateText}
                onChange={(e) => setFeeRateText(e.target.value)}
                placeholder="例：5"
              />
              <span>％</span>
            </div>
            <label className="checkbox small">
              <input
                type="checkbox"
                checked={Boolean(d.feeIncludesCommon)}
                onChange={(e) => set("feeIncludesCommon", e.target.checked)}
              />
              共益費も含めて計算する
            </label>
            {typeof feeRate === "number" && Number.isNaN(feeRate) ? (
              <span className="small text-danger">数字で入れてください</span>
            ) : (
              <span className="small muted">
                年間の管理手数料 <strong>{formatYen(plan.annualFee)}</strong>
              </span>
            )}
          </div>
        ) : (
          <label className="field">
            <span>金額（円）</span>
            <input
              inputMode="numeric"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              placeholder={AMOUNT_HINT[d.type] ?? "査定額・価格・賃料など"}
            />
            {amountText && !Number.isNaN(amount) && <span className="small muted">→ {formatYen(amount)}</span>}
          </label>
        )}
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
            <span>各部屋の賃料・共益費（月額）</span>
            {roomRows.length === 0 ? (
              <p className="small muted">まだ部屋はありません。</p>
            ) : (
              <div className="room-row room-head small muted" aria-hidden="true">
                <span>部屋</span>
                <span>賃料</span>
                <span>共益費</span>
                <span />
              </div>
            )}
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
                    onBlur={() => yenBlur(i, "rentText")}
                    placeholder="賃料"
                    aria-label={`${i + 1}行目の賃料`}
                  />
                  <span>円</span>
                </div>
                <div className="unit-input">
                  <input
                    inputMode="numeric"
                    value={x.commonText}
                    onChange={(e) => setRoom(i, { commonText: e.target.value })}
                    onBlur={() => yenBlur(i, "commonText")}
                    placeholder="共益費"
                    aria-label={`${i + 1}行目の共益費`}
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
                賃料の合計 <strong>{formatYen(plan.rentTotal)}</strong> ／ 共益費の合計{" "}
                <strong>{formatYen(plan.commonTotal)}</strong>（{roomRows.length}部屋）
              </span>
            </div>
          </div>
        </div>
      )}

      {isManagement && (
        <div className="plan-box">
          <h3>売上見込み額（年額・税抜）</h3>
          {autoPlan ? (
            <>
              <table className="plan-table">
                <tbody>
                  <tr>
                    <th>
                      管理手数料
                      <div className="small muted">
                        {formatYen(plan.feeBase)}（{d.feeIncludesCommon ? "賃料＋共益費" : "総賃料"}）× {okNum(feeRate) ?? 0}％ × 12か月
                      </div>
                    </th>
                    <td className="num">{formatYen(plan.annualFee)}</td>
                  </tr>
                  <tr>
                    <th>
                      新規募集時の手数料
                      <div className="small muted">総賃料 × 空室率 × 賃料1か月分。1つ選ぶと見込みに入ります</div>
                      <div className="leasing-options" role="radiogroup" aria-label="新規募集時の手数料">
                        {LEASING_RATES.map((rate) => (
                          <label key={rate} className={d.leasingRate === rate ? "leasing-option active" : "leasing-option"}>
                            <input
                              type="radio"
                              name="leasingRate"
                              checked={d.leasingRate === rate}
                              onChange={() => set("leasingRate", rate)}
                            />
                            空室率{rate}％<strong>{formatYen(plan.leasing[rate])}</strong>
                          </label>
                        ))}
                        <label className={!d.leasingRate ? "leasing-option active" : "leasing-option"}>
                          <input
                            type="radio"
                            name="leasingRate"
                            checked={!d.leasingRate}
                            onChange={() => set("leasingRate", null)}
                          />
                          入れない
                        </label>
                      </div>
                    </th>
                    <td className="num">{formatYen(plan.leasingSelected)}</td>
                  </tr>
                  <tr>
                    <th>
                      更新料
                      <div className="small muted">2年に1度・賃料1か月分 → 1年あたり総賃料の{RENEWAL_RATE}％</div>
                    </th>
                    <td className="num">{formatYen(plan.renewal)}</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <th>売上見込み額（年額）</th>
                    <td className="num">
                      <strong>{formatYen(plan.total)}</strong>
                      <div className="small muted">月あたり {formatYen(Math.floor(plan.total / 12))}</div>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </>
          ) : (
            <label className="field">
              <span className="small muted">部屋を入れると自動で計算します。まだなら年額を直接入れてください</span>
              <input
                inputMode="numeric"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                placeholder="例：1,000,000"
                aria-label="売上見込み額（年額）"
              />
              {amountText && !Number.isNaN(amount) && <span className="small muted">→ {formatYen(amount)}</span>}
            </label>
          )}
          <p className="small muted">管理の案件は見込みだけで、売上には入りません。</p>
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

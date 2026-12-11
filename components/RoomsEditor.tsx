"use client";

import { useState } from "react";
import { formatYen } from "@/lib/format";
import { parseYen } from "@/lib/helpers";
import type { Room } from "@/lib/types";

type RoomRow = { roomNo: string; rentText: string; commonText: string };

const yenText = (v: number | null | undefined) => (v == null ? "" : v.toLocaleString("ja-JP"));
const okNum = (v: number | null) => (typeof v === "number" && !Number.isNaN(v) ? v : null);

/** 戸数・各部屋の賃料・共益費の入力（管理の案件と管理物件で共通） */
export function useRooms(initialRooms: Room[] | undefined, initialUnitCount: number | null | undefined) {
  const [unitText, setUnitText] = useState(initialUnitCount == null ? "" : String(initialUnitCount));
  const [rows, setRows] = useState<RoomRow[]>(() =>
    (initialRooms ?? []).map((x) => ({ roomNo: x.roomNo, rentText: yenText(x.rent), commonText: yenText(x.commonFee) })),
  );
  const unitCount = parseYen(unitText);
  const rents = rows.map((x) => parseYen(x.rentText));
  const commons = rows.map((x) => parseYen(x.commonText));
  /** 計算に使う部屋（数字でない欄は空として扱う） */
  const rooms: Room[] = rows.map((x, i) => ({ roomNo: x.roomNo, rent: okNum(rents[i]), commonFee: okNum(commons[i]) }));
  return {
    unitText,
    setUnitText,
    rows,
    setRows,
    unitCount,
    rooms,
    rentTotal: rooms.reduce((a, r) => a + (r.rent ?? 0), 0),
    commonTotal: rooms.reduce((a, r) => a + (r.commonFee ?? 0), 0),
    /** 入力のまちがい */
    errors(): string[] {
      const errs: string[] = [];
      if (Number.isNaN(unitCount)) errs.push("戸数は数字で入れてください。");
      if (rents.some((v) => Number.isNaN(v))) errs.push("賃料は数字で入れてください。");
      if (commons.some((v) => Number.isNaN(v))) errs.push("共益費は数字で入れてください。");
      return errs;
    },
    /** 保存する形（空の行は捨てる） */
    toRooms(): Room[] {
      return rooms
        .map((x) => ({ ...x, roomNo: x.roomNo.trim() }))
        .filter((x) => x.roomNo || x.rent !== null || x.commonFee !== null);
    },
  };
}

export type RoomsState = ReturnType<typeof useRooms>;

export default function RoomsEditor({ state }: { state: RoomsState }) {
  const { rows, setRows, unitText, setUnitText, unitCount } = state;

  function setRoom(i: number, patch: Partial<RoomRow>) {
    setRows((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  function addRoom() {
    setRows((prev) => {
      const last = prev[prev.length - 1];
      return [...prev, { roomNo: "", rentText: last?.rentText ?? "", commonText: last?.commonText ?? "" }];
    });
  }
  function yenBlur(i: number, key: "rentText" | "commonText") {
    const v = parseYen(rows[i][key]);
    if (typeof v === "number" && !Number.isNaN(v)) setRoom(i, { [key]: v.toLocaleString("ja-JP") });
  }

  return (
    <div className="rooms-box">
      <label className="field rooms-units">
        <span>戸数</span>
        <div className="unit-input">
          <input inputMode="numeric" value={unitText} onChange={(e) => setUnitText(e.target.value)} placeholder="例：8" />
          <span>戸</span>
        </div>
        {rows.length > 0 && unitCount !== null && !Number.isNaN(unitCount) && unitCount !== rows.length && (
          <span className="small text-danger">下の部屋の数（{rows.length}部屋）と合っていません</span>
        )}
      </label>
      <div className="field">
        <span>各部屋の賃料・共益費（月額）</span>
        {rows.length === 0 ? (
          <p className="small muted">まだ部屋はありません。</p>
        ) : (
          <div className="room-row room-head small muted" aria-hidden="true">
            <span>部屋</span>
            <span>賃料</span>
            <span>共益費</span>
            <span />
          </div>
        )}
        {rows.map((x, i) => (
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
            <button type="button" className="link-button small" onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}>
              外す
            </button>
          </div>
        ))}
        <div className="room-foot">
          <button type="button" className="button secondary small" onClick={addRoom}>
            ＋ 部屋を追加
          </button>
          <span>
            賃料の合計 <strong>{formatYen(state.rentTotal)}</strong> ／ 共益費の合計{" "}
            <strong>{formatYen(state.commonTotal)}</strong>（{rows.length}部屋）
          </span>
        </div>
      </div>
    </div>
  );
}

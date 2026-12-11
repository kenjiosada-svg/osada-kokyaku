"use client";

import type { Staff } from "@/lib/types";

/** 「使っている人」を選ぶ欄（このブラウザに記憶する。Googleログインを入れたら自動で切り替える） */
export default function CurrentUserPicker({
  staff,
  value,
  onChange,
}: {
  staff: Staff[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="card current-user">
      <label className="field">
        <span>使っている人</span>
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">選んでください</option>
          {staff
            .filter((s) => s.active || s.id === value)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </label>
      <p className="small muted">このブラウザに記憶します。のちほどGoogleログインを入れたら、ログインした人に自動で切り替わります。</p>
    </div>
  );
}

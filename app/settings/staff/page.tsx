"use client";

import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import type { Staff } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export default function StaffSettingsPage() {
  const { data: staff, reload } = useLoad(() => getDataStore().listStaff(), []);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  function duplicated(name: string, exceptId?: string) {
    return staff?.some((s) => s.name === name && s.id !== exceptId) ?? false;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return setError("名前を入れてください。");
    if (duplicated(name)) return setError(`「${name}」はすでに登録されています。`);
    setError("");
    await getDataStore().saveStaff({ id: newId("st"), name, active: true });
    setNewName("");
    reload();
  }

  async function rename(s: Staff) {
    const name = editingName.trim();
    if (!name) return setError("名前を入れてください。");
    if (duplicated(name, s.id)) return setError(`「${name}」はすでに登録されています。`);
    setError("");
    await getDataStore().saveStaff({ ...s, name });
    setEditingId(null);
    reload();
  }

  async function toggleActive(s: Staff) {
    if (s.active && (staff?.filter((x) => x.active).length ?? 0) <= 1) {
      return setError("使用中の担当者が1人もいなくなるため、停止できません。");
    }
    setError("");
    await getDataStore().saveStaff({ ...s, active: !s.active });
    reload();
  }

  return (
    <section>
      <h1>担当者の設定</h1>
      <p className="muted small">
        担当者は削除せず「使用停止」にします。使用停止にすると選択肢に出なくなりますが、過去の顧客・案件には名前が残ります。
      </p>

      <form className="card inline-form" onSubmit={add}>
        <label className="field field-wide">
          <span>担当者を追加</span>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例：山本" />
        </label>
        <button type="submit" className="button">
          追加
        </button>
      </form>
      {error && <p className="text-danger">{error}</p>}

      {!staff ? (
        <p className="muted">読み込み中…</p>
      ) : (
        <ul className="card plain-list staff-list">
          {staff.map((s) => (
            <li key={s.id} className={s.active ? "" : "inactive"}>
              {editingId === s.id ? (
                <>
                  <input
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    aria-label="担当者の名前"
                    autoFocus
                  />
                  <div className="button-row">
                    <button type="button" className="button small" onClick={() => rename(s)}>
                      保存
                    </button>
                    <button type="button" className="button secondary small" onClick={() => setEditingId(null)}>
                      やめる
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="staff-name">
                    {s.name}
                    {!s.active && <span className="badge muted-badge">使用停止</span>}
                  </span>
                  <div className="button-row">
                    <button
                      type="button"
                      className="button secondary small"
                      onClick={() => {
                        setEditingId(s.id);
                        setEditingName(s.name);
                      }}
                    >
                      名前を変える
                    </button>
                    <button type="button" className="button secondary small" onClick={() => toggleActive(s)}>
                      {s.active ? "使用停止にする" : "使用を再開する"}
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";

import { useState } from "react";
import { useCurrentStaffId } from "@/lib/current-user";
import { getDataStore, newId } from "@/lib/data-store";
import type { Staff, StaffUsage } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

/** 削除の確認中の状態 */
interface Deleting {
  staff: Staff;
  usage: StaffUsage;
  successorId: string;
}

export default function StaffSettingsPage() {
  const { data: all, reload } = useLoad(() => getDataStore().listStaff(), []);
  const [me, setMe] = useCurrentStaffId();
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [deleting, setDeleting] = useState<Deleting | null>(null);

  // 削除した担当者は出さない（記録には名前が残る）
  const staff = all?.filter((s) => !s.deleted) ?? null;

  function duplicated(name: string, exceptId?: string) {
    return staff?.some((s) => s.name === name && s.id !== exceptId) ?? false;
  }

  function show(msg: string) {
    setError("");
    setMessage(msg);
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    setMessage("");
    if (!name) return setError("名前を入れてください。");
    if (duplicated(name)) return setError(`「${name}」はすでに登録されています。`);
    await getDataStore().saveStaff({ id: newId("st"), name, active: true });
    setNewName("");
    show(`「${name}」を追加しました。顧客・案件・売上・日報などの担当者の選択肢に出ます。`);
    reload();
  }

  async function rename(s: Staff) {
    const name = editingName.trim();
    setMessage("");
    if (!name) return setError("名前を入れてください。");
    if (duplicated(name, s.id)) return setError(`「${name}」はすでに登録されています。`);
    await getDataStore().saveStaff({ ...s, name });
    setEditingId(null);
    show(`「${s.name}」を「${name}」に変えました。これまでの顧客・案件・売上・日報の表示もすべて新しい名前になります。`);
    reload();
  }

  async function toggleActive(s: Staff) {
    setMessage("");
    if (s.active && (staff?.filter((x) => x.active).length ?? 0) <= 1) {
      return setError("使用中の担当者が1人もいなくなるため、停止できません。");
    }
    await getDataStore().saveStaff({ ...s, active: !s.active });
    show(s.active ? `「${s.name}」を使用停止にしました。` : `「${s.name}」の使用を再開しました。`);
    reload();
  }

  async function startDelete(s: Staff) {
    setMessage("");
    if (s.active && (staff?.filter((x) => x.active).length ?? 0) <= 1) {
      return setError("使用中の担当者が1人もいなくなるため、削除できません。");
    }
    setError("");
    const usage = await getDataStore().staffUsage(s.id);
    const first = staff?.find((x) => x.active && x.id !== s.id);
    setDeleting({ staff: s, usage, successorId: first?.id ?? "" });
  }

  async function confirmDelete() {
    if (!deleting) return;
    const { staff: s, usage, successorId } = deleting;
    const handover = usage.customers + usage.activeDeals + usage.managedProperties;
    if (handover > 0 && !successorId) return setError("引き継ぐ担当者を選んでください。");
    await getDataStore().deleteStaff(s.id, handover > 0 ? successorId : null);
    // このブラウザの「使っている人」が削除した人なら、選び直してもらう
    if (me === s.id) setMe("");
    const to = all?.find((x) => x.id === successorId)?.name;
    setDeleting(null);
    show(
      handover > 0
        ? `「${s.name}」を削除し、担当を「${to}」に引き継ぎました。`
        : `「${s.name}」を削除しました。`,
    );
    reload();
  }

  return (
    <section>
      <h1>担当者の設定</h1>
      <p className="muted small">
        ここで追加・名前の変更・使用停止・削除をすると、顧客・案件・売上・日報など、すべての画面に反映されます。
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
      {message && <p className="text-ok">{message}</p>}

      {deleting && (
        <DeletePanel
          deleting={deleting}
          candidates={staff?.filter((x) => x.active && x.id !== deleting.staff.id) ?? []}
          onChange={(successorId) => setDeleting({ ...deleting, successorId })}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}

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
                        setMessage("");
                      }}
                    >
                      名前を変える
                    </button>
                    <button type="button" className="button secondary small" onClick={() => toggleActive(s)}>
                      {s.active ? "使用停止にする" : "使用を再開する"}
                    </button>
                    <button
                      type="button"
                      className="button danger small"
                      onClick={() => startDelete(s)}
                      disabled={deleting !== null}
                    >
                      削除する
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="card small muted">
        <p>
          <strong>使用停止</strong>：選択肢に出なくなります。あとで「使用を再開する」で元に戻せます（休職中などに）。
        </p>
        <p>
          <strong>削除</strong>：設定と選択肢から消えます。担当している顧客・進行中の案件・管理中の管理物件は、選んだ人に引き継ぎます。
          売上の按分・紹介料・日報・対応履歴などの記録は、書き換えずに名前を残します（元に戻せません）。
        </p>
      </div>
    </section>
  );
}

function DeletePanel({
  deleting,
  candidates,
  onChange,
  onCancel,
  onConfirm,
}: {
  deleting: Deleting;
  candidates: Staff[];
  onChange: (successorId: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { staff: s, usage, successorId } = deleting;
  const handover: [string, number][] = (
    [
      ["担当している顧客", usage.customers],
      ["担当している進行中の案件", usage.activeDeals],
      ["担当している管理中の管理物件", usage.managedProperties],
    ] as [string, number][]
  ).filter(([, n]) => n > 0);
  const records: [string, number][] = (
    [
      ["完了・中止の案件／段階を進めた記録", usage.closedDeals],
      ["売上の按分・収支", usage.sales],
      ["紹介料（月別）", usage.referrals],
      ["日報", usage.reports],
      ["対応履歴・書類チェックなど", usage.contactLogs],
    ] as [string, number][]
  ).filter(([, n]) => n > 0);

  return (
    <div className="card delete-panel" role="dialog" aria-label={`${s.name}さんの削除`}>
      <h2>「{s.name}」を削除しますか？</h2>
      {handover.length > 0 ? (
        <>
          <p>次の担当を引き継ぎます。</p>
          <ul>
            {handover.map(([label, n]) => (
              <li key={label}>
                {label}：{n}件
              </li>
            ))}
          </ul>
          <label className="field">
            <span>
              引き継ぐ担当者 <span className="required">必須</span>
            </span>
            <select value={successorId} onChange={(e) => onChange(e.target.value)}>
              <option value="">選んでください</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <p>担当している顧客・進行中の案件・管理物件はありません。</p>
      )}
      {records.length > 0 ? (
        <>
          <p>次の記録は書き換えず、「{s.name}」の名前のまま残します。</p>
          <ul>
            {records.map(([label, n]) => (
              <li key={label}>
                {label}：{n}件
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>記録もないため、データから完全に消します。</p>
      )}
      <p className="text-danger small">削除すると元に戻せません。しばらく休むだけなら「使用停止」にしてください。</p>
      <div className="form-actions">
        <button type="button" className="button secondary" onClick={onCancel}>
          やめる
        </button>
        <button type="button" className="button danger" onClick={onConfirm}>
          削除する
        </button>
      </div>
    </div>
  );
}

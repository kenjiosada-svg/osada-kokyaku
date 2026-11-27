"use client";

import { getDataStore } from "@/lib/data-store";

export default function ResetDataButton() {
  async function handleClick() {
    if (!window.confirm("入力した内容をすべて消して、ダミーデータの状態に戻します。よろしいですか？")) return;
    await getDataStore().resetToDummy();
    window.location.reload();
  }
  return (
    <button type="button" className="button secondary small" onClick={handleClick}>
      ダミーデータに戻す
    </button>
  );
}

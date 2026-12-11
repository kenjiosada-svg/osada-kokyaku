"use client";

import { useEffect, useState } from "react";

/**
 * 「使っている人」（このブラウザに記憶する）。
 * Googleログインを入れたら、ログインした人の担当者IDを返すように置き換える。
 */
const KEY = "kaero-current-staff";
const EVENT = "kaero-current-staff-change";

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function useCurrentStaffId(): [string | null, (id: string) => void] {
  // null：まだ読み込んでいない、""：選んでいない
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    setId(read());
    const onChange = () => setId(read());
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  function set(next: string) {
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // 保存できない環境では、画面を開いている間だけ覚える
    }
    setId(next);
    window.dispatchEvent(new Event(EVENT));
  }
  return [id, set];
}

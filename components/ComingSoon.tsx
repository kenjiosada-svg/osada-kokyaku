"use client";

import { useEffect, useState } from "react";

/** まだ作っていない画面に出す仮の表示 */
export default function ComingSoon({
  title,
  step,
  loadSummary,
}: {
  title: string;
  step: string;
  loadSummary: () => Promise<string>;
}) {
  const [summary, setSummary] = useState("読み込み中…");
  useEffect(() => {
    loadSummary().then(setSummary);
  }, [loadSummary]);

  return (
    <section>
      <h1>{title}</h1>
      <div className="card">
        <p>この画面は準備中です（{step}で作ります）。</p>
        <p className="muted">{summary}</p>
      </div>
    </section>
  );
}

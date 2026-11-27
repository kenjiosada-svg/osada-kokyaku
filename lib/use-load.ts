"use client";

import { useCallback, useEffect, useState } from "react";

/** データ係からの読み込みをまとめるフック。reload() で読み直せる */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps);
  const reload = useCallback(() => {
    load().then(setData);
  }, [load]);
  useEffect(() => {
    let alive = true;
    load().then((d) => {
      if (alive) setData(d);
    });
    return () => {
      alive = false;
    };
  }, [load]);
  return { data, reload };
}

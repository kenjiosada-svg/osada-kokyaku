"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import CurrentUserPicker from "@/components/CurrentUserPicker";
import ReportForm from "@/components/ReportForm";
import { useCurrentStaffId } from "@/lib/current-user";
import { getDataStore } from "@/lib/data-store";
import { today } from "@/lib/format";
import { staffName } from "@/lib/helpers";
import { useLoad } from "@/lib/use-load";

function NewReport() {
  const router = useRouter();
  const date = useSearchParams().get("date") ?? today();
  const [me, setMe] = useCurrentStaffId();
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [staff, reports] = await Promise.all([store.listStaff(), store.listDailyReports()]);
    return { staff, reports };
  }, []);

  // その日の日報がすでにあれば、新規ではなくその日報の編集を開く
  const existing = data && me ? data.reports.find((r) => r.staffId === me && r.date === date) : undefined;
  useEffect(() => {
    if (existing) router.replace(`/reports/${existing.id}/edit`);
  }, [existing, router]);

  if (!data || me === null) return <p className="muted">読み込み中…</p>;

  return (
    <section>
      <div className="page-head">
        <h1>日報を書く</h1>
        <Link href="/reports" className="button secondary">
          日報の一覧へ
        </Link>
      </div>
      <CurrentUserPicker staff={data.staff} value={me} onChange={setMe} />
      {!me ? (
        <div className="card">上の「使っている人」で、自分の名前を選んでください。</div>
      ) : existing ? (
        <p className="muted">この日の日報を開いています…</p>
      ) : (
        <ReportForm
          key={me}
          staffId={me}
          staffName={staffName(data.staff, me)}
          initial={null}
          reports={data.reports.filter((r) => r.staffId === me)}
          startDate={date}
        />
      )}
    </section>
  );
}

export default function NewReportPage() {
  return (
    <Suspense fallback={<p className="muted">読み込み中…</p>}>
      <NewReport />
    </Suspense>
  );
}

"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import CurrentUserPicker from "@/components/CurrentUserPicker";
import ReportForm, { ReportView } from "@/components/ReportForm";
import { useCurrentStaffId } from "@/lib/current-user";
import { getDataStore } from "@/lib/data-store";
import { staffName } from "@/lib/helpers";
import { useLoad } from "@/lib/use-load";

function EditReport() {
  const { id } = useParams<{ id: string }>();
  const saved = useSearchParams().get("saved") === "1";
  const [me, setMe] = useCurrentStaffId();
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [staff, report] = await Promise.all([store.listStaff(), store.getDailyReport(id)]);
    const reports = report ? await store.listDailyReports(report.staffId) : [];
    return { staff, report, reports };
  }, [id]);

  if (!data || me === null) return <p className="muted">読み込み中…</p>;
  const { report } = data;
  if (!report) {
    return (
      <section>
        <h1>日報が見つかりません</h1>
        <Link href="/reports">日報の一覧へ</Link>
      </section>
    );
  }
  const mine = me === report.staffId;

  return (
    <section>
      <div className="page-head">
        <h1>{mine ? "日報を直す" : "日報を見る"}</h1>
        <div className="button-row">
          <Link href="/reports" className="button secondary">
            日報の一覧へ
          </Link>
          {me && (
            <Link href="/reports/new" className="button secondary">
              今日の日報を書く
            </Link>
          )}
        </div>
      </div>
      <CurrentUserPicker staff={data.staff} value={me} onChange={setMe} />
      {mine ? (
        <ReportForm
          staffId={report.staffId}
          staffName={staffName(data.staff, report.staffId)}
          initial={report}
          reports={data.reports}
          savedMessage={saved ? "日報を保存しました。" : undefined}
        />
      ) : (
        <ReportView report={report} staffName={staffName(data.staff, report.staffId)} />
      )}
    </section>
  );
}

export default function EditReportPage() {
  return (
    <Suspense fallback={<p className="muted">読み込み中…</p>}>
      <EditReport />
    </Suspense>
  );
}

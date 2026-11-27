"use client";

import ComingSoon from "@/components/ComingSoon";
import { getDataStore } from "@/lib/data-store";

async function loadSummary() {
  const staff = await getDataStore().listStaff();
  return `現在の担当者：${staff.map((s) => s.name).join("、")}`;
}

export default function StaffSettingsPage() {
  return <ComingSoon title="担当者の設定" step="順番5" loadSummary={loadSummary} />;
}

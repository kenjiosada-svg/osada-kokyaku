import Link from "next/link";

export default function NotFound() {
  return (
    <section>
      <h1>ページが見つかりません</h1>
      <p>
        <Link href="/customers">顧客一覧へ戻る</Link>
      </p>
    </section>
  );
}

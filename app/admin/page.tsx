import type { Metadata } from "next";

const adminUrl = "https://bassic-admin.vercel.app/";

export const metadata: Metadata = {
  title: "管理画面へ移動します | Bassic.",
  robots: { index: false, follow: false }
};

export default function AdminPortalPage() {
  return (
    <main className="admin-portal admin-login-portal">
      <meta httpEquiv="refresh" content={`0;url=${adminUrl}`} />
      <section className="admin-gate-panel">
        <p className="admin-kicker">Bassic. Admin</p>
        <h1>管理画面へ移動します</h1>
        <p className="admin-gate-copy">自動で移動しない場合は、下のリンクからお進みください。</p>
        <a className="admin-button primary" href={adminUrl} referrerPolicy="no-referrer">管理画面を開く</a>
      </section>
    </main>
  );
}

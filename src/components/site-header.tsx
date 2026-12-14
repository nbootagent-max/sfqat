import Link from "next/link";
import { getSession } from "@/lib/auth";

export async function SiteHeader() {
  const user = await getSession();
  return (
    <header className="topbar">
      <div className="container nav">
        <Link href="/" className="logo">صفقات<span className="brand-en">SAFQAT</span></Link>
        <nav className="navlinks" aria-label="التنقل الرئيسي">
          <Link href="/deals">كل الصفقات</Link>
          <Link href="/#how">كيف تعمل المنصة</Link>
          {user && <Link href="/notifications">الإشعارات</Link>}
        </nav>
        <div className="nav-actions">
          {user ? (
            <>
              {user.role === "ADMIN" && <Link className="btn secondary" href="/admin">لوحة الإدارة</Link>}
              <Link className="btn secondary" href="/account">حسابي</Link>
            </>
          ) : (
            <>
              <Link className="btn secondary" href="/login">دخول</Link>
              <Link className="btn" href="/register">إنشاء حساب</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

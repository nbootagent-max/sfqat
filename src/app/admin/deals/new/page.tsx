import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { SiteHeader } from "@/components/site-header";
import { CreateDealForm } from "@/components/create-deal-form";

export default async function AdminNewDealPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/account");
  return (
    <>
      <SiteHeader />
      <main className="container" style={{ padding: "35px 0 70px" }}>
        <span className="eyebrow">إدارة المنصة</span>
        <h1>إضافة صفقة جديدة</h1>
        <p className="muted">أنشئ صفقة بصفتك مدير المنصة. تُحفظ كمسودة أولاً ثم يمكنك نشرها من إدارة الصفقات.</p>
        <CreateDealForm redirectTo="/admin/deals" />
      </main>
    </>
  );
}

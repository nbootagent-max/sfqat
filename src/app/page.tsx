export const dynamic = "force-dynamic";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

const money = (value: unknown) => new Intl.NumberFormat("ar-SA", { style: "currency", currency: "SAR", maximumFractionDigits: 2 }).format(Number(value));

export default async function HomePage() {
  const deals = await prisma.deal.findMany({
    where: { status: "ACTIVE", startsAt: { lte: new Date() }, endsAt: { gt: new Date() } },
    orderBy: { endsAt: "asc" },
    take: 6,
    select: { id: true, title: true, slug: true, description: true, imageUrl: true, dealPrice: true, originalPrice: true, targetQuantity: true, joinedQuantity: true, reservedQuantity: true, unit: true }
  }).catch(() => []);

  return <main>
    <header className="topbar"><div className="container nav">
      <Link href="/" className="logo">صفقات</Link>
      <nav className="navlinks"><a href="#deals">الصفقات الحالية</a><a href="#how">كيف تعمل المنصة</a><a href="#about">عن صفقات</a></nav>
      <Link className="btn" href="#deals">استكشف الصفقات</Link>
    </div></header>
    <section className="hero"><div className="container hero-grid">
      <div><span className="eyebrow">سعر أفضل عندما نشتري معاً</span><h1>اجتمعوا على الكمية،<br/>واكسبوا سعرًا أفضل.</h1>
        <p>منصة صفقات تجمع الأفراد والمنشآت لشراء المواد الغذائية بكميات أكبر وأسعار أوفر. انضم إلى الصفقة وتابع اكتمال الكمية بكل وضوح.</p>
        <a className="btn" href="#deals">اكتشف الصفقات المتاحة</a>
      </div>
      <div className="hero-panel"><span className="eyebrow">فكرة صفقات ببساطة</span>
        <div className="hero-stat"><span>تصفح المنتجات</span><b>01</b></div>
        <div className="hero-stat"><span>انضم إلى المجموعة</span><b>02</b></div>
        <div className="hero-stat"><span>اكتملت الكمية؟ أكمل الدفع</span><b>03</b></div>
        <p className="muted">لا يتم طلب السداد النهائي إلا بعد اكتمال الكمية المستهدفة للصفقة.</p>
      </div>
    </div></section>
    <section className="section container" id="deals">
      <div className="section-head"><div><span className="eyebrow">فرص الشراء الجماعي</span><h2>الصفقات المتاحة الآن</h2><p className="muted">تابع الكمية المتبقية وانضم قبل انتهاء الوقت.</p></div></div>
      {deals.length ? <div className="deal-grid">{deals.map(deal => {
        const progress = Math.min(100, Math.round(deal.joinedQuantity / deal.targetQuantity * 100));
        return <article className="deal-card" key={deal.id}>
          <div className="deal-art">{deal.imageUrl ? <img src={deal.imageUrl} alt={deal.title} style={{width:"100%",height:"100%",objectFit:"cover"}}/> : "🛒"}</div>
          <div className="deal-body"><h3>{deal.title}</h3><p className="muted">{deal.description}</p>
            <div><span className="price">{money(deal.dealPrice)}</span><span className="old-price">{money(deal.originalPrice)}</span><small> / {deal.unit}</small></div>
            <div className="progress"><span style={{width:progress+"%"}}/></div>
            <div className="deal-meta"><span>{progress}% مكتمل</span><span>{Math.max(0,deal.targetQuantity-deal.joinedQuantity-deal.reservedQuantity)} {deal.unit} متبقية</span></div>
            <Link className="btn" style={{width:"100%",marginTop:16}} href={"/deals/"+deal.slug}>عرض الصفقة</Link>
          </div>
        </article>;
      })}</div> : <div className="empty"><h3>نعمل على تجهيز أولى الصفقات</h3><p className="muted">ستظهر هنا الصفقات النشطة فور نشرها من إدارة المنصة.</p></div>}
    </section>
    <section className="section container" id="how"><div className="section-head"><div><span className="eyebrow">خطوات واضحة</span><h2>كيف تعمل صفقات؟</h2></div></div>
      <div className="steps"><div className="step"><b>١</b><h3>اختر الصفقة</h3><p className="muted">اطلع على تفاصيل المنتج والسعر والكمية المطلوبة والوقت المتبقي.</p></div>
      <div className="step"><b>٢</b><h3>انضم للمجموعة</h3><p className="muted">حدد الكمية التي ترغب بها وساهم في الوصول إلى الهدف الجماعي.</p></div>
      <div className="step"><b>٣</b><h3>أكمل الدفع بعد الاكتمال</h3><p className="muted">عند اكتمال الكمية تصلك مطالبة الدفع. وإذا لم تكتمل، تُلغى الصفقة.</p></div></div>
    </section>
    <footer className="footer" id="about"><div className="container footer-row"><div><b style={{fontSize:24}}>صفقات</b><p>قوة الشراء الجماعي في مكان واحد.</p><div style={{display:"flex",gap:16,fontSize:13}}><Link href="/terms">الشروط والأحكام</Link><Link href="/privacy">سياسة الخصوصية</Link></div></div><span>© {new Date().getFullYear()} صفقات</span></div></footer>
  </main>;
}

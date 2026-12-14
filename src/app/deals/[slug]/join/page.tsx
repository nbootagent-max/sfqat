import Link from "next/link";
import {notFound} from "next/navigation";
import {prisma} from "@/lib/prisma";
import {SiteHeader} from "@/components/site-header";
import {JoinForm} from "@/components/join-form";
const money=(v:unknown)=>new Intl.NumberFormat("ar-SA",{style:"currency",currency:"SAR"}).format(Number(v));
export default async function JoinDeal({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const d=await prisma.deal.findUnique({where:{slug},select:{title:true,slug:true,dealPrice:true,depositRate:true,targetQuantity:true,joinedQuantity:true,reservedQuantity:true,minimumOrder:true,unit:true,status:true}}).catch(()=>null);if(!d)notFound();
 const max=Math.max(0,d.targetQuantity-d.joinedQuantity-d.reservedQuantity);const vat=await prisma.platformSetting.findUnique({where:{key:"VAT_RATE"}});const rate=Math.max(0,Math.min(1,Number(vat?.value??"0")));const depositPerUnit=Number(d.dealPrice)*Number(d.depositRate);
 return <><SiteHeader/><main className="container auth-wrap"><section className="auth-card wide"><span className="eyebrow">تأكيد المشاركة</span><h1>انضم إلى الصفقة</h1><p className="muted">{d.title}</p>
 <div className="panel"><div className="price-line"><span>سعر الوحدة</span><b>{money(d.dealPrice)}</b></div><div className="price-line"><span>نسبة العربون المسترد</span><b>{(Number(d.depositRate)*100).toFixed(1)}%</b></div><div className="price-line"><span>العربون لكل وحدة</span><b>{money(depositPerUnit)}</b></div><div className="price-line"><span>الضريبة النهائية ({(rate*100).toFixed(2)}%)</span><b>{money(Number(d.dealPrice)*rate)}</b></div><div className="price-line"><span>الكمية المتاحة</span><b>{max} {d.unit}</b></div></div>
 {d.status==="ACTIVE"&&max>=d.minimumOrder?<JoinForm slug={d.slug} max={max} minimum={d.minimumOrder} unitPrice={Number(d.dealPrice)} depositRate={Number(d.depositRate)}/>:<div className="notice">الصفقة غير متاحة للانضمام حالياً.</div>}
 <p className="center muted"><Link href={"/deals/"+d.slug}>العودة إلى تفاصيل الصفقة</Link></p></section></main></>;
}

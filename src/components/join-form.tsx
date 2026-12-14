"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
export function JoinForm({slug,max,minimum=1,unitPrice,depositRate}:{slug:string;max:number;minimum?:number;unitPrice:number;depositRate:number}){
 const [quantity,setQuantity]=useState(String(minimum));const [agree,setAgree]=useState(false);const [file,setFile]=useState<File|null>(null);const [participationId,setParticipationId]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);const router=useRouter();
 const deposit=(Math.max(0,Number(quantity)||0)*unitPrice*depositRate);
 async function submit(e:React.FormEvent){e.preventDefault();setError("");if(!agree){setError("يرجى الموافقة على شروط الصفقة وسياسة العربون.");return;}if(!participationId&&!file){setError("أرفق إيصال تحويل العربون.");return;}setBusy(true);
  try{
   let id=participationId;
   if(!id){const r=await fetch("/api/deals/"+encodeURIComponent(slug)+"/join",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({quantity:Number(quantity)})});const d=await r.json();if(r.status===401){router.push("/login?next="+encodeURIComponent("/deals/"+slug+"/join"));return;}if(!r.ok)throw new Error(d.error??"تعذر إنشاء المشاركة.");id=d.participationId;setParticipationId(id);}
   const data=new FormData();data.set("receipt",file as File);const upload=await fetch("/api/participations/"+encodeURIComponent(id)+"/deposit-receipt",{method:"POST",body:data});const result=await upload.json();if(!upload.ok)throw new Error(result.error??"تعذر رفع إيصال العربون.");
   router.push("/account/participations?deposit=sent");router.refresh();
  }catch(err){setError(err instanceof Error?err.message:"حدث خطأ غير متوقع.");}finally{setBusy(false);}
 }
 return <form onSubmit={submit}>
  <label>الكمية التي ترغب بالانضمام بها</label><input type="number" min={minimum} max={max} value={quantity} disabled={!!participationId} onChange={e=>setQuantity(e.target.value)} required/>
  <div className="panel"><div className="price-line"><span>قيمة المنتجات</span><b>{(Math.max(0,Number(quantity)||0)*unitPrice).toLocaleString("ar-SA",{style:"currency",currency:"SAR"})}</b></div><div className="price-line"><span>نسبة العربون المسترد</span><b>{(depositRate*100).toFixed(1)}%</b></div><div className="price-line total"><span>العربون المطلوب الآن</span><b>{deposit.toLocaleString("ar-SA",{style:"currency",currency:"SAR"})}</b></div><p className="muted">العربون يُخصم بالكامل من قيمة مشترياتك عند اكتمال الصفقة. إذا أُلغيت الصفقة لعدم اكتمال الكمية، يصبح العربون مستحق الاسترداد.</p></div>
  <label>إيصال تحويل العربون (JPG أو PNG أو PDF، بحد أقصى 5MB)</label><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>setFile(e.target.files?.[0]??null)} required={!participationId}/>
  <label className="checkline"><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/> أوافق على شروط الصفقة وسياسة العربون والاسترداد.</label>
  {error&&<p role="alert" style={{color:"#b42318"}}>{error}</p>}
  <button className="btn" style={{width:"100%"}} disabled={busy||max<minimum}>{busy?"جارٍ إرسال طلبك…":participationId?"إعادة محاولة رفع الإيصال":"تأكيد المشاركة ورفع إيصال العربون"}</button>
 </form>;
}

"use client";import {useRouter} from "next/navigation";
export function LogoutButton(){const router=useRouter();return <button className="btn secondary" onClick={async()=>{await fetch("/api/auth/logout",{method:"POST"});router.push("/");router.refresh();}}>تسجيل الخروج</button>}

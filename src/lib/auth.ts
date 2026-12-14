import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
const COOKIE = "safqat_session";
const secret = () => {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  return new TextEncoder().encode(value);
};
export type SessionUser = { id: string; name: string; email: string; role: "CUSTOMER"|"MERCHANT"|"SUPPLIER"|"ADMIN" };
export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ name: user.name, email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt()
    .setExpirationTime("7d").sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60*60*24*7 });
}
export async function destroySession() { const jar=await cookies(); jar.delete(COOKIE); }
export async function getSession(): Promise<SessionUser|null> {
  try {
    const jar=await cookies(); const token=jar.get(COOKIE)?.value; if(!token) return null;
    const {payload}=await jwtVerify(token,secret());
    if(!payload.sub) return null;
    const user=await prisma.user.findUnique({where:{id:payload.sub},select:{id:true,name:true,email:true,role:true,isActive:true}});
    if(!user||!user.isActive) return null;
    return {id:user.id,name:user.name,email:user.email,role:user.role};
  } catch { return null; }
}
export async function requireRole(roles: SessionUser["role"][]) {
  const user=await getSession();
  if(!user) return {user:null,response:Response.json({error:"يلزم تسجيل الدخول."},{status:401})};
  if(!roles.includes(user.role)) return {user:null,response:Response.json({error:"ليست لديك صلاحية لتنفيذ هذا الإجراء."},{status:403})};
  return {user,response:null};
}

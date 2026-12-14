import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const identifier = String(body.identifier ?? "").trim().toLowerCase().slice(0, 254);
    const password = String(body.password ?? "");

    if (!identifier || !password) {
      return NextResponse.json({ error: "أدخل بيانات الدخول." }, { status: 400 });
    }

    // Prefer headers set by the trusted reverse proxy in production.
    const ip =
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-real-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";

    const ipLimit = checkRateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
    const accountLimit = checkRateLimit(
      `login:account:${identifier}`,
      8,
      15 * 60 * 1000,
    );

    if (!ipLimit.allowed || !accountLimit.allowed) {
      const retryAfter = Math.max(
        ipLimit.allowed ? 0 : ipLimit.retryAfterSeconds,
        accountLimit.allowed ? 0 : accountLimit.retryAfterSeconds,
      );
      return NextResponse.json(
        { error: "تم تجاوز عدد محاولات الدخول. حاول مرة أخرى بعد قليل." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { phone: identifier }] },
    });

    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
      return NextResponse.json({ error: "بيانات الدخول غير صحيحة." }, { status: 401 });
    }

    await createSession({ id: user.id, name: user.name, email: user.email, role: user.role });
    return NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch {
    return NextResponse.json({ error: "تعذر تسجيل الدخول." }, { status: 500 });
  }
}

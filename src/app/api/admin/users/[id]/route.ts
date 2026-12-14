import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

const roles = ["CUSTOMER", "MERCHANT", "SUPPLIER", "ADMIN"] as const;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.response) return auth.response;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const data: { role?: (typeof roles)[number]; isActive?: boolean } = {};

  if (body.role !== undefined) {
    if (!roles.includes(body.role)) {
      return NextResponse.json({ error: "الدور المحدد غير صالح." }, { status: 400 });
    }
    data.role = body.role;
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      return NextResponse.json({ error: "حالة الحساب غير صالحة." }, { status: 400 });
    }
    data.isActive = body.isActive;
  }
  if (!Object.keys(data).length) {
    return NextResponse.json({ error: "لا توجد تغييرات لحفظها." }, { status: 400 });
  }

  if (id === auth.user!.id && (data.role && data.role !== "ADMIN" || data.isActive === false)) {
    return NextResponse.json({ error: "لا يمكنك سحب صلاحية المدير أو إيقاف حسابك الحالي." }, { status: 400 });
  }

  try {
    const user = await prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({ where: { id }, select: { id: true, role: true, isActive: true } });
      if (!current) throw new Error("USER_NOT_FOUND");

      const removesAdmin = current.role === "ADMIN" &&
        (data.role !== undefined && data.role !== "ADMIN" || data.isActive === false);

      if (removesAdmin) {
        const activeAdmins = await tx.user.count({ where: { role: "ADMIN", isActive: true } });
        if (activeAdmins <= 1) throw new Error("LAST_ADMIN");
      }

      return tx.user.update({
        where: { id },
        data,
        select: { id: true, name: true, email: true, role: true, isActive: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json({ user });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "USER_NOT_FOUND") return NextResponse.json({ error: "الحساب غير موجود." }, { status: 404 });
    if (code === "LAST_ADMIN") return NextResponse.json({ error: "لا يمكن تعطيل أو تخفيض صلاحية آخر مدير نشط." }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "حدث تعديل متزامن. حدّث الصفحة ثم حاول مجدداً." }, { status: 409 });
    }
    return NextResponse.json({ error: "تعذر تحديث الحساب." }, { status: 500 });
  }
}

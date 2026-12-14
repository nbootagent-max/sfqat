import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.response) return auth.response;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const status = body.status;

  if (status !== "APPROVED" && status !== "REJECTED") {
    return NextResponse.json({ error: "قرار المراجعة غير صحيح." }, { status: 400 });
  }

  const note = String(body.note ?? "").slice(0, 500);

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const payment = await tx.payment.findUnique({
          where: { id },
          select: {
            id: true,
            userId: true,
            participationId: true,
            dealId: true,
            status: true,
            deal: { select: { title: true } },
          },
        });

        if (!payment) throw new Error("PAYMENT_NOT_FOUND");

        // Conditional write prevents two concurrent admin reviews from
        // overwriting one another after both read UNDER_REVIEW.
        const changed = await tx.payment.updateMany({
          where: { id, status: "UNDER_REVIEW" },
          data: { status, reviewedAt: new Date(), reviewerNote: note },
        });

        if (changed.count !== 1) throw new Error("PAYMENT_ALREADY_REVIEWED");

        await tx.participation.update({
          where: { id: payment.participationId },
          data: { status: status === "APPROVED" ? "PAID" : "PAYMENT_PENDING" },
        });

        await tx.notification.create({
          data: {
            userId: payment.userId,
            type: status === "APPROVED" ? "PAYMENT_CONFIRMED" : "PAYMENT_REQUEST",
            title: status === "APPROVED" ? "تم اعتماد إيصال الدفع" : "يرجى إعادة رفع إيصال الدفع",
            message:
              status === "APPROVED"
                ? "تم اعتماد دفعتك لصفقة " + payment.deal.title + "."
                : "تعذر اعتماد الإيصال. " + (note || "يرجى مراجعة الإيصال وإعادة رفعه."),
          },
        });

        if (status === "APPROVED") {
          const unpaid = await tx.payment.count({
            where: { dealId: payment.dealId, status: { not: "APPROVED" } },
          });

          if (unpaid === 0) {
            await tx.deal.updateMany({
              where: { id: payment.dealId, status: "PAYMENT_OPEN" },
              data: { status: "COMPLETED" },
            });
          }
        }

        return { ok: true, status };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    return NextResponse.json(result);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    if (code === "PAYMENT_NOT_FOUND") {
      return NextResponse.json({ error: "الدفعة غير موجودة." }, { status: 404 });
    }

    if (code === "PAYMENT_ALREADY_REVIEWED") {
      return NextResponse.json(
        { error: "تمت مراجعة هذا الإيصال مسبقاً. حدّث الصفحة للتحقق من حالته." },
        { status: 409 },
      );
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json(
        { error: "تزامنت مراجعة أخرى مع هذا الطلب. حدّث الصفحة ثم أعد المحاولة." },
        { status: 409 },
      );
    }

    return NextResponse.json({ error: "تعذرت معالجة مراجعة الدفعة." }, { status: 500 });
  }
}

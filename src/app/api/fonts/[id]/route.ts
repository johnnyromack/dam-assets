import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { deleteS3Object } from "@/lib/s3";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;
    const font = await db.font.findUnique({ where: { id } });

    if (!font) {
      return NextResponse.json({ error: "Fonte não encontrada" }, { status: 404 });
    }

    return NextResponse.json(font);
  } catch (error) {
    console.error("Font detail error:", error);
    return NextResponse.json({ error: "Erro ao buscar fonte" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "fonts:delete")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const font = await db.font.findUnique({ where: { id } });

    if (!font) {
      return NextResponse.json({ error: "Fonte não encontrada" }, { status: 404 });
    }

    await deleteS3Object(font.s3Key);
    await db.font.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Font delete error:", error);
    return NextResponse.json({ error: "Erro ao deletar fonte" }, { status: 500 });
  }
}

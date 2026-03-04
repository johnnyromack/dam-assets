import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { z } from "zod";

const addTagSchema = z.object({
  tagId: z.string().min(1),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
    if (!hasPermission(session.user.role, "tags:create")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { tagId } = addTagSchema.parse(body);

    await db.assetTag.create({
      data: { assetId: id, tagId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "Tag já adicionada" }, { status: 400 });
    }
    console.error("Add tag error:", error);
    return NextResponse.json({ error: "Erro ao adicionar tag" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
    if (!hasPermission(session.user.role, "tags:delete")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const tagId = searchParams.get("tagId");

    if (!tagId) {
      return NextResponse.json({ error: "tagId obrigatório" }, { status: 400 });
    }

    await db.assetTag.delete({
      where: { assetId_tagId: { assetId: id, tagId } },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Remove tag error:", error);
    return NextResponse.json({ error: "Erro ao remover tag" }, { status: 500 });
  }
}

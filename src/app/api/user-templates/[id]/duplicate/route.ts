import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const userId = session.user.id;

  const template = await db.userTemplate.findUnique({
    where: { id },
  });

  if (!template) {
    return NextResponse.json({ error: "Template não encontrado" }, { status: 404 });
  }

  if (template.userId !== userId) {
    return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  }

  // Generate unique copy name
  let copyName = `${template.name} (Cópia)`;
  let attempt = 1;

  while (true) {
    const existing = await db.userTemplate.findUnique({
      where: { userId_name: { userId, name: copyName } },
    });
    if (!existing) break;
    attempt++;
    copyName = `${template.name} (Cópia ${attempt})`;
  }

  const duplicate = await db.userTemplate.create({
    data: {
      name: copyName,
      canvasData: template.canvasData as object,
      sourceAssetId: template.sourceAssetId,
      userId,
      thumbnail: template.thumbnail,
    },
  });

  return NextResponse.json(duplicate, { status: 201 });
}

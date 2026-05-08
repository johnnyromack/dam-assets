import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const EXPIRY_DAYS = 120;

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const userId = session.user.id;

  // Cleanup: remove templates not edited in 120+ days
  await db.userTemplate.deleteMany({
    where: {
      updatedAt: { lt: new Date(Date.now() - EXPIRY_DAYS * 24 * 60 * 60 * 1000) },
    },
  });

  const templates = await db.userTemplate.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      sourceAssetId: true,
      thumbnail: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json(templates);
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const userId = session.user.id;

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
    }

    const { name, canvasData, sourceAssetId, thumbnail } = body;

    if (!name || typeof name !== "string" || !(name as string).trim()) {
      return NextResponse.json({ error: "Nome é obrigatório" }, { status: 400 });
    }

    if (!canvasData) {
      return NextResponse.json({ error: "canvasData é obrigatório" }, { status: 400 });
    }

    if (!sourceAssetId || typeof sourceAssetId !== "string") {
      return NextResponse.json({ error: "sourceAssetId é obrigatório" }, { status: 400 });
    }

    const trimmedName = (name as string).trim();

    // Check name uniqueness for this user
    const existing = await db.userTemplate.findUnique({
      where: { userId_name: { userId, name: trimmedName } },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Já existe um template com este nome" },
        { status: 409 }
      );
    }

    const template = await db.userTemplate.create({
      data: {
        name: trimmedName,
        canvasData: canvasData as object,
        sourceAssetId: sourceAssetId as string,
        userId,
        thumbnail: typeof thumbnail === "string" ? thumbnail : undefined,
      },
    });
    console.log("[API POST user-template] thumbnail:", typeof thumbnail === "string" ? "YES len=" + (thumbnail as string).length : "NO");

    return NextResponse.json(template, { status: 201 });
  } catch (error: any) {
    console.error("Error creating user template:", error?.message, error?.code, error);
    return NextResponse.json(
      { error: "Erro interno ao salvar template", detail: error?.message || String(error) },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { canvasData } = body;

    if (!canvasData) {
      return NextResponse.json(
        { error: "canvasData é obrigatório" },
        { status: 400 }
      );
    }

    const asset = await db.asset.findUnique({
      where: { id },
      select: { customFields: true },
    });

    if (!asset) {
      return NextResponse.json(
        { error: "Asset não encontrado" },
        { status: 404 }
      );
    }

    // Preserve editableFields from admin config, only update canvasData
    const existingCustomFields =
      (asset.customFields as Record<string, unknown>) || {};

    await db.asset.update({
      where: { id },
      data: {
        customFields: {
          ...existingCustomFields,
          canvasData,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Editor save error:", error);
    return NextResponse.json(
      { error: "Erro ao salvar" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { createTemplateSchema } from "@/lib/validators/templates";
import type { Prisma } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const categoryId = searchParams.get("categoryId");
    const published = searchParams.get("published");

    const where: Record<string, unknown> = {};
    if (categoryId) where.categoryId = categoryId;
    if (published === "true") where.published = true;

    // Viewers can only see published templates
    if (session.user.role === "VIEWER") {
      where.published = true;
    }

    const templates = await db.template.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        _count: { select: { versions: true } },
      },
    });

    return NextResponse.json(templates);
  } catch (error) {
    console.error("Templates list error:", error);
    return NextResponse.json({ error: "Erro ao listar templates" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "templates:create")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await req.json();
    const validated = createTemplateSchema.parse(body);

    const template = await db.template.create({
      data: {
        name: validated.name,
        description: validated.description,
        canvasData: validated.canvasData as unknown as Prisma.InputJsonValue,
        editableFields: validated.editableFields as unknown as Prisma.InputJsonValue,
        categoryId: validated.categoryId || null,
      },
    });

    return NextResponse.json(template);
  } catch (error) {
    console.error("Template create error:", error);
    return NextResponse.json({ error: "Erro ao criar template" }, { status: 500 });
  }
}

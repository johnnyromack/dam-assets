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
    const brandId = searchParams.get("brandId");
    const published = searchParams.get("published");

    const where: Record<string, unknown> = {};
    if (categoryId) where.categoryId = categoryId;
    if (brandId) where.brandId = brandId;
    if (published === "true") where.published = true;

    // Non-admin users can only see published templates
    if (session.user.role === "USER") {
      where.published = true;
    }

    // Non-admin users only see templates from their brands
    if (session.user.role !== "ADMIN") {
      const userBrands = await db.userBrand.findMany({
        where: { userId: session.user.id },
        select: { brandId: true },
      });
      if (userBrands.length > 0) {
        where.brandId = { in: userBrands.map((ub) => ub.brandId) };
      }
    }

    const templates = await db.template.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true, slug: true } },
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
        s3SvgKey: validated.s3SvgKey,
        categoryId: validated.categoryId || null,
        brandId: validated.brandId || null,
      },
    });

    // Associate fonts
    if (validated.fontIds?.length) {
      await db.templateFont.createMany({
        data: validated.fontIds.map((fontId) => ({
          templateId: template.id,
          fontId,
        })),
      });
    }

    return NextResponse.json(template);
  } catch (error) {
    console.error("Template create error:", error);
    return NextResponse.json({ error: "Erro ao criar template" }, { status: 500 });
  }
}

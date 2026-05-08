import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { updateTemplateSchema } from "@/lib/validators/templates";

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
    const template = await db.template.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true, slug: true } },
        fonts: {
          include: { font: true },
        },
        versions: {
          orderBy: { version: "desc" },
          include: { createdBy: { select: { name: true } } },
        },
      },
    });

    if (!template) {
      return NextResponse.json({ error: "Template não encontrado" }, { status: 404 });
    }

    return NextResponse.json(template);
  } catch (error) {
    console.error("Template detail error:", error);
    return NextResponse.json({ error: "Erro ao buscar template" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "templates:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validated = updateTemplateSchema.parse(body);

    const updateData: Record<string, unknown> = {};
    if (validated.name !== undefined) updateData.name = validated.name;
    if (validated.description !== undefined) updateData.description = validated.description;
    if (validated.published !== undefined) updateData.published = validated.published;
    if (validated.canvasData !== undefined) updateData.canvasData = validated.canvasData;
    if (validated.editableFields !== undefined) updateData.editableFields = validated.editableFields;
    if (validated.s3SvgKey !== undefined) updateData.s3SvgKey = validated.s3SvgKey;
    if (validated.brandId !== undefined) {
      updateData.brand = validated.brandId
        ? { connect: { id: validated.brandId } }
        : { disconnect: true };
    }
    if (validated.categoryId !== undefined) {
      updateData.category = validated.categoryId
        ? { connect: { id: validated.categoryId } }
        : { disconnect: true };
    }

    // If canvasData is being updated, save a version
    if (validated.canvasData) {
      const current = await db.template.findUnique({ where: { id } });
      if (current) {
        await db.templateVersion.create({
          data: {
            templateId: id,
            version: current.version,
            canvasData: current.canvasData!,
            createdById: session.user.id,
          },
        });
        updateData.version = current.version + 1;
      }
    }

    // Sync fonts
    if (validated.fontIds !== undefined) {
      await db.templateFont.deleteMany({ where: { templateId: id } });
      if (validated.fontIds.length > 0) {
        await db.templateFont.createMany({
          data: validated.fontIds.map((fontId) => ({
            templateId: id,
            fontId,
          })),
        });
      }
    }

    const template = await db.template.update({
      where: { id },
      data: updateData,
      include: {
        fonts: { include: { font: true } },
        brand: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(template);
  } catch (error) {
    console.error("Template update error:", error);
    return NextResponse.json({ error: "Erro ao atualizar template" }, { status: 500 });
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

    if (!hasPermission(session.user.role, "templates:delete")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    await db.template.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Template delete error:", error);
    return NextResponse.json({ error: "Erro ao deletar template" }, { status: 500 });
  }
}

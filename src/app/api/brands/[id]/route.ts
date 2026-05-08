import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { deleteS3Object } from "@/lib/s3";
import { updateBrandSchema } from "@/lib/validators/brands";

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
    const brand = await db.brand.findUnique({
      where: { id },
      include: {
        users: { include: { user: { select: { id: true, name: true, email: true, role: true } } } },
        fonts: { include: { font: true } },
        brandAssets: { orderBy: [{ type: "asc" }, { sortOrder: "asc" }] },
        _count: { select: { folders: true, assets: true, templates: true } },
      },
    });

    if (!brand) {
      return NextResponse.json({ error: "Marca não encontrada" }, { status: 404 });
    }

    return NextResponse.json(brand);
  } catch (error) {
    console.error("Brand detail error:", error);
    return NextResponse.json({ error: "Erro ao buscar marca" }, { status: 500 });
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

    if (!hasPermission(session.user.role, "brands:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validated = updateBrandSchema.parse(body);

    const updateData: Record<string, unknown> = {};
    if (validated.name !== undefined) updateData.name = validated.name;
    if (validated.slug !== undefined) updateData.slug = validated.slug;
    if (validated.description !== undefined) updateData.description = validated.description;
    if (validated.s3LogoKey !== undefined) updateData.s3LogoKey = validated.s3LogoKey;
    if (validated.colors !== undefined) updateData.colors = validated.colors;
    if (validated.guidelines !== undefined) updateData.guidelines = validated.guidelines;

    // Sync users
    if (validated.userIds !== undefined) {
      await db.userBrand.deleteMany({ where: { brandId: id } });
      if (validated.userIds.length > 0) {
        await db.userBrand.createMany({
          data: validated.userIds.map((userId) => ({ userId, brandId: id })),
        });
      }
    }

    // Sync fonts
    if (validated.fontIds !== undefined) {
      await db.brandFont.deleteMany({ where: { brandId: id } });
      if (validated.fontIds.length > 0) {
        await db.brandFont.createMany({
          data: validated.fontIds.map((fontId) => ({ fontId, brandId: id })),
        });
      }
    }

    const brand = await db.brand.update({
      where: { id },
      data: updateData,
      include: {
        users: { include: { user: { select: { id: true, name: true, email: true } } } },
        fonts: { include: { font: true } },
      },
    });

    return NextResponse.json(brand);
  } catch (error) {
    console.error("Brand update error:", error);
    return NextResponse.json({ error: "Erro ao atualizar marca" }, { status: 500 });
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

    if (!hasPermission(session.user.role, "brands:delete")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;

    // Clean up S3 assets before deleting
    const brandAssets = await db.brandAsset.findMany({ where: { brandId: id } });
    const brand = await db.brand.findUnique({ where: { id }, select: { s3LogoKey: true } });
    for (const asset of brandAssets) {
      try { await deleteS3Object(asset.s3Key); } catch { /* ignore */ }
    }
    if (brand?.s3LogoKey) {
      try { await deleteS3Object(brand.s3LogoKey); } catch { /* ignore */ }
    }

    await db.brand.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Brand delete error:", error);
    return NextResponse.json({ error: "Erro ao deletar marca" }, { status: 500 });
  }
}

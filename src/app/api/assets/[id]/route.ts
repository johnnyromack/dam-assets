import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteS3Object } from "@/lib/s3";
import { hasPermission } from "@/lib/permissions";
import { updateAssetSchema } from "@/lib/validators/assets";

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
    const asset = await db.asset.findUnique({
      where: { id },
      include: {
        uploader: { select: { id: true, name: true, email: true } },
        folder: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        versions: {
          orderBy: { version: "desc" },
          include: { uploader: { select: { name: true } } },
        },
      },
    });

    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      ...asset,
      fileSize: Number(asset.fileSize),
      versions: asset.versions.map((v) => ({
        ...v,
        fileSize: Number(v.fileSize),
      })),
    });
  } catch (error) {
    console.error("Asset detail error:", error);
    return NextResponse.json({ error: "Erro ao buscar asset" }, { status: 500 });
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

    if (!hasPermission(session.user.role, "assets:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validated = updateAssetSchema.parse(body);

    const asset = await db.asset.findUnique({ where: { id } });
    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    // Editors can only edit their own assets
    if (session.user.role === "EDITOR" && asset.uploaderId !== session.user.id) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const updated = await db.asset.update({
      where: { id },
      data: validated,
    });

    return NextResponse.json({ ...updated, fileSize: Number(updated.fileSize) });
  } catch (error) {
    console.error("Asset update error:", error);
    return NextResponse.json({ error: "Erro ao atualizar asset" }, { status: 500 });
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

    if (!hasPermission(session.user.role, "assets:delete")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const asset = await db.asset.findUnique({ where: { id } });
    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    // Editors can only delete their own assets
    if (session.user.role === "EDITOR" && asset.uploaderId !== session.user.id) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    // Delete S3 objects
    await Promise.allSettled([
      deleteS3Object(asset.s3Key),
      asset.s3ThumbnailKey ? deleteS3Object(asset.s3ThumbnailKey) : Promise.resolve(),
      asset.s3PreviewKey ? deleteS3Object(asset.s3PreviewKey) : Promise.resolve(),
    ]);

    await db.asset.delete({ where: { id } });

    await db.activityLog.create({
      data: {
        userId: session.user.id,
        action: "DELETE",
        entityType: "ASSET",
        entityId: id,
        metadata: { filename: asset.name },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Asset delete error:", error);
    return NextResponse.json({ error: "Erro ao deletar asset" }, { status: 500 });
  }
}

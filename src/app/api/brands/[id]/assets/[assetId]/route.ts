import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { getS3Object, deleteS3Object } from "@/lib/s3";
import { updateBrandAssetSchema } from "@/lib/validators/brand-assets";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; assetId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id, assetId } = await params;
    const asset = await db.brandAsset.findFirst({
      where: { id: assetId, brandId: id },
    });

    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    const s3Response = await getS3Object(asset.s3Key);
    const body = await s3Response.Body?.transformToByteArray();

    if (!body) {
      return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });
    }

    return new NextResponse(Buffer.from(body), {
      headers: {
        "Content-Type": asset.mimeType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Brand asset serve error:", error);
    return NextResponse.json({ error: "Erro ao servir asset" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; assetId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "brands:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id, assetId } = await params;
    const body = await req.json();
    const validated = updateBrandAssetSchema.parse(body);

    const asset = await db.brandAsset.update({
      where: { id: assetId, brandId: id },
      data: {
        ...(validated.label !== undefined && { label: validated.label }),
        ...(validated.sortOrder !== undefined && { sortOrder: validated.sortOrder }),
      },
    });

    return NextResponse.json(asset);
  } catch (error) {
    console.error("Brand asset update error:", error);
    return NextResponse.json({ error: "Erro ao atualizar asset" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; assetId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "brands:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id, assetId } = await params;
    const asset = await db.brandAsset.findFirst({
      where: { id: assetId, brandId: id },
    });

    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    try {
      await deleteS3Object(asset.s3Key);
    } catch {
      // Ignore S3 deletion errors
    }

    await db.brandAsset.delete({ where: { id: assetId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Brand asset delete error:", error);
    return NextResponse.json({ error: "Erro ao excluir asset" }, { status: 500 });
  }
}

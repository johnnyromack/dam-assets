import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPresignedDownloadUrl } from "@/lib/s3";
import { hasPermission } from "@/lib/permissions";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "assets:download")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const asset = await db.asset.findUnique({
      where: { id },
      select: { s3Key: true, name: true },
    });

    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    const url = await getPresignedDownloadUrl(asset.s3Key);

    await db.activityLog.create({
      data: {
        userId: session.user.id,
        action: "DOWNLOAD",
        entityType: "ASSET",
        entityId: id,
        metadata: { filename: asset.name },
      },
    });

    return NextResponse.json({ url, filename: asset.name });
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json({ error: "Erro ao gerar download" }, { status: 500 });
  }
}

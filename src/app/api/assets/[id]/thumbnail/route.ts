import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPresignedDownloadUrl } from "@/lib/s3";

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
      select: { s3ThumbnailKey: true, s3PreviewKey: true },
    });

    if (!asset?.s3ThumbnailKey) {
      return NextResponse.json({ error: "Thumbnail não encontrado" }, { status: 404 });
    }

    const url = await getPresignedDownloadUrl(asset.s3ThumbnailKey);
    return NextResponse.redirect(url);
  } catch (error) {
    console.error("Thumbnail error:", error);
    return NextResponse.json({ error: "Erro" }, { status: 500 });
  }
}

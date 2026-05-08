import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getS3Object } from "@/lib/s3";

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
      select: { s3Key: true, mimeType: true },
    });

    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    if (asset.mimeType !== "image/svg+xml") {
      return NextResponse.json({ error: "Asset não é um SVG" }, { status: 400 });
    }

    const s3Response = await getS3Object(asset.s3Key);
    const svgContent = await s3Response.Body?.transformToString("utf-8");

    if (!svgContent) {
      return NextResponse.json({ error: "Conteúdo SVG vazio" }, { status: 500 });
    }

    return NextResponse.json({ svgContent });
  } catch (error) {
    console.error("SVG fetch error:", error);
    return NextResponse.json({ error: "Erro ao buscar SVG" }, { status: 500 });
  }
}

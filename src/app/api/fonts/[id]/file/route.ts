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
    const font = await db.font.findUnique({ where: { id } });

    if (!font) {
      return NextResponse.json({ error: "Fonte não encontrada" }, { status: 404 });
    }

    const s3Response = await getS3Object(font.s3Key);
    const body = await s3Response.Body?.transformToByteArray();

    if (!body) {
      return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });
    }

    return new NextResponse(Buffer.from(body), {
      headers: {
        "Content-Type": font.mimeType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    console.error("Font file error:", error);
    return NextResponse.json({ error: "Erro ao servir fonte" }, { status: 500 });
  }
}

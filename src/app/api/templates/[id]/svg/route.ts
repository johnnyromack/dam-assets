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
    const template = await db.template.findUnique({
      where: { id },
      select: { s3SvgKey: true },
    });

    if (!template?.s3SvgKey) {
      return NextResponse.json({ error: "SVG não encontrado" }, { status: 404 });
    }

    const s3Response = await getS3Object(template.s3SvgKey);
    const svgContent = await s3Response.Body?.transformToString();

    if (!svgContent) {
      return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });
    }

    return new NextResponse(svgContent, {
      headers: { "Content-Type": "image/svg+xml" },
    });
  } catch (error) {
    console.error("Template SVG error:", error);
    return NextResponse.json({ error: "Erro ao buscar SVG" }, { status: 500 });
  }
}

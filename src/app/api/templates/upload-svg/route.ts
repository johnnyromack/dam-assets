import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { s3Client, generateS3Key } from "@/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "templates:create")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "Arquivo SVG é obrigatório" }, { status: 400 });
    }

    if (!file.type.includes("svg") && !file.name.endsWith(".svg")) {
      return NextResponse.json({ error: "Apenas arquivos SVG são permitidos" }, { status: 400 });
    }

    const svgContent = await file.text();
    const buffer = Buffer.from(svgContent, "utf-8");
    const s3Key = generateS3Key("templates/svg", file.name, session.user.id);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME!,
        Key: s3Key,
        Body: buffer,
        ContentType: "image/svg+xml",
      })
    );

    return NextResponse.json({ s3SvgKey: s3Key, svgContent });
  } catch (error) {
    console.error("SVG upload error:", error);
    return NextResponse.json({ error: "Erro ao fazer upload do SVG" }, { status: 500 });
  }
}

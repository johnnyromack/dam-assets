import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { s3Client, generateS3Key } from "@/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";

export async function POST(
  req: NextRequest,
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
    const { previewBase64 } = body;

    if (!previewBase64) {
      return NextResponse.json({ error: "Preview é obrigatório" }, { status: 400 });
    }

    // Remove data:image/png;base64, prefix if present
    const base64Data = previewBase64.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");

    const s3Key = generateS3Key("templates/preview", `${id}.png`, session.user.id);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME!,
        Key: s3Key,
        Body: buffer,
        ContentType: "image/png",
      })
    );

    await db.template.update({
      where: { id },
      data: { s3PreviewKey: s3Key },
    });

    return NextResponse.json({ s3PreviewKey: s3Key });
  } catch (error) {
    console.error("Template preview error:", error);
    return NextResponse.json({ error: "Erro ao salvar preview" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { s3Client, generateS3Key } from "@/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const fonts = await db.font.findMany({
      orderBy: { name: "asc" },
    });

    return NextResponse.json(fonts);
  } catch (error) {
    console.error("Fonts list error:", error);
    return NextResponse.json({ error: "Erro ao listar fontes" }, { status: 500 });
  }
}

const ALLOWED_FONT_TYPES = [
  "font/woff2",
  "font/woff",
  "font/ttf",
  "font/otf",
  "application/x-font-woff",
  "application/x-font-woff2",
  "application/x-font-ttf",
  "application/x-font-otf",
  "application/font-woff",
  "application/font-woff2",
  "application/octet-stream",
];

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "fonts:create")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const name = formData.get("name") as string;
    const family = formData.get("family") as string;
    const weight = (formData.get("weight") as string) || "400";
    const style = (formData.get("style") as string) || "normal";

    if (!file || !name || !family) {
      return NextResponse.json({ error: "Arquivo, nome e família são obrigatórios" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const s3Key = generateS3Key("fonts", file.name, session.user.id);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME!,
        Key: s3Key,
        Body: buffer,
        ContentType: file.type || "application/octet-stream",
      })
    );

    const font = await db.font.create({
      data: {
        name,
        family,
        weight,
        style,
        s3Key,
        mimeType: file.type || "application/octet-stream",
      },
    });

    return NextResponse.json(font);
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "Fonte com esse nome já existe" }, { status: 409 });
    }
    console.error("Font create error:", error);
    return NextResponse.json({ error: "Erro ao criar fonte" }, { status: 500 });
  }
}

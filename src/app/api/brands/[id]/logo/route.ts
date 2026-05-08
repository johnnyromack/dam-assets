import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { s3Client, generateS3Key, getS3Object, deleteS3Object } from "@/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";

const ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/svg+xml",
  "image/webp",
];

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "brands:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const brand = await db.brand.findUnique({ where: { id } });
    if (!brand) {
      return NextResponse.json({ error: "Marca não encontrada" }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "Arquivo é obrigatório" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Tipo não permitido. Use PNG, JPG, SVG ou WebP" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const s3Key = generateS3Key("brands/logos", file.name, session.user.id);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME!,
        Key: s3Key,
        Body: buffer,
        ContentType: file.type,
      })
    );

    // Delete old logo if exists
    if (brand.s3LogoKey) {
      try {
        await deleteS3Object(brand.s3LogoKey);
      } catch {
        // Ignore deletion errors
      }
    }

    await db.brand.update({
      where: { id },
      data: { s3LogoKey: s3Key },
    });

    return NextResponse.json({ s3LogoKey: s3Key });
  } catch (error) {
    console.error("Brand logo upload error:", error);
    return NextResponse.json({ error: "Erro ao fazer upload do logo" }, { status: 500 });
  }
}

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
    const brand = await db.brand.findUnique({
      where: { id },
      select: { s3LogoKey: true },
    });

    if (!brand?.s3LogoKey) {
      return NextResponse.json({ error: "Logo não encontrado" }, { status: 404 });
    }

    const s3Response = await getS3Object(brand.s3LogoKey);
    const body = await s3Response.Body?.transformToByteArray();

    if (!body) {
      return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });
    }

    const contentType = s3Response.ContentType || "image/png";

    return new NextResponse(Buffer.from(body), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Brand logo serve error:", error);
    return NextResponse.json({ error: "Erro ao servir logo" }, { status: 500 });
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

    if (!hasPermission(session.user.role, "brands:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const brand = await db.brand.findUnique({ where: { id } });

    if (brand?.s3LogoKey) {
      try {
        await deleteS3Object(brand.s3LogoKey);
      } catch {
        // Ignore
      }
    }

    await db.brand.update({
      where: { id },
      data: { s3LogoKey: null },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Brand logo delete error:", error);
    return NextResponse.json({ error: "Erro ao remover logo" }, { status: 500 });
  }
}

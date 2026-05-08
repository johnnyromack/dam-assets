import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { s3Client, generateS3Key, getS3Object, deleteS3Object } from "@/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";

const ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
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

    if (!hasPermission(session.user.role, "folders:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const folder = await db.folder.findUnique({ where: { id } });
    if (!folder) {
      return NextResponse.json({ error: "Pasta não encontrada" }, { status: 404 });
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
    const s3Key = generateS3Key("folders/thumbnails", file.name, session.user.id);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME!,
        Key: s3Key,
        Body: buffer,
        ContentType: file.type,
      })
    );

    // Delete old thumbnail if exists
    if (folder.s3ThumbnailKey) {
      try {
        await deleteS3Object(folder.s3ThumbnailKey);
      } catch {
        // Ignore deletion errors
      }
    }

    await db.folder.update({
      where: { id },
      data: { s3ThumbnailKey: s3Key },
    });

    return NextResponse.json({ s3ThumbnailKey: s3Key });
  } catch (error) {
    console.error("Folder thumbnail upload error:", error);
    return NextResponse.json({ error: "Erro ao fazer upload da miniatura" }, { status: 500 });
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
    const folder = await db.folder.findUnique({
      where: { id },
      select: { s3ThumbnailKey: true },
    });

    if (!folder?.s3ThumbnailKey) {
      return NextResponse.json({ error: "Miniatura não encontrada" }, { status: 404 });
    }

    const s3Response = await getS3Object(folder.s3ThumbnailKey);
    const body = await s3Response.Body?.transformToByteArray();

    if (!body) {
      return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });
    }

    return new NextResponse(Buffer.from(body), {
      headers: {
        "Content-Type": s3Response.ContentType || "image/png",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Folder thumbnail serve error:", error);
    return NextResponse.json({ error: "Erro ao servir miniatura" }, { status: 500 });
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

    if (!hasPermission(session.user.role, "folders:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const folder = await db.folder.findUnique({ where: { id } });

    if (folder?.s3ThumbnailKey) {
      try {
        await deleteS3Object(folder.s3ThumbnailKey);
      } catch {
        // Ignore
      }
    }

    await db.folder.update({
      where: { id },
      data: { s3ThumbnailKey: null },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Folder thumbnail delete error:", error);
    return NextResponse.json({ error: "Erro ao remover miniatura" }, { status: 500 });
  }
}

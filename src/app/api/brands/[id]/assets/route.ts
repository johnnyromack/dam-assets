import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { s3Client, generateS3Key } from "@/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { createBrandAssetSchema } from "@/lib/validators/brand-assets";
import { BrandAssetType } from "@prisma/client";

const ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/svg+xml",
  "image/webp",
];

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;
    const typeFilter = req.nextUrl.searchParams.get("type") as BrandAssetType | null;

    const where: Record<string, unknown> = { brandId: id };
    if (typeFilter) where.type = typeFilter;

    const assets = await db.brandAsset.findMany({
      where,
      orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json(assets);
  } catch (error) {
    console.error("Brand assets list error:", error);
    return NextResponse.json({ error: "Erro ao listar assets" }, { status: 500 });
  }
}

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
    const type = formData.get("type") as string;
    const label = formData.get("label") as string | null;
    const sortOrder = formData.get("sortOrder") as string | null;

    if (!file) {
      return NextResponse.json({ error: "Arquivo é obrigatório" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Tipo não permitido. Use PNG, JPG, SVG ou WebP" },
        { status: 400 }
      );
    }

    const validated = createBrandAssetSchema.parse({
      type,
      label: label || undefined,
      sortOrder: sortOrder ? parseInt(sortOrder) : 0,
    });

    const buffer = Buffer.from(await file.arrayBuffer());
    const s3Key = generateS3Key(`brands/${id}/assets`, file.name, session.user.id);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME!,
        Key: s3Key,
        Body: buffer,
        ContentType: file.type,
      })
    );

    const brandAsset = await db.brandAsset.create({
      data: {
        type: validated.type as BrandAssetType,
        label: validated.label,
        s3Key,
        mimeType: file.type,
        sortOrder: validated.sortOrder,
        brandId: id,
      },
    });

    return NextResponse.json(brandAsset);
  } catch (error: any) {
    if (error?.name === "ZodError" || error?.issues) {
      const msg = error.issues?.map((i: any) => i.message).join(", ") || error.message;
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error("Brand asset upload error:", error);
    return NextResponse.json({ error: "Erro ao fazer upload" }, { status: 500 });
  }
}

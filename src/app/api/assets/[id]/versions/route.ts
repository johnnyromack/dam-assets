import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPresignedUploadUrl, generateS3Key } from "@/lib/s3";
import { hasPermission } from "@/lib/permissions";
import { z } from "zod";

const newVersionSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1),
  fileSize: z.number().positive(),
  changeNote: z.string().optional(),
});

// Request presigned URL for a new version
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
    if (!hasPermission(session.user.role, "assets:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validated = newVersionSchema.parse(body);

    const asset = await db.asset.findUnique({ where: { id } });
    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    const newVersion = asset.version + 1;
    const s3Key = generateS3Key(`assets/v${newVersion}`, validated.filename, session.user.id);
    const presignedUrl = await getPresignedUploadUrl(s3Key, validated.contentType);

    return NextResponse.json({
      presignedUrl,
      s3Key,
      version: newVersion,
    });
  } catch (error) {
    console.error("Version presign error:", error);
    return NextResponse.json({ error: "Erro" }, { status: 500 });
  }
}

// Confirm version upload
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { s3Key, fileSize, changeNote } = body;

    const asset = await db.asset.findUnique({ where: { id } });
    if (!asset) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    const newVersion = asset.version + 1;

    // Save current as a version
    await db.assetVersion.create({
      data: {
        assetId: id,
        version: asset.version,
        s3Key: asset.s3Key,
        fileSize: asset.fileSize,
        changeNote: changeNote || null,
        uploaderId: session.user.id,
      },
    });

    // Update asset to point to new file
    await db.asset.update({
      where: { id },
      data: {
        s3Key,
        fileSize: BigInt(fileSize),
        version: newVersion,
      },
    });

    await db.activityLog.create({
      data: {
        userId: session.user.id,
        action: "NEW_VERSION",
        entityType: "ASSET",
        entityId: id,
        metadata: { version: newVersion, filename: asset.name },
      },
    });

    return NextResponse.json({ success: true, version: newVersion });
  } catch (error) {
    console.error("Version confirm error:", error);
    return NextResponse.json({ error: "Erro" }, { status: 500 });
  }
}

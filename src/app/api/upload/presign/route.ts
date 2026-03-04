import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPresignedUploadUrl, generateS3Key } from "@/lib/s3";
import { getAssetType } from "@/lib/upload";
import { uploadRequestSchema } from "@/lib/validators/assets";
import { hasPermission } from "@/lib/permissions";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "assets:create")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await req.json();
    const validated = uploadRequestSchema.parse(body);

    const s3Key = generateS3Key("assets", validated.filename, session.user.id);
    const presignedUrl = await getPresignedUploadUrl(s3Key, validated.contentType);

    // Create asset record in PROCESSING status
    const asset = await db.asset.create({
      data: {
        name: validated.filename,
        type: getAssetType(validated.contentType),
        status: "PROCESSING",
        mimeType: validated.contentType,
        fileSize: validated.fileSize,
        s3Key,
        uploaderId: session.user.id,
        folderId: validated.folderId || null,
      },
    });

    return NextResponse.json({
      presignedUrl,
      assetId: asset.id,
      s3Key,
    });
  } catch (error) {
    console.error("Presign error:", error);
    return NextResponse.json(
      { error: "Erro ao gerar URL de upload" },
      { status: 500 }
    );
  }
}

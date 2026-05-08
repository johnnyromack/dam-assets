import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateThumbnails } from "@/lib/image-processing";
import { isImageMimeType } from "@/lib/upload";
import { uploadConfirmSchema } from "@/lib/validators/assets";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const validated = uploadConfirmSchema.parse(body);

    const asset = await db.asset.findUnique({
      where: { id: validated.assetId },
    });

    if (!asset || asset.uploaderId !== session.user.id) {
      return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 });
    }

    let updateData: Record<string, unknown> = {
      status: "ACTIVE",
    };

    // Generate thumbnails for images
    if (isImageMimeType(asset.mimeType)) {
      try {
        const thumbnails = await generateThumbnails(asset.s3Key, asset.id);
        updateData = {
          ...updateData,
          s3ThumbnailKey: thumbnails.thumbnailKey,
          s3PreviewKey: thumbnails.previewKey,
          width: thumbnails.width,
          height: thumbnails.height,
        };
      } catch (err) {
        console.error("Thumbnail generation failed:", err);
        // Still mark as active even if thumbnail fails
      }
    }

    const updatedAsset = await db.asset.update({
      where: { id: validated.assetId },
      data: updateData,
    });

    // Log activity
    await db.activityLog.create({
      data: {
        userId: session.user.id,
        action: "UPLOAD",
        entityType: "ASSET",
        entityId: asset.id,
        metadata: { filename: asset.name, fileSize: Number(asset.fileSize) },
      },
    });

    return NextResponse.json({
      ...updatedAsset,
      fileSize: Number(updatedAsset.fileSize),
    });
  } catch (error) {
    console.error("Confirm error:", error);
    return NextResponse.json(
      { error: "Erro ao confirmar upload" },
      { status: 500 }
    );
  }
}

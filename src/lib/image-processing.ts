import sharp from "sharp";
import { s3Client } from "./s3";
import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";

const BUCKET = process.env.S3_BUCKET_NAME!;

interface ThumbnailResult {
  thumbnailKey: string;
  previewKey: string;
  width: number;
  height: number;
}

export async function generateThumbnails(
  s3Key: string,
  assetId: string
): Promise<ThumbnailResult> {
  // Get original image from S3
  const getCommand = new GetObjectCommand({ Bucket: BUCKET, Key: s3Key });
  const response = await s3Client.send(getCommand);
  const buffer = Buffer.from(await response.Body!.transformToByteArray());

  const metadata = await sharp(buffer).metadata();

  // Generate thumbnail (300x300)
  const thumbnailBuffer = await sharp(buffer)
    .resize(300, 300, { fit: "cover", position: "center" })
    .webp({ quality: 80 })
    .toBuffer();

  const thumbnailKey = `thumbnails/${assetId}/thumb.webp`;
  await s3Client.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: thumbnailKey,
      Body: thumbnailBuffer,
      ContentType: "image/webp",
    })
  );

  // Generate preview (1200x1200)
  const previewBuffer = await sharp(buffer)
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();

  const previewKey = `previews/${assetId}/preview.webp`;
  await s3Client.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: previewKey,
      Body: previewBuffer,
      ContentType: "image/webp",
    })
  );

  return {
    thumbnailKey,
    previewKey,
    width: metadata.width || 0,
    height: metadata.height || 0,
  };
}

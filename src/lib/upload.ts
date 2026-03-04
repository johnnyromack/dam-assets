import { AssetType } from "@prisma/client";

const MIME_TYPE_MAP: Record<string, AssetType> = {
  "image/jpeg": AssetType.IMAGE,
  "image/png": AssetType.IMAGE,
  "image/gif": AssetType.IMAGE,
  "image/webp": AssetType.IMAGE,
  "image/svg+xml": AssetType.IMAGE,
  "image/tiff": AssetType.IMAGE,
  "image/bmp": AssetType.IMAGE,
  "video/mp4": AssetType.VIDEO,
  "video/webm": AssetType.VIDEO,
  "video/quicktime": AssetType.VIDEO,
  "video/x-msvideo": AssetType.VIDEO,
  "application/pdf": AssetType.DOCUMENT,
  "application/msword": AssetType.DOCUMENT,
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    AssetType.DOCUMENT,
  "application/vnd.ms-excel": AssetType.DOCUMENT,
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    AssetType.DOCUMENT,
  "application/vnd.ms-powerpoint": AssetType.DOCUMENT,
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    AssetType.DOCUMENT,
  "audio/mpeg": AssetType.AUDIO,
  "audio/wav": AssetType.AUDIO,
  "audio/ogg": AssetType.AUDIO,
  "audio/webm": AssetType.AUDIO,
};

export function getAssetType(mimeType: string): AssetType {
  return MIME_TYPE_MAP[mimeType] || AssetType.OTHER;
}

export function isImageMimeType(mimeType: string): boolean {
  return mimeType.startsWith("image/") && mimeType !== "image/svg+xml";
}

export function formatFileSize(bytes: number | bigint): string {
  const size = Number(bytes);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024)
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB
export const ACCEPTED_FILE_TYPES = Object.keys(MIME_TYPE_MAP);

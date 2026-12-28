import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

const allowedTypes = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"], ["image/avif", "avif"], ["image/gif", "gif"]]);

export async function createImageUpload(contentType: string, size: number) {
  const ext = allowedTypes.get(contentType);
  if (!ext) throw new Error("Use a JPG, PNG, WEBP, AVIF or GIF image.");
  if (!Number.isFinite(size) || size < 1 || size > 5 * 1024 * 1024) throw new Error("Image must be smaller than 5 MB.");
  const accountId = process.env.R2_ACCOUNT_ID;
  const bucket = process.env.R2_BUCKET;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const publicBase = process.env.R2_PUBLIC_BASE_URL;
  if (!accountId || !bucket || !accessKeyId || !secretAccessKey || !publicBase) throw new Error("Cloudflare R2 storage is not configured.");
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  const key = `cms/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
  const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: size });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 });
  return { uploadUrl, imageUrl: `${publicBase.replace(/\/$/, "")}/${key}`, key };
}

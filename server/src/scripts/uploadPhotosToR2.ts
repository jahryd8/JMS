import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';

const accountId = process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID || '';
const bucket = process.env.R2_BUCKET_NAME || '';

const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
  },
});

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (MIME[path.extname(entry.name).toLowerCase()]) out.push(full);
  }
  return out;
}

async function main() {
  const sourceDir = path.resolve(process.cwd(), 'photos-to-upload');
  const files = walk(sourceDir);

  for (const file of files) {
    const relKey = path.relative(sourceDir, file).replace(/\\/g, '/');
    const key = `photos/${relKey}`;
    const ext = path.extname(file).toLowerCase();

    await r2.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: fs.readFileSync(file),
        ContentType: MIME[ext],
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    console.log(`Uploaded ${key}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
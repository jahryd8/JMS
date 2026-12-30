import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const router = Router();
const prisma = new PrismaClient();

const R2_PUBLIC_URL = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || '';
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || '';
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || '';
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || '';

const hasR2Signing = Boolean(
  R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET_NAME
);

const r2Client = hasR2Signing
  ? new S3Client({
      region: 'auto',
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
    })
  : null;

async function getR2Url(key: string, expiresInSeconds = 900): Promise<string | null> {
  const cleanKey = key.replace(/^\/+/, '');
  if (r2Client) {
    const cmd = new GetObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: cleanKey,
    });
    return getSignedUrl(r2Client, cmd, { expiresIn: expiresInSeconds });
  }
  if (R2_PUBLIC_URL) {
    return `${R2_PUBLIC_URL}/${cleanKey}`;
  }
  return null;
}

// ============================================================
// GET /api/stream/cover/:songId — redirect to R2 / CDN cover art
// MUST be registered BEFORE /:songId so Express matches it first
// ============================================================
router.get('/cover/:songId', async (req: Request, res: Response) => {
  try {
    const rawSongId = req.params.songId;
    const songId = Array.isArray(rawSongId) ? rawSongId[0] : rawSongId;

    const song = await prisma.song.findUnique({ where: { id: songId } });
    if (!song || !song.coverKey) {
      return res.status(404).json({ error: 'Cover not found' });
    }

    const targetUrl = await getR2Url(song.coverKey, 3600);
    if (!targetUrl) {
      return res.status(500).json({ error: 'R2 storage not configured' });
    }

    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    return res.redirect(302, targetUrl);
  } catch (error) {
    console.error('[Stream] Cover redirect error:', error);
    if (!res.headersSent) return res.status(500).json({ error: 'Cover stream failed' });
    return res.end();
  }
});

// ============================================================
// GET /api/stream/:songId — redirect to signed R2 audio URL
// Registered AFTER /cover/:songId
// ============================================================
router.get('/:songId', async (req: Request, res: Response) => {
  try {
    const rawSongId = req.params.songId;
    const songId = Array.isArray(rawSongId) ? rawSongId[0] : rawSongId;
    if (!songId) return res.status(400).json({ error: 'Song ID is required' });

    const song = await prisma.song.findUnique({ where: { id: songId } });
    if (!song) return res.status(404).json({ error: 'Song not found' });

    const targetUrl = await getR2Url(song.fileKey, 900);
    if (!targetUrl) {
      return res.status(500).json({ error: 'R2 storage not configured' });
    }

    res.setHeader('Cache-Control', 'private, no-store');
    return res.redirect(302, targetUrl);
  } catch (error) {
    console.error('[Stream] Audio redirect error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Stream failed' });
    }
    return res.end();
  }
});

export default router;
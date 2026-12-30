import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const router = Router();
const prisma = new PrismaClient();

const R2_PUBLIC_URL = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID || '';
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

// Short-lived in-memory cache to cut DB queries & signing churn on repeat requests
interface CacheEntry {
  url: string;
  expiresAt: number;
}
const urlCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCachedUrl(cacheKey: string): string | null {
  const entry = urlCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    urlCache.delete(cacheKey);
    return null;
  }
  return entry.url;
}

function setCachedUrl(cacheKey: string, url: string, ttlMs = CACHE_TTL_MS): void {
  // Keep map bounded
  if (urlCache.size > 2000) {
    const oldestKey = urlCache.keys().next().value;
    if (oldestKey) urlCache.delete(oldestKey);
  }
  urlCache.set(cacheKey, { url, expiresAt: Date.now() + ttlMs });
}

async function getR2Url(
  key: string,
  expiresInSeconds = 900,
  cacheScope = 'media'
): Promise<string | null> {
  const cleanKey = key.replace(/^\/+/, '');
  const cacheKey = `${cacheScope}:${cleanKey}`;
  const cached = getCachedUrl(cacheKey);
  if (cached) return cached;

  if (r2Client) {
    const cmd = new GetObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: cleanKey,
    });
    const signed = await getSignedUrl(r2Client, cmd, { expiresIn: expiresInSeconds });
    // Expire cache slightly before the signed URL so clients never get a 403
    const safeTtlMs = Math.min(CACHE_TTL_MS, Math.max(30_000, (expiresInSeconds - 60) * 1000));
    setCachedUrl(cacheKey, signed, safeTtlMs);
    return signed;
  }

  if (R2_PUBLIC_URL) {
    const publicUrl = `${R2_PUBLIC_URL}/${cleanKey}`;
    setCachedUrl(cacheKey, publicUrl, 60 * 60 * 1000);
    return publicUrl;
  }

  return null;
}

function normalizeSongId(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// ============================================================
// GET /api/stream/cover/:songId — redirect to R2 / CDN cover art
// MUST be registered BEFORE /:songId so Express matches it first
// ============================================================
router.get('/cover/:songId', async (req: Request, res: Response) => {
  try {
    const songId = normalizeSongId(req.params.songId);
    if (!songId) {
      return res.status(400).json({ error: 'Song ID is required' });
    }

    const song = await prisma.song.findUnique({
      where: { id: songId },
      select: { coverKey: true },
    });

    if (!song || !song.coverKey) {
      return res.status(404).json({ error: 'Cover not found' });
    }

    const targetUrl = await getR2Url(song.coverKey, 3600, 'cover');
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
    const songId = normalizeSongId(req.params.songId);
    if (!songId) {
      return res.status(400).json({ error: 'Song ID is required' });
    }

    const song = await prisma.song.findUnique({
      where: { id: songId },
      select: { fileKey: true },
    });

    if (!song) {
      return res.status(404).json({ error: 'Song not found' });
    }

    const targetUrl = await getR2Url(song.fileKey, 900, 'audio');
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
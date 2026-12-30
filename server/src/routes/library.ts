import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

const R2_PUBLIC_URL = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');

// GET /api/library/songs?page=1&limit=20&search=...
router.get('/songs', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit as string, 10) || 20);
    const rawSearch = (req.query.search ?? req.query.q ?? '') as string;
    const searchQuery = rawSearch.toLowerCase().trim();

    const whereCondition = searchQuery
      ? {
          OR: [
            { title: { contains: searchQuery, mode: 'insensitive' as const } },
            { artist: { contains: searchQuery, mode: 'insensitive' as const } },
            { album: { contains: searchQuery, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [totalTracks, songs] = await Promise.all([
      prisma.song.count({ where: whereCondition }),
      prisma.song.findMany({
        where: whereCondition,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { title: 'asc' },
      }),
    ]);

    const formattedSongs = songs.map((song, idx) => {
      const cleanCoverKey = song.coverKey?.replace(/^\/+/, '');
       const coverPath = cleanCoverKey
        ? R2_PUBLIC_URL
          ? `${R2_PUBLIC_URL}/${cleanCoverKey}`
          : `/api/stream/cover/${song.id}`
        : undefined;
  
    return {
      id: song.id,
      index: (page - 1) * limit + idx,
      title: song.title,
      artist: song.artist,
      album: song.album || 'Unknown Album',
      duration: song.duration || 0,
      coverPath,
      audioUrl: `/api/stream/${song.id}`,
    };
   });

    res.json({
      page,
      limit,
      totalTracks,
      hasMore: (page - 1) * limit + songs.length < totalTracks,
      songs: formattedSongs,
    });
  } catch (error) {
    console.error('[Library] Database fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch library from database' });
  }
});

export default router;
import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Playlist, Song } from '../types';

const DEFAULT_PLAYLISTS: Playlist[] = [
  { id: 'pl-fav', name: 'Favourites', songIds: [], isSystem: true },
  { id: 'pl-vibe', name: 'Chill Vibes', songIds: [] },
];

export function usePlaylists(allSongs: Song[]) {
  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    const saved = localStorage.getItem('jms_playlists');
    return saved ? JSON.parse(saved) : DEFAULT_PLAYLISTS;
  });
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('jms_playlists', JSON.stringify(playlists));
  }, [playlists]);

  const favPlaylist = playlists.find((p) => p.id === 'pl-fav');
  const favoriteIds = useMemo(() => new Set(favPlaylist?.songIds || []), [favPlaylist]);

  const createPlaylist = useCallback(
    (onCreated: (playlistId: string) => void) => {
      if (!newPlaylistName.trim()) return;
      const newPl: Playlist = {
        id: `pl-${Date.now()}`,
        name: newPlaylistName.trim(),
        songIds: [],
      };
      setPlaylists((prev) => [...prev, newPl]);
      setNewPlaylistName('');
      setIsCreateModalOpen(false);
      onCreated(newPl.id);
    },
    [newPlaylistName]
  );

  const deletePlaylist = useCallback(
    (
      id: string,
      activePlaylistId: string | null,
      onResetActive: () => void,
      e: React.MouseEvent
    ) => {
      e.stopPropagation();
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      if (activePlaylistId === id) onResetActive();
    },
    []
  );

  const toggleSongInPlaylist = useCallback(
    (playlistId: string, songId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const exists = pl.songIds.includes(songId);
          return {
            ...pl,
            songIds: exists
              ? pl.songIds.filter((id) => id !== songId)
              : [...pl.songIds, songId],
          };
        })
      );
    },
    []
  );

  const removeFromActivePlaylist = useCallback(
    (activePlaylistId: string | null, songId: string, onDone: () => void, e: React.MouseEvent) => {
      e.stopPropagation();
      if (!activePlaylistId) return;
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id !== activePlaylistId
            ? pl
            : { ...pl, songIds: pl.songIds.filter((id) => id !== songId) }
        )
      );
      onDone();
    },
    []
  );

  const moveTrackInPlaylist = useCallback(
    (playlistId: string, songId: string, direction: 'up' | 'down', e: React.MouseEvent) => {
      e.stopPropagation();
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const idx = pl.songIds.indexOf(songId);
          if (idx === -1) return pl;
          const target = direction === 'up' ? idx - 1 : idx + 1;
          if (target < 0 || target >= pl.songIds.length) return pl;
          const updated = [...pl.songIds];
          const [moved] = updated.splice(idx, 1);
          updated.splice(target, 0, moved);
          return { ...pl, songIds: updated };
        })
      );
    },
    []
  );

  const toggleFavorite = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (!favPlaylist) return;
      toggleSongInPlaylist('pl-fav', id, e);
    },
    [favPlaylist, toggleSongInPlaylist]
  );

  const getPlaylistRealCount = useCallback(
    (pl: Playlist) => pl.songIds.filter((id) => allSongs.some((s) => s.id === id)).length,
    [allSongs]
  );

  return {
    playlists,
    favPlaylist,
    favoriteIds,
    newPlaylistName,
    setNewPlaylistName,
    isCreateModalOpen,
    setIsCreateModalOpen,
    createPlaylist,
    deletePlaylist,
    toggleSongInPlaylist,
    removeFromActivePlaylist,
    moveTrackInPlaylist,
    toggleFavorite,
    getPlaylistRealCount,
  };
}
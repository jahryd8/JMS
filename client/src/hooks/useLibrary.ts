import { useState, useEffect, useCallback } from 'react';
import { API_BASE, ITEMS_PER_BATCH } from '../constants';
import type { Song } from '../types';

interface UseLibraryOptions {
  authToken: string | null;
  hasRestoredLastTrack: boolean;
  setAllSongs: React.Dispatch<React.SetStateAction<Song[]>>;
  setPlaybackQueue: React.Dispatch<React.SetStateAction<Song[]>>;
  setVisibleCount: React.Dispatch<React.SetStateAction<number>>;
  onUnauthorized: () => void;
}

export function useLibrary({
  authToken,
  hasRestoredLastTrack,
  setAllSongs,
  setPlaybackQueue,
  setVisibleCount,
  onUnauthorized,
}: UseLibraryOptions) {
  const [isLoading, setIsLoading] = useState(false);
  const [libraryPage, setLibraryPage] = useState(1);
  const [hasMoreSongs, setHasMoreSongs] = useState(true);
  const [searchResults, setSearchResults] = useState<Song[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [dailyDateKey, setDailyDateKey] = useState(
    () => new Date().toISOString().slice(0, 10)
  );

  const fetchLibrary = useCallback(
    async (page = 1, append = false) => {
      if (!authToken) return;
      if (!navigator.onLine) {
        setIsLoading(false);
        return;
      }
      if (!append) setIsLoading(true);

      const tryFetch = async (): Promise<Response | null> => {
        try {
          return await fetch(
            `${API_BASE}/api/library/songs?page=${page}&limit=${ITEMS_PER_BATCH}`,
            { headers: { Authorization: `Bearer ${authToken}` } }
          );
        } catch {
          return null;
        }
      };

      try {
        let response = await tryFetch();
        if (!response) {
          await new Promise((r) => setTimeout(r, 5000));
          response = await tryFetch();
        }
        if (!response) return;

        if (response.ok) {
          const data = await response.json();
          const incomingSongs: Song[] = data.songs || [];

          if (append) {
            setAllSongs((prev) => {
              const seen = new Set(prev.map((s) => s.id));
              return [...prev, ...incomingSongs.filter((s) => !seen.has(s.id))];
            });
          } else {
            setAllSongs(incomingSongs);
            if (!hasRestoredLastTrack) setPlaybackQueue(incomingSongs);
          }

          setLibraryPage(page);
          setHasMoreSongs(
            typeof data.hasMore === 'boolean'
              ? data.hasMore
              : incomingSongs.length === ITEMS_PER_BATCH
          );
        } else if (response.status === 401 || response.status === 403) {
          onUnauthorized();
        }
      } finally {
        setIsLoading(false);
      }
    },
    [authToken, hasRestoredLastTrack, onUnauthorized, setAllSongs, setPlaybackQueue]
  );

  const handleLoadMoreLibrary = useCallback(() => {
    if (isLoading || !hasMoreSongs) return;
    setVisibleCount((prev) => prev + ITEMS_PER_BATCH);
    void fetchLibrary(libraryPage + 1, true);
  }, [fetchLibrary, hasMoreSongs, isLoading, libraryPage, setVisibleCount]);

  const searchLibrary = useCallback(
    async (query: string) => {
      const q = query.trim();
      if (!q) {
        setSearchResults(null);
        setIsSearching(false);
        return;
      }
      if (!authToken || !navigator.onLine) {
        setSearchResults(null);
        return;
      }

      setIsSearching(true);
      try {
        const res = await fetch(
          `${API_BASE}/api/library/songs?q=${encodeURIComponent(q)}&page=1&limit=50`,
          { headers: { Authorization: `Bearer ${authToken}` } }
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.songs || []);
        } else if (res.status === 401 || res.status === 403) {
          onUnauthorized();
        }
      } catch {
        setSearchResults(null);
      } finally {
        setIsSearching(false);
      }
    },
    [authToken, onUnauthorized]
  );

  const shuffleDailyPicks = useCallback(() => {
    setDailyDateKey(`${new Date().toISOString().slice(0, 10)}-${Date.now()}`);
  }, []);

  useEffect(() => {
    if (!authToken) return;
    setLibraryPage(1);
    setHasMoreSongs(true);
    void fetchLibrary(1, false);
  }, [authToken, fetchLibrary]);

  return {
    isLoading: isLoading || isSearching,
    libraryPage,
    hasMoreSongs,
    searchResults,
    dailyDateKey,
    fetchLibrary,
    handleLoadMoreLibrary,
    searchLibrary,
    shuffleDailyPicks,
  };
}
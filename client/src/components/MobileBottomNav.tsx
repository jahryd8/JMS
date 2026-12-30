import { Disc, Music, Heart, HardDriveDownload } from 'lucide-react';

interface Props {
  activeTab: string;
  activePlaylistId: string | null;
  accentText: string;
  playerBarClass: string;
  downloadsCount: number;
  onSelectTab: (tab: string) => void;
}

export default function MobileBottomNav({
  activeTab,
  activePlaylistId,
  accentText,
  playerBarClass,
  downloadsCount,
  onSelectTab,
}: Props) {
  const isTabActive = (tab: string) => activeTab === tab && !activePlaylistId;

  return (
    <nav
      className={`md:hidden fixed bottom-0 left-0 right-0 z-20 border-t backdrop-blur-md ${playerBarClass}`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex items-center justify-around py-2">
        <button
          onClick={() => onSelectTab('Discover')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium px-3 py-1 transition-colors ${
            isTabActive('Discover') ? accentText : 'text-slate-400'
          }`}
        >
          <Disc className="w-5 h-5" />Discover
        </button>
        <button
          onClick={() => onSelectTab('My Music')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium px-3 py-1 transition-colors ${
            isTabActive('My Music') ? accentText : 'text-slate-400'
          }`}
        >
          <Music className="w-5 h-5" />Library
        </button>
        <button
          onClick={() => onSelectTab('Favourites')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium px-3 py-1 transition-colors ${
            isTabActive('Favourites') ? accentText : 'text-slate-400'
          }`}
        >
          <Heart className="w-5 h-5" />Favourites
        </button>
        <button
          onClick={() => onSelectTab('Downloads')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium px-3 py-1 relative transition-colors ${
            isTabActive('Downloads') ? accentText : 'text-slate-400'
          }`}
        >
          <HardDriveDownload className="w-5 h-5" />Downloads
          {downloadsCount > 0 && (
            <span className="absolute top-0 right-1 w-4 h-4 rounded-full bg-indigo-500 text-white text-[9px] flex items-center justify-center font-bold">
              {downloadsCount}
            </span>
          )}
        </button>
      </div>
    </nav>
  );
}
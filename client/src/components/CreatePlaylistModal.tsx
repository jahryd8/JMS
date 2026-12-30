import { X } from 'lucide-react';

interface Props {
  darkMode: boolean;
  surfaceClass: string;
  borderClass: string;
  textMutedClass: string;
  name: string;
  onChangeName: (v: string) => void;
  onClose: () => void;
  onCreate: () => void;
}

export default function CreatePlaylistModal({
  darkMode,
  surfaceClass,
  borderClass,
  textMutedClass,
  name,
  onChangeName,
  onClose,
  onCreate,
}: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-sm p-6 rounded-2xl shadow-2xl border ${surfaceClass} ${borderClass}`}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">Create Playlist</h3>
          <button onClick={onClose} className={`p-1 rounded-md ${textMutedClass} hover:text-rose-500`}>
            <X className="w-5 h-5" />
          </button>
        </div>
        <input
          type="text"
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onCreate()}
          placeholder="Playlist name"
          className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none mb-6 border ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-white focus:border-blue-500'
              : 'bg-slate-50 border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'
          }`}
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              darkMode ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            Cancel
          </button>
          <button
            onClick={onCreate}
            className={`px-4 py-2 rounded-xl text-sm font-semibold text-white transition ${
              darkMode
                ? 'bg-blue-600 hover:bg-blue-700'
                : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700'
            }`}
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
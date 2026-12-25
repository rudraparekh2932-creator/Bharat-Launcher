import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import type { PatchNote } from '../types/launcher';
import { SafeImage } from './SafeImage';

interface PatchNotesViewProps {
  notes: PatchNote[];
  isOwner: boolean;
  onCreateNote: () => void;
  onEditNote: (note: PatchNote) => void;
  onDeleteNote: (note: PatchNote) => void;
  onRequestSignIn: () => void;
}

export function PatchNotesView({
  notes,
  isOwner,
  onCreateNote,
  onEditNote,
  onDeleteNote,
  onRequestSignIn,
}: PatchNotesViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#232833]">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F4F1]">
            Patch Notes
          </h1>
          <p className="text-sm text-[#98A1B0]">
            Release history, map updates, and mod compatibility changes for Bharat I in Bharat Launcher.
          </p>
        </div>

        <div className="shrink-0">
          {isOwner ? (
            <button
              type="button"
              onClick={onCreateNote}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Release Note
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#C5CCD8] bg-[#161A22] border border-[#2A313F] rounded-md hover:bg-[#1E242F] transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              Owner Sign-In to Post Notes
            </button>
          )}
        </div>
      </div>

      <div className="divide-y divide-[#232833] border-y border-[#232833]">
        {notes.map((note) => (
          <article key={note.id} className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 aspect-[16/10] rounded-lg overflow-hidden border border-[#242A35] bg-[#14181F]">
              <SafeImage
                src={note.imageUrl}
                alt={note.title}
                fallbackTitle={`Release v${note.version}`}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-[#8E97A6]">
                    <span className="text-amber-400">Build {note.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>{note.releaseDate}</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F4F1]">
                    {note.title}
                  </h2>
                </div>

                {isOwner && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditNote(note)}
                      aria-label={`Edit ${note.title}`}
                      className="p-2 text-[#A2AAB7] hover:text-amber-400 hover:bg-[#1C222C] rounded-md transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note)}
                      aria-label={`Delete ${note.title}`}
                      className="p-2 text-[#A2AAB7] hover:text-red-400 hover:bg-[#1C222C] rounded-md transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <p className="text-sm sm:text-base text-[#B6BECA] leading-relaxed">
                {note.summary}
              </p>

              {note.highlights.length > 0 && (
                <ul className="space-y-1.5 text-sm text-[#CFD5DF] list-disc list-inside">
                  {note.highlights.map((item, idx) => (
                    <li key={`${note.id}-h-${idx}`}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

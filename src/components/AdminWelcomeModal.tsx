import { useEffect, useState } from 'react';
import { Power, RotateCcw, ShieldCheck, X } from 'lucide-react';

interface AdminWelcomeModalProps {
  gameClosed: boolean;
  gameClosedMessage: string;
  saving: boolean;
  onSetGameClosed: (closed: boolean, message?: string) => Promise<void>;
  onClose: () => void;
}

export function AdminWelcomeModal({
  gameClosed,
  gameClosedMessage,
  saving,
  onSetGameClosed,
  onClose,
}: AdminWelcomeModalProps) {
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [reason, setReason] = useState(
    gameClosedMessage || 'The game is currently closed for maintenance.'
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleConfirmCloseGame = async () => {
    setError(null);
    try {
      await onSetGameClosed(true, reason.trim());
      setConfirmingClose(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not close the game.');
    }
  };

  const handleReopenGame = async () => {
    setError(null);
    try {
      await onSetGameClosed(false, '');
      setReason('The game is currently closed for maintenance.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reopen the game.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-welcome-title"
    >
      <button
        type="button"
        aria-label="Close welcome dialog"
        onClick={onClose}
        className="fixed inset-0 bg-black/75"
      />
      <div className="relative z-10 w-full max-w-md bg-[#13171E] border border-[#2A313E] rounded-lg overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-[#232833] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-amber-400">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-mono uppercase tracking-wider">Admin Access</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 -mr-2 text-[#9AA3B2] hover:text-[#F4F4F1] rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <h2
              id="admin-welcome-title"
              className="font-display text-4xl font-extrabold tracking-tight text-[#F4F4F1]"
            >
              Hello Rudra
            </h2>
            <p className="text-sm text-[#A5AEBD] leading-relaxed">
              {gameClosed
                ? 'The entire game is currently closed for players. You can reopen it anytime below.'
                : 'You are signed in as admin. You can manage mods, files, links, or close the entire game below.'}
            </p>
          </div>

          {confirmingClose && !gameClosed && (
            <div className="p-4 rounded-md bg-red-500/10 border border-red-500/30 space-y-3">
              <p className="text-xs font-semibold text-red-200">
                Close the entire game for all players?
              </p>
              <label htmlFor="close-game-reason" className="block text-xs text-red-200/80">
                Optional message shown while closed
              </label>
              <input
                id="close-game-reason"
                type="text"
                maxLength={240}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0D1015] border border-red-500/30 rounded-md text-[#F4F4F1] placeholder:text-[#667080] focus:border-red-400 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmingClose(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#C5CCD8] hover:text-[#F4F4F1]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleConfirmCloseGame}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-md hover:bg-red-500 transition-colors disabled:opacity-50"
                >
                  <Power className="w-3.5 h-3.5" />
                  {saving ? 'Closing...' : 'Confirm Close Game'}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-md px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#232833]">
            {gameClosed ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleReopenGame}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0C0E12] bg-emerald-400 rounded-md hover:bg-emerald-300 transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {saving ? 'Reopening...' : 'Reopen Game'}
              </button>
            ) : !confirmingClose ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmingClose(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-red-200 bg-red-500/15 border border-red-500/35 rounded-md hover:bg-red-500/25 transition-colors disabled:opacity-50"
              >
                <Power className="w-3.5 h-3.5" />
                Close Entire Game
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-xs font-bold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

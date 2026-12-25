import { ArrowLeft, ArrowUpRight, ShieldAlert } from 'lucide-react';
import type { RedirectLink } from '../types/launcher';
import { getDisplayHost, isSafeHttpUrl } from '../utils/launcherUtils';

interface RedirectInterstitialProps {
  slug: string;
  link: RedirectLink | null;
  onBack: () => void;
}

export function RedirectInterstitial({
  slug,
  link,
  onBack,
}: RedirectInterstitialProps) {
  const safe = link !== null && isSafeHttpUrl(link.url);

  return (
    <div className="min-h-screen bg-[#0C0E12] text-[#F4F4F1] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-[#14181F] border border-[#262C38] rounded-lg p-7 space-y-6">
        <div className="space-y-2">
          <p className="font-mono text-xs text-amber-400">
            Bharat Launcher · Redirect Link /?go={slug}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F4F4F1]">
            {safe ? link.label : 'Link Not Found'}
          </h1>
          <p className="text-sm text-[#A5AEBD] leading-relaxed">
            {safe
              ? link.description || 'You are leaving the launcher to open the verified destination below.'
              : 'No active redirect link matches this route, or the configured URL was blocked for safety.'}
          </p>
        </div>

        {safe ? (
          <div className="p-4 rounded-md bg-[#0E1117] border border-[#232936] space-y-1">
            <p className="text-xs text-[#8E97A6]">Verified destination host</p>
            <p className="text-sm font-semibold text-[#F4F4F1]">
              {getDisplayHost(link.url)}
            </p>
            <p className="font-mono text-xs text-[#9EA7B5] break-all pt-1">
              {link.url}
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-3 p-4 rounded-md bg-red-500/10 border border-red-500/25 text-xs text-red-300">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Check Links & Mirrors in the launcher to see active destinations.</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {safe && (
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors"
            >
              Open Destination
              <ArrowUpRight className="w-4 h-4" />
            </a>
          )}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#E5E9F0] bg-[#1C222C] border border-[#2D3646] rounded-md hover:bg-[#252C38] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Launcher
          </button>
        </div>
      </div>
    </div>
  );
}

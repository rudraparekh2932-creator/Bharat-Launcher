import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { RedirectLink } from '../types/launcher';
import { getDisplayHost, isSafeHttpUrl } from '../utils/launcherUtils';

interface LinksViewProps {
  links: RedirectLink[];
  isOwner: boolean;
  onCreateLink: () => void;
  onEditLink: (link: RedirectLink) => void;
  onDeleteLink: (link: RedirectLink) => void;
  onOpenLinkPreview: (slug: string) => void;
  onRequestSignIn: () => void;
}

export function LinksView({
  links,
  isOwner,
  onCreateLink,
  onEditLink,
  onDeleteLink,
  onOpenLinkPreview,
  onRequestSignIn,
}: LinksViewProps) {
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const handleCopyShareLink = async (slug: string) => {
    const shareUrl = `${window.location.origin}/?go=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug((curr) => (curr === slug ? null : curr)), 1800);
    } catch {
      setCopiedSlug(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#232833]">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F4F1]">
            Links & Mirrors
          </h1>
          <p className="text-sm text-[#98A1B0]">
            Control every destination the launcher and shareable redirect URLs send players to.
          </p>
        </div>

        <div className="shrink-0">
          {isOwner ? (
            <button
              type="button"
              onClick={onCreateLink}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Link
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#C5CCD8] bg-[#161A22] border border-[#2A313F] rounded-md hover:bg-[#1E242F] transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              Owner Sign-In to Edit Links
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto border border-[#232833] rounded-lg bg-[#12161C]">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-[#232833] text-xs font-medium text-[#8E97A6]">
              <th className="py-3.5 px-5">Label</th>
              <th className="py-3.5 px-4">Short Route</th>
              <th className="py-3.5 px-4">Destination</th>
              <th className="py-3.5 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#232833] text-sm">
            {links.map((link) => {
              const safe = isSafeHttpUrl(link.url);
              const copied = copiedSlug === link.slug;
              return (
                <tr key={link.id} className="hover:bg-[#171C24] transition-colors">
                  <td className="py-4 px-5 align-top">
                    <p className="font-semibold text-[#F4F4F1]">{link.label}</p>
                    <p className="text-xs text-[#8E97A6] mt-0.5">
                      {link.category}
                      {link.featured ? ' · Featured' : ''}
                    </p>
                    {link.description && (
                      <p className="text-xs text-[#9EA7B5] mt-1 max-w-xs">
                        {link.description}
                      </p>
                    )}
                  </td>
                  <td className="py-4 px-4 align-top font-mono text-xs text-amber-400 whitespace-nowrap">
                    /?go={link.slug}
                  </td>
                  <td className="py-4 px-4 align-top">
                    <p className="font-mono text-xs text-[#D5DCE6] max-w-sm truncate" title={link.url}>
                      {link.url}
                    </p>
                    <p className="text-xs text-[#7D8696] mt-0.5">
                      {safe ? getDisplayHost(link.url) : 'Blocked unsafe URL'}
                    </p>
                  </td>
                  <td className="py-4 px-5 align-top">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(link.slug)}
                        aria-label={`Copy redirect URL for ${link.label}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#CFD5DF] bg-[#1C222C] border border-[#2D3646] rounded-md hover:bg-[#252C38] transition-colors whitespace-nowrap"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>

                      {safe ? (
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${link.label}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap"
                        >
                          Open
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          onClick={() => onOpenLinkPreview(link.slug)}
                          aria-label={`Open ${link.label}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0C0E12] bg-amber-500 rounded-md opacity-40 whitespace-nowrap"
                        >
                          Open
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditLink(link)}
                            aria-label={`Edit ${link.label}`}
                            className="p-2 text-[#A2AAB7] hover:text-amber-400 hover:bg-[#212834] rounded-md transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLink(link)}
                            aria-label={`Delete ${link.label}`}
                            className="p-2 text-[#A2AAB7] hover:text-red-400 hover:bg-[#212834] rounded-md transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import {
  ArrowUpRight,
  Download,
  Lock,
  Pencil,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type {
  GameFile,
  LauncherConfig,
  LauncherView,
  ModItem,
  PatchNote,
  RedirectLink,
} from '../types/launcher';
import { getDisplayHost, isSafeHttpUrl, resolveRedirectLink } from '../utils/launcherUtils';
import { SafeImage } from './SafeImage';

interface DashboardViewProps {
  config: LauncherConfig;
  mods: ModItem[];
  files: GameFile[];
  links: RedirectLink[];
  patchNotes: PatchNote[];
  isAdmin: boolean;
  gameFilesRoot: string;
  scanningMods: boolean;
  busyModId: string | null;
  lastScanSummary: string | null;
  onNavigate: (view: LauncherView) => void;
  onEditConfig: () => void;
  onOpenLinkPreview: (slug: string) => void;
  onSelectFile: (fileId: string) => void;
  onScanMods: () => void;
  onOpenUploadMod: () => void;
  onToggleMod: (mod: ModItem) => void;
  onRequestAuth: () => void;
}

export function DashboardView({
  config,
  mods,
  files,
  links,
  patchNotes,
  isAdmin,
  gameFilesRoot,
  scanningMods,
  busyModId,
  lastScanSummary,
  onNavigate,
  onEditConfig,
  onOpenLinkPreview,
  onSelectFile,
  onScanMods,
  onOpenUploadMod,
  onToggleMod,
  onRequestAuth,
}: DashboardViewProps) {
  const enabledModsCount = mods.filter((m) => m.enabled).length;
  const playLink = resolveRedirectLink(links, config.primaryLaunchSlug);
  const installerLink = resolveRedirectLink(links, config.installerSlug);
  const featuredLinks = links.filter((l) => l.featured).slice(0, 5);
  const latestNotes = patchNotes.slice(0, 3);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative rounded-lg overflow-hidden border border-[#242A35] bg-[#14181F] min-h-[360px] lg:min-h-[410px] flex items-end">
        <SafeImage
          src={config.heroImageUrl}
          alt={config.title}
          fallbackTitle={config.title}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-[#0C0E12]/35 sm:bg-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0C0E12] via-[#0C0E12]/70 to-[#0C0E12]/25"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0C0E12]/90 via-[#0C0E12]/50 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums text-amber-300">
              <span>Build {config.buildVersion}</span>
              <span className="text-[#788190]" aria-hidden="true">·</span>
              <span>{config.installSize}</span>
              <span className="text-[#788190]" aria-hidden="true">·</span>
              <span>{enabledModsCount} Active Mods</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#F8F8F6] leading-[1.02] [text-wrap:balance]">
              {config.title}
            </h1>

            <p className="text-sm sm:text-base text-[#C7CDD7] leading-relaxed max-w-xl">
              {config.tagline}
            </p>

            {config.announcement && (
              <p className="text-xs sm:text-sm text-[#A5AEBD] pt-1">
                {config.announcement}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {config.gameClosed ? (
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-red-200 bg-red-500/15 border border-red-500/35 rounded-md cursor-not-allowed whitespace-nowrap shrink-0"
              >
                Game Closed
              </button>
            ) : playLink && isSafeHttpUrl(playLink.url) ? (
              <a
                href={playLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                {playLink.label}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('links')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Bharat I
              </button>
            )}

            {installerLink && (
              <button
                type="button"
                onClick={() => onOpenLinkPreview(installerLink.slug)}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#F4F4F1] bg-[#181D26]/90 border border-[#343C4B] rounded-md hover:bg-[#222936] transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                {installerLink.label}
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={onEditConfig}
                aria-label="Edit dashboard details"
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-[#E5E8EE] bg-[#181D26]/90 border border-[#343C4B] rounded-md hover:bg-[#222936] transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-4 h-4" />
                Edit Hero
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Compact 4-Column Overview Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-[#232833]">
        <div className="py-5 px-4 sm:px-6 space-y-1 border-b border-r lg:border-b-0 border-[#232833]">
          <p className="text-xs text-[#8E97A6]">Active Build</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#F4F4F1]">
            {config.buildVersion}
          </p>
          <p className="text-xs text-[#737C8C]">{config.installSize} install</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('mods')}
          className="py-5 px-4 sm:px-6 space-y-1 text-left border-b lg:border-b-0 lg:border-r border-[#232833] hover:bg-[#14181F] transition-colors"
        >
          <p className="text-xs text-[#8E97A6]">Deployed Mods</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#F4F4F1]">
            {enabledModsCount} / {mods.length}
          </p>
          <p className="text-xs text-amber-400">Open mod manager</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('files')}
          className="py-5 px-4 sm:px-6 space-y-1 text-left border-r border-[#232833] hover:bg-[#14181F] transition-colors"
        >
          <p className="text-xs text-[#8E97A6]">Game Files</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#F4F4F1]">
            {files.length}
          </p>
          <p className="text-xs text-amber-400">Inspect game files</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('links')}
          className="py-5 px-4 sm:px-6 space-y-1 text-left hover:bg-[#14181F] transition-colors"
        >
          <p className="text-xs text-[#8E97A6]">Play Destination</p>
          <p className="font-mono text-base sm:text-lg font-semibold text-[#F4F4F1] truncate">
            {playLink ? getDisplayHost(playLink.url) : 'Not set'}
          </p>
          <p className="text-xs text-amber-400">Manage destinations</p>
        </button>
      </section>

      {/* Embedded Dashboard Mod Manager Module */}
      <section className="border border-[#232833] rounded-lg bg-[#12161C] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232833] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#F4F4F1]">
              Mod Deployment Module
            </h2>
            <p className="text-xs text-[#8E97A6] font-mono">
              Target directory: {gameFilesRoot}/
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin ? (
              <>
                <button
                  type="button"
                  disabled={scanningMods}
                  onClick={onScanMods}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E5E9F0] bg-[#1C222C] border border-[#2D3646] rounded-md hover:bg-[#252C38] transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${scanningMods ? 'animate-spin' : ''}`} />
                  {scanningMods ? 'Scanning...' : 'Scan Mods'}
                </button>
                <button
                  type="button"
                  onClick={onOpenUploadMod}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Mod
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onRequestAuth}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#CFD5DF] bg-[#1A202A] border border-[#2D3646] rounded-md hover:bg-[#232A36] transition-colors whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                Admin Login to Scan & Deploy
              </button>
            )}
          </div>
        </div>

        {lastScanSummary && (
          <div className="px-5 py-2.5 bg-amber-500/10 border-b border-[#232833] text-xs text-amber-200 font-mono">
            {lastScanSummary}
          </div>
        )}

        <div className="divide-y divide-[#232833]">
          {mods.slice(0, 12).map((mod) => {
            const deployedCount = mod.deployedFiles?.length ?? 0;
            return (
              <div
                key={mod.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#171C24] transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <p className="text-sm font-semibold text-[#F4F4F1] truncate">
                      {mod.name}
                    </p>
                    <span className="text-xs font-mono text-[#7C8594]">
                      v{mod.version} · {mod.category}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#8E97A6] truncate">
                    {mod.enabled
                      ? `Deployed to ${mod.deployedFiles?.[0] ?? mod.installPath}`
                      : `Staged in mods_library/${mod.id}/ (${deployedCount} deployed)`}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-[#7C8594]">
                    {mod.size}
                  </span>
                  <button
                    type="button"
                    disabled={!isAdmin || busyModId === mod.id}
                    onClick={() => onToggleMod(mod)}
                    aria-label={`${mod.enabled ? 'Undeploy' : 'Deploy'} ${mod.name}`}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap disabled:cursor-not-allowed ${
                      mod.enabled
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                        : 'bg-[#1D232E] text-[#A2AAB7] border border-[#2C3444] hover:text-[#F4F4F1]'
                    }`}
                  >
                    {busyModId === mod.id
                      ? 'Working...'
                      : mod.enabled
                        ? 'Deployed'
                        : 'Deploy'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-[#232833] flex items-center justify-between text-xs text-[#8E97A6]">
          <span>
            {enabledModsCount} of {mods.length} mods currently deployed to {gameFilesRoot}/
          </span>
          <button
            type="button"
            onClick={() => onNavigate('mods')}
            className="text-amber-400 font-medium hover:text-amber-300 whitespace-nowrap"
          >
            View full mod manager
          </button>
        </div>
      </section>

      {/* Main Split: Release Highlights + Quick Destinations & Config */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <section className="xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#F4F4F1]">
              Latest Updates
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
            >
              View all notes
            </button>
          </div>

          <div className="divide-y divide-[#232833] border-y border-[#232833]">
            {latestNotes.map((note) => (
              <article
                key={note.id}
                className="py-5 flex flex-col sm:flex-row gap-4 items-start"
              >
                <div className="w-full sm:w-36 aspect-[4/3] rounded-md overflow-hidden border border-[#242A35] shrink-0 bg-[#14181F]">
                  <SafeImage
                    src={note.imageUrl}
                    alt={note.title}
                    fallbackTitle={`v${note.version}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E97A6] font-mono tabular-nums">
                    <span className="text-amber-400">v{note.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>{note.releaseDate}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#F4F4F1] leading-snug">
                    {note.title}
                  </h3>
                  <p className="text-sm text-[#9EA7B5] leading-relaxed line-clamp-2">
                    {note.summary}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="xl:col-span-5 space-y-8">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl font-bold tracking-wide text-[#F4F4F1]">
                Quick Links & Mirrors
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('links')}
                className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
              >
                Manage links
              </button>
            </div>

            <div className="divide-y divide-[#232833] border-y border-[#232833]">
              {featuredLinks.map((link) => {
                const safe = isSafeHttpUrl(link.url);
                if (safe) {
                  return (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#14181F] px-2 -mx-2 rounded-md transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F4F4F1] truncate">
                          {link.label}
                        </p>
                        <p className="text-xs text-[#8E97A6] font-mono truncate">
                          {link.category} · {getDisplayHost(link.url)}
                        </p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#8E97A6] shrink-0" />
                    </a>
                  );
                }
                return (
                  <button
                    key={link.id}
                    type="button"
                    disabled
                    onClick={() => onOpenLinkPreview(link.slug)}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-left px-2 -mx-2 rounded-md opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F4F4F1] truncate">
                        {link.label}
                      </p>
                      <p className="text-xs text-[#8E97A6] font-mono truncate">
                        {link.category} · Blocked unsafe URL
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#8E97A6] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl font-bold tracking-wide text-[#F4F4F1]">
                Key Game Files
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('files')}
                className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
              >
                Open editor
              </button>
            </div>

            <div className="divide-y divide-[#232833] border-y border-[#232833]">
              {files.slice(0, 4).map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onSelectFile(file.id)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#14181F] px-2 -mx-2 rounded-md transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-sm text-[#F4F4F1] truncate">
                      {file.folder}/{file.fileName}
                    </p>
                    <p className="text-xs text-[#8E97A6] truncate">
                      v{file.version} · {file.sizeLabel}
                    </p>
                  </div>
                  <SlidersHorizontal className="w-4 h-4 text-[#8E97A6] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

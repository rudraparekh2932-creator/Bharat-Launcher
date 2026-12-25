import { useMemo, useState } from 'react';
import {
  Car,
  ExternalLink,
  Layers,
  Lock,
  Map,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Search,
  TerminalSquare,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ModCategory, ModItem } from '../types/launcher';
import { MOD_CATEGORIES } from '../types/launcher';
import { filterMods, isSafeHttpUrl } from '../utils/launcherUtils';
import { SafeImage } from './SafeImage';
import { GameBridgePanel } from './GameBridgePanel';

const CATEGORY_VISUALS: Record<
  ModCategory,
  { icon: typeof Car; gradient: string; accent: string }
> = {
  Vehicles: {
    icon: Car,
    gradient: 'from-[#1F1A14] via-[#15181F] to-[#11151C]',
    accent: 'text-amber-400',
  },
  Maps: {
    icon: Map,
    gradient: 'from-[#131C22] via-[#14181F] to-[#1A1612]',
    accent: 'text-amber-300',
  },
  Textures: {
    icon: Layers,
    gradient: 'from-[#1B1821] via-[#14181F] to-[#12191E]',
    accent: 'text-amber-400',
  },
  Scripts: {
    icon: TerminalSquare,
    gradient: 'from-[#131B1A] via-[#14181F] to-[#1C1914]',
    accent: 'text-emerald-400',
  },
  Audio: {
    icon: Radio,
    gradient: 'from-[#1E1718] via-[#14181F] to-[#141A22]',
    accent: 'text-amber-400',
  },
};

function ModCoverArt({ mod, className = '' }: { mod: ModItem; className?: string }) {
  if (mod.imageUrl) {
    return (
      <SafeImage
        src={mod.imageUrl}
        alt={mod.name}
        fallbackTitle={`${mod.category} · v${mod.version}`}
        className={className}
      />
    );
  }
  const visual = CATEGORY_VISUALS[mod.category];
  const Icon = visual.icon;
  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${visual.gradient} flex flex-col justify-between p-5 relative overflow-hidden`}
      aria-label={`${mod.name} (${mod.category})`}
    >
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(244,244,241,0.35) 1px, transparent 0)',
          backgroundSize: '18px 18px',
        }}
        aria-hidden="true"
      />
      <div className="relative flex items-center justify-between">
        <span className="font-mono text-xs text-[#9EA7B5] tabular-nums">
          {mod.category}
        </span>
        <Icon className={`w-5 h-5 ${visual.accent}`} />
      </div>
      <div className="relative">
        <p className="font-display text-2xl font-bold tracking-tight text-[#F4F4F1] leading-none">
          {mod.name}
        </p>
        <p className="font-mono text-xs text-[#8E97A6] tabular-nums mt-1.5">
          v{mod.version} · {mod.size}
        </p>
      </div>
    </div>
  );
}

interface ModManagerViewProps {
  mods: ModItem[];
  isOwner: boolean;
  busyId: string | null;
  scanningMods: boolean;
  onScanMods: () => void;
  onOpenUploadMod: () => void;
  onToggleEnabled: (mod: ModItem) => void;
  onCreateMod: () => void;
  onEditMod: (mod: ModItem) => void;
  onDeleteMod: (mod: ModItem) => void;
  onRequestSignIn: () => void;
}

export function ModManagerView({
  mods,
  isOwner,
  busyId,
  scanningMods,
  onScanMods,
  onOpenUploadMod,
  onToggleEnabled,
  onCreateMod,
  onEditMod,
  onDeleteMod,
  onRequestSignIn,
}: ModManagerViewProps) {
  const [category, setCategory] = useState<ModCategory | 'All'>('All');
  const [query, setQuery] = useState('');
  const [selectedMod, setSelectedMod] = useState<ModItem | null>(null);

  const filtered = useMemo(
    () => filterMods(mods, category, query),
    [mods, category, query]
  );

  const enabledCount = mods.filter((m) => m.enabled).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#232833]">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F4F1]">
            Mod Manager
          </h1>
          <p className="text-sm text-[#98A1B0] tabular-nums">
            {enabledCount} enabled · {mods.length} total packs · Ordered by load priority
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isOwner ? (
            <>
              <button
                type="button"
                disabled={scanningMods}
                onClick={onScanMods}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E5E9F0] bg-[#1A202A] border border-[#2D3646] rounded-md hover:bg-[#242B38] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scanningMods ? 'animate-spin' : ''}`} />
                {scanningMods ? 'Scanning...' : 'Scan Mods'}
              </button>
              <button
                type="button"
                onClick={onOpenUploadMod}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#E5E9F0] bg-[#1F2734] border border-[#344055] rounded-md hover:bg-[#293345] transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                Upload Mod
              </button>
              <button
                type="button"
                onClick={onCreateMod}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Mod
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#C5CCD8] bg-[#161A22] border border-[#2A313F] rounded-md hover:bg-[#1E242F] transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              Admin Sign-In to Edit
            </button>
          )}
        </div>
      </div>

      <GameBridgePanel enabledModCount={enabledCount} />

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-[#14181F] border border-[#242A35] rounded-md"
          role="tablist"
          aria-label="Filter mods by category"
        >
          {(['All', ...MOD_CATEGORIES] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-[#0C0E12]'
                    : 'text-[#A2AAB7] hover:text-[#F4F4F1] hover:bg-[#1D232E]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#7C8594] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="mod-search" className="sr-only">
            Search mods
          </label>
          <input
            id="mod-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search mods or authors..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#14181F] border border-[#242A35] rounded-md text-[#F4F4F1] placeholder:text-[#737C8C] focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Mod List */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center border border-[#232833] rounded-lg bg-[#12161C] space-y-3">
          <p className="text-base font-medium text-[#E2E6ED]">No mods match your filter</p>
          <p className="text-sm text-[#8E97A6]">
            Try clearing the search query or switching to another category.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setQuery('');
            }}
            className="inline-flex items-center px-4 py-2 text-xs font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((mod) => (
            <article
              key={mod.id}
              className="flex flex-col bg-[#14181F] border border-[#242A35] rounded-lg overflow-hidden hover:border-[#363F50] transition-colors"
            >
              <button
                type="button"
                onClick={() => setSelectedMod(mod)}
                className="relative aspect-[16/9] w-full overflow-hidden bg-[#101319] text-left group"
              >
                <ModCoverArt
                  mod={mod}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </button>

              <div className="flex-1 p-5 flex flex-col gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#8E97A6] font-mono tabular-nums">
                    <span>
                      {mod.category} · v{mod.version}
                    </span>
                    <span>Order {mod.loadOrder}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedMod(mod)}
                    className="text-left block w-full"
                  >
                    <h2 className="text-base font-semibold text-[#F4F4F1] hover:text-amber-400 transition-colors line-clamp-1">
                      {mod.name}
                    </h2>
                  </button>

                  <p className="text-xs text-[#9EA7B5] leading-relaxed line-clamp-2">
                    {mod.summary}
                  </p>
                </div>

                <div className="text-xs text-[#7F8897] mt-auto pt-2 flex items-center gap-2 font-mono tabular-nums">
                  <span className="truncate">{mod.author}</span>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">{mod.size}</span>
                </div>

                <div className="pt-3 border-t border-[#222833] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!isOwner || busyId === mod.id}
                    onClick={() => onToggleEnabled(mod)}
                    aria-label={`${mod.enabled ? 'Disable' : 'Enable'} ${mod.name}`}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap disabled:cursor-not-allowed ${
                      mod.enabled
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                        : 'bg-[#1D232E] text-[#A2AAB7] border border-[#2C3444] hover:text-[#F4F4F1]'
                    }`}
                  >
                    {busyId === mod.id
                      ? 'Saving...'
                      : mod.enabled
                        ? 'Enabled'
                        : 'Disabled'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    {isSafeHttpUrl(mod.downloadUrl) && (
                      <a
                        href={mod.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Download ${mod.name}`}
                        className="p-2 text-[#A2AAB7] hover:text-[#F4F4F1] hover:bg-[#1E242F] rounded-md transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    {isOwner && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditMod(mod)}
                          aria-label={`Edit ${mod.name}`}
                          className="p-2 text-[#A2AAB7] hover:text-amber-400 hover:bg-[#1E242F] rounded-md transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMod(mod)}
                          aria-label={`Delete ${mod.name}`}
                          className="p-2 text-[#A2AAB7] hover:text-red-400 hover:bg-[#1E242F] rounded-md transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Mod Inspector Drawer */}
      {selectedMod && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mod-inspector-title"
        >
          <button
            type="button"
            aria-label="Close mod inspector"
            onClick={() => setSelectedMod(null)}
            className="fixed inset-0 bg-black/70"
          />
          <div className="relative z-10 w-full max-w-lg bg-[#12161C] border-l border-[#262C38] h-full flex flex-col overflow-y-auto">
            <div className="aspect-[16/9] w-full bg-[#0C0E12] relative shrink-0">
              <ModCoverArt
                mod={selectedMod}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedMod(null)}
                aria-label="Close details"
                className="absolute top-3 right-3 p-2 bg-[#0C0E12]/80 text-[#F4F4F1] rounded-md hover:bg-[#0C0E12]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 flex-1">
              <div className="space-y-2">
                <p className="text-xs font-mono tabular-nums text-amber-400">
                  {selectedMod.category} · v{selectedMod.version} · Load Order {selectedMod.loadOrder}
                </p>
                <h2
                  id="mod-inspector-title"
                  className="font-display text-3xl font-bold text-[#F4F4F1]"
                >
                  {selectedMod.name}
                </h2>
                <p className="text-sm text-[#B4BCC9] leading-relaxed">
                  {selectedMod.summary}
                </p>
              </div>

              <dl className="divide-y divide-[#232833] border-y border-[#232833] text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#8E97A6]">Status</dt>
                  <dd className={selectedMod.enabled ? 'text-emerald-300 font-medium' : 'text-[#A2AAB7]'}>
                    {selectedMod.enabled ? 'Enabled in loadout' : 'Disabled'}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#8E97A6]">Author</dt>
                  <dd className="text-[#F4F4F1]">{selectedMod.author}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-[#8E97A6]">Package Size</dt>
                  <dd className="font-mono tabular-nums text-[#F4F4F1]">{selectedMod.size}</dd>
                </div>
                <div className="py-3 space-y-1">
                  <dt className="text-[#8E97A6]">Install Path</dt>
                  <dd className="font-mono text-xs text-[#D3D8E1] break-all">
                    {selectedMod.installPath}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {isSafeHttpUrl(selectedMod.downloadUrl) && (
                  <a
                    href={selectedMod.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Download Mod Pack
                  </a>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedMod;
                      setSelectedMod(null);
                      onEditMod(target);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#F4F4F1] bg-[#1C222C] border border-[#2F3747] rounded-md hover:bg-[#252C38] transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                    Edit Mod
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

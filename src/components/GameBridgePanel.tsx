import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { type GameBridgeProbeResult, probeGameBridge } from '../lib/adminApi';

interface GameBridgePanelProps {
  enabledModCount: number;
}

export function GameBridgePanel({ enabledModCount }: GameBridgePanelProps) {
  const [probe, setProbe] = useState<GameBridgeProbeResult | null>(null);
  const [probing, setProbing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'manifest' | 'snippet' | null>(null);
  const [showSetup, setShowSetup] = useState(false);

  const manifestUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/public/mods-manifest`
      : '/api/public/mods-manifest';

  const integrationSnippet = `// Add this inside your Bharat I game app to load enabled mods from this launcher
const LAUNCHER_MANIFEST_URL = '${manifestUrl}';

export async function loadLauncherMods() {
  const res = await fetch(LAUNCHER_MANIFEST_URL);
  if (!res.ok) throw new Error('Could not load mod manifest');
  const manifest = await res.json();
  // manifest.mods contains all enabled mods sorted by loadOrder
  // Each file URL is relative to the launcher origin
  const origin = new URL(LAUNCHER_MANIFEST_URL).origin;
  return manifest.mods.map((mod) => ({
    ...mod,
    files: mod.files.map((f) => ({ ...f, downloadUrl: origin + f.url })),
  }));
}`;

  const runProbe = useCallback(async () => {
    setProbing(true);
    setProbeError(null);
    try {
      const result = await probeGameBridge();
      setProbe(result);
    } catch (err) {
      setProbeError(err instanceof Error ? err.message : 'Connection check failed.');
    } finally {
      setProbing(false);
    }
  }, []);

  useEffect(() => {
    runProbe();
  }, [runProbe]);

  const handleCopy = async (key: 'manifest' | 'snippet', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <section
      aria-label="Game Mod Bridge"
      className="border border-[#232833] rounded-lg bg-[#12161C] overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#232833] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h2 className="font-display text-xl font-bold tracking-wide text-[#F4F4F1]">
            Game Mod Bridge
          </h2>
          <p className="text-xs text-[#8E97A6]">
            Publishes {enabledModCount} enabled mod(s) over a read-only JSON feed for Bharat I.
          </p>
        </div>

        <button
          type="button"
          disabled={probing}
          onClick={runProbe}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E5E9F0] bg-[#1C222C] border border-[#2D3646] rounded-md hover:bg-[#252C38] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${probing ? 'animate-spin' : ''}`} />
          {probing ? 'Checking...' : 'Check Connection'}
        </button>
      </div>

      <div className="p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-md bg-[#0E1117] border border-[#232833] space-y-1.5 min-w-0">
            <p className="text-xs text-[#8E97A6]">Game Endpoint Status</p>
            {probeError ? (
              <p className="text-sm font-medium text-red-300">{probeError}</p>
            ) : probe ? (
              <>
                <p
                  className={`text-sm font-semibold ${
                    probe.modApiReady && probe.gameSyncStatus === 'synced'
                      ? 'text-emerald-300'
                      : probe.gameReachable
                        ? 'text-amber-300'
                        : 'text-red-300'
                  }`}
                >
                  {probe.modApiReady && probe.gameSyncStatus === 'synced'
                    ? `Mod API Connected (${probe.reportedModCount ?? 0} synced)`
                    : probe.modApiReady && probe.gameSyncStatus === 'offline'
                      ? 'Game Live — Launcher Offline to Bharat I'
                      : probe.gameReachable
                        ? 'Game Online — Waiting for Mod Sync'
                        : 'Game Unreachable'}
                </p>
                <p className="text-xs text-[#9EA7B5] leading-relaxed">{probe.message}</p>
                {probe.reportedLauncherUrl && probe.gameSyncStatus === 'offline' && (
                  <p className="font-mono text-[11px] text-amber-200/90 break-all pt-1">
                    Bharat I target: {probe.reportedLauncherUrl}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-[#9EA7B5]">Checking game endpoint...</p>
            )}
          </div>

          <div className="p-4 rounded-md bg-[#0E1117] border border-[#232833] space-y-2 min-w-0">
            <p className="text-xs text-[#8E97A6]">Launcher Mod Feed URL</p>
            <p
              className="font-mono text-xs text-[#E5E9F0] truncate"
              title={manifestUrl}
            >
              {manifestUrl}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopy('manifest', manifestUrl)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#CFD5DF] bg-[#1C222C] border border-[#2D3646] rounded-md hover:bg-[#252C38] transition-colors whitespace-nowrap"
              >
                {copiedKey === 'manifest' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedKey === 'manifest' ? 'Copied' : 'Copy URL'}
              </button>
              <a
                href="/api/public/mods-manifest"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-md hover:bg-amber-500/20 transition-colors whitespace-nowrap"
              >
                Open JSON
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-[#232833] pt-3">
          <button
            type="button"
            onClick={() => setShowSetup((v) => !v)}
            aria-expanded={showSetup}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors"
          >
            {showSetup ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
            How to connect Bharat I to this Mod Feed
          </button>

          {showSetup && (
            <div className="mt-3 space-y-3">
              <p className="text-xs text-[#A2AAB7] leading-relaxed">
                Paste this loader into your Bharat I project so the game fetches active mods and file downloads directly from this launcher.
              </p>
              <div className="relative rounded-md bg-[#0B0D12] border border-[#232833] overflow-hidden">
                <div className="px-3.5 py-2 border-b border-[#232833] flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#8E97A6]">loadLauncherMods.js</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('snippet', integrationSnippet)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#CFD5DF] bg-[#1C222C] border border-[#2D3646] rounded hover:bg-[#252C38] transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'snippet' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedKey === 'snippet' ? 'Copied' : 'Copy Code'}
                  </button>
                </div>
                <pre className="p-3.5 text-xs font-mono text-[#D5DCE6] overflow-x-auto leading-relaxed">
                  {integrationSnippet}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

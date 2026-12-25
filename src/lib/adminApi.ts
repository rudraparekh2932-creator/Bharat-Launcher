import type {
  FileFolder,
  GameFile,
  LauncherConfig,
  ModCategory,
  ModItem,
  PatchNote,
  RedirectLink,
} from '../types/launcher';

export interface ServerCatalogResponse {
  config: LauncherConfig;
  mods: (ModItem & {
    targetFolder?: FileFolder;
    sourceFiles?: { fileName: string; sizeBytes: number; checksum: string }[];
    deployedFiles?: string[];
  })[];
  gameFiles: (GameFile & { deployedByModId?: string })[];
  links: RedirectLink[];
  patchNotes: PatchNote[];
  gameFilesRoot: string;
}

export interface AdminAuthStatus {
  authenticated: boolean;
  setupRequired: boolean;
  envConfigured: boolean;
  expiresAt: number | null;
}

export interface ScanResult {
  scannedAt: string;
  totalMods: number;
  newlyDiscovered: string[];
  conflicts: string[];
  catalog: ServerCatalogResponse;
}

// Bearer token is held strictly in JS memory (never written to localStorage/sessionStorage)
let activeAdminToken: string | null = null;

export function setAdminTokenInMemory(token: string | null) {
  activeAdminToken = token;
}

export function getAdminTokenInMemory(): string | null {
  return activeAdminToken;
}

function buildHeaders(includeJson = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (activeAdminToken) headers['Authorization'] = `Bearer ${activeAdminToken}`;
  return headers;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof (data as { error?: string })?.error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchAuthStatus(): Promise<AdminAuthStatus> {
  const res = await fetch('/api/auth/status', { headers: buildHeaders(false) });
  return parseJsonOrThrow<AdminAuthStatus>(res);
}

export async function setupAdminPassword(password: string): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonOrThrow<{ token: string; expiresAt: number }>(res);
  setAdminTokenInMemory(data.token);
  return data;
}

export async function loginAdminWithPassword(password: string): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonOrThrow<{ token: string; expiresAt: number }>(res);
  setAdminTokenInMemory(data.token);
  return data;
}

export async function loginAdminWithToken(tokenInput: string): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: tokenInput }),
  });
  const data = await parseJsonOrThrow<{ token: string; expiresAt: number }>(res);
  setAdminTokenInMemory(data.token);
  return data;
}

export async function logoutAdmin(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: buildHeaders(false),
  }).catch(() => {});
  setAdminTokenInMemory(null);
}

export interface GameBridgeProbeResult {
  gameUrl: string;
  gameReachable: boolean;
  gameHttpStatus: number | null;
  modsEndpointUrl: string;
  modsEndpointStatus: number | null;
  modApiReady: boolean;
  gameSyncStatus?: 'synced' | 'offline' | 'unknown' | null;
  reportedLauncherUrl?: string | null;
  reportedModCount?: number | null;
  reportedError?: string | null;
  checkedAt: string;
  manifestPath: string;
  message: string;
}

export async function fetchServerCatalog(): Promise<ServerCatalogResponse> {
  const res = await fetch('/api/catalog', { headers: buildHeaders(false) });
  return parseJsonOrThrow<ServerCatalogResponse>(res);
}

export async function probeGameBridge(): Promise<GameBridgeProbeResult> {
  const res = await fetch('/api/game-bridge/probe', { headers: buildHeaders(false) });
  return parseJsonOrThrow<GameBridgeProbeResult>(res);
}

export async function scanModsDirectory(): Promise<ScanResult> {
  const res = await fetch('/api/mods/scan', {
    method: 'POST',
    headers: buildHeaders(false),
  });
  return parseJsonOrThrow<ScanResult>(res);
}

export async function uploadCustomMod(payload: {
  name: string;
  category: ModCategory;
  version: string;
  author: string;
  summary: string;
  targetFolder: FileFolder;
  fileName: string;
  contentBase64: string;
  autoDeploy: boolean;
}): Promise<{ mod: ModItem; catalog: ServerCatalogResponse }> {
  const res = await fetch('/api/mods/upload', {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ mod: ModItem; catalog: ServerCatalogResponse }>(res);
}

export async function toggleServerMod(
  id: string,
  enabled: boolean
): Promise<{ mod: ModItem; catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/mods/${encodeURIComponent(id)}/toggle`, {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify({ enabled }),
  });
  return parseJsonOrThrow<{ mod: ModItem; catalog: ServerCatalogResponse }>(res);
}

export async function saveServerMod(
  id: string,
  data: Partial<ModItem> & { targetFolder?: FileFolder }
): Promise<{ mod: ModItem; catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/mods/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: buildHeaders(true),
    body: JSON.stringify(data),
  });
  return parseJsonOrThrow<{ mod: ModItem; catalog: ServerCatalogResponse }>(res);
}

export async function deleteServerMod(id: string): Promise<{ catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/mods/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(false),
  });
  return parseJsonOrThrow<{ catalog: ServerCatalogResponse }>(res);
}

export async function createServerFile(payload: {
  fileName: string;
  folder: FileFolder;
  version: string;
  notes: string;
  downloadUrl: string;
  content: string;
}): Promise<{ file: GameFile; catalog: ServerCatalogResponse }> {
  const res = await fetch('/api/files', {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ file: GameFile; catalog: ServerCatalogResponse }>(res);
}

export async function updateServerFile(
  id: string,
  payload: Partial<GameFile>
): Promise<{ file: GameFile; catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/files/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ file: GameFile; catalog: ServerCatalogResponse }>(res);
}

export async function deleteServerFile(id: string): Promise<{ catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/files/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(false),
  });
  return parseJsonOrThrow<{ catalog: ServerCatalogResponse }>(res);
}

export async function saveServerLink(
  id: string,
  payload: Omit<RedirectLink, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<{ link: RedirectLink; catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/links/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ link: RedirectLink; catalog: ServerCatalogResponse }>(res);
}

export async function deleteServerLink(id: string): Promise<{ catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/links/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(false),
  });
  return parseJsonOrThrow<{ catalog: ServerCatalogResponse }>(res);
}

export async function saveServerConfig(
  payload: Omit<LauncherConfig, 'id' | 'updatedBy' | 'updatedAt'>
): Promise<{ config: LauncherConfig; catalog: ServerCatalogResponse }> {
  const res = await fetch('/api/config', {
    method: 'PUT',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ config: LauncherConfig; catalog: ServerCatalogResponse }>(res);
}

export async function saveServerNote(
  id: string,
  payload: Omit<PatchNote, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<{ note: PatchNote; catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ note: PatchNote; catalog: ServerCatalogResponse }>(res);
}

export async function deleteServerNote(id: string): Promise<{ catalog: ServerCatalogResponse }> {
  const res = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(false),
  });
  return parseJsonOrThrow<{ catalog: ServerCatalogResponse }>(res);
}

export async function setServerGameStatus(
  closed: boolean,
  message?: string
): Promise<{ gameClosed: boolean; gameClosedMessage: string; catalog: ServerCatalogResponse }> {
  const res = await fetch('/api/game/status', {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify({ closed, message: message ?? '' }),
  });
  return parseJsonOrThrow<{
    gameClosed: boolean;
    gameClosedMessage: string;
    catalog: ServerCatalogResponse;
  }>(res);
}

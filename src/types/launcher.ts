export const OWNER_EMAIL = 'rudraparekh2932@gmail.com';

export type ModCategory = 'Vehicles' | 'Maps' | 'Textures' | 'Scripts' | 'Audio';
export type FileFolder = 'root' | 'config' | 'data' | 'scripts' | 'vehicles' | 'mods';
export type GameFileType = 'ini' | 'json' | 'xml' | 'meta' | 'cfg' | 'txt' | 'archive';
export type LinkCategory = 'Launch' | 'Download' | 'Mirror' | 'Community' | 'Support';

export type LauncherView = 'dashboard' | 'mods' | 'files' | 'links' | 'notes';

export interface LauncherConfig {
  id: string;
  title: string;
  tagline: string;
  buildVersion: string;
  installSize: string;
  heroImageUrl: string;
  primaryLaunchSlug: string;
  installerSlug: string;
  announcement: string;
  gameClosed?: boolean;
  gameClosedMessage?: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface ModSourceFile {
  fileName: string;
  sizeBytes: number;
  checksum: string;
}

export interface ModItem {
  id: string;
  name: string;
  category: ModCategory;
  version: string;
  author: string;
  size: string;
  summary: string;
  installPath: string;
  targetFolder?: FileFolder;
  downloadUrl: string;
  imageUrl: string;
  enabled: boolean;
  loadOrder: number;
  sourceFiles?: ModSourceFile[];
  deployedFiles?: string[];
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameFile {
  id: string;
  fileName: string;
  folder: FileFolder;
  fileType: GameFileType;
  version: string;
  sizeLabel: string;
  checksum: string;
  notes: string;
  downloadUrl: string;
  content: string;
  deployedByModId?: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RedirectLink {
  id: string;
  slug: string;
  label: string;
  category: LinkCategory;
  url: string;
  description: string;
  featured: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PatchNote {
  id: string;
  version: string;
  title: string;
  releaseDate: string;
  summary: string;
  imageUrl: string;
  highlights: string[];
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const MOD_CATEGORIES: ModCategory[] = ['Vehicles', 'Maps', 'Textures', 'Scripts', 'Audio'];
export const FILE_FOLDERS: FileFolder[] = ['root', 'config', 'data', 'scripts', 'vehicles', 'mods'];
export const GAME_FILE_TYPES: GameFileType[] = ['ini', 'json', 'xml', 'meta', 'cfg', 'txt', 'archive'];
export const LINK_CATEGORIES: LinkCategory[] = ['Launch', 'Download', 'Mirror', 'Community', 'Support'];

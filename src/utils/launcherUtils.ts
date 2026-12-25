import type {
  FileFolder,
  GameFile,
  ModCategory,
  ModItem,
  RedirectLink,
} from '../types/launcher';
import { OWNER_EMAIL } from '../types/launcher';

export const BLUEPRINT_LIMITS = {
  titleMax: 80,
  taglineMax: 220,
  buildVersionMax: 32,
  fileNameMax: 96,
  fileContentMax: 40000,
  urlMax: 500,
  slugMax: 48,
  notesMax: 400,
  descriptionMax: 220,
  summaryMax: 400,
  patchSummaryMax: 500,
  idRegex: /^[a-zA-Z0-9_-]+$/,
  slugRegex: /^[a-z0-9-]+$/,
  fileNameRegex: /^[a-zA-Z0-9._-]+$/,
  buildVersionRegex: /^[a-zA-Z0-9._\- ]+$/,
  httpUrlRegex: /^https?:\/\/.+$/i,
  assetPathRegex: /^\/src\/assets\/images\/[a-zA-Z0-9_\-.]+$/,
} as const;

export function isOwnerUser(
  user: { email?: string | null; emailVerified?: boolean | null } | null | undefined
): boolean {
  if (!user || !user.email) return false;
  return user.emailVerified === true && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
}

export function sanitizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, BLUEPRINT_LIMITS.slugMax);
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > BLUEPRINT_LIMITS.urlMax) return false;
  if (!BLUEPRINT_LIMITS.httpUrlRegex.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeImageOrAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > BLUEPRINT_LIMITS.urlMax) return false;
  return BLUEPRINT_LIMITS.assetPathRegex.test(trimmed) || isSafeHttpUrl(trimmed);
}

export function getDisplayHost(url: string): string {
  if (!isSafeHttpUrl(url)) return 'Invalid URL';
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'External site';
  }
}

export function validateRedirectLinkInput(input: {
  slug: string;
  label: string;
  url: string;
  description: string;
}): string | null {
  const slug = input.slug.trim();
  const label = input.label.trim();
  const url = input.url.trim();
  const description = input.description.trim();

  if (slug.length < 2 || slug.length > BLUEPRINT_LIMITS.slugMax || !BLUEPRINT_LIMITS.slugRegex.test(slug)) {
    return 'Slug must be 2–48 lowercase letters, numbers, or hyphens.';
  }
  if (label.length < 2 || label.length > 64) {
    return 'Label must be between 2 and 64 characters.';
  }
  if (!isSafeHttpUrl(url)) {
    return 'Destination URL must start with http:// or https://.';
  }
  if (description.length > BLUEPRINT_LIMITS.descriptionMax) {
    return 'Description must be 220 characters or fewer.';
  }
  return null;
}

export function validateGameFileInput(input: {
  fileName: string;
  version: string;
  sizeLabel: string;
  downloadUrl: string;
  content: string;
  notes: string;
}): string | null {
  const fileName = input.fileName.trim();
  if (!fileName || fileName.length > BLUEPRINT_LIMITS.fileNameMax || !BLUEPRINT_LIMITS.fileNameRegex.test(fileName)) {
    return 'File name may only contain letters, numbers, dots, underscores, and hyphens.';
  }
  if (!input.version.trim() || input.version.trim().length > 24) {
    return 'Version must be 1–24 characters.';
  }
  if (!input.sizeLabel.trim() || input.sizeLabel.trim().length > 24) {
    return 'Size label must be 1–24 characters.';
  }
  if (input.downloadUrl.trim() && !isSafeHttpUrl(input.downloadUrl)) {
    return 'Mirror download URL must start with http:// or https://.';
  }
  if (input.content.length > BLUEPRINT_LIMITS.fileContentMax) {
    return 'File content cannot exceed 40,000 characters.';
  }
  if (input.notes.length > BLUEPRINT_LIMITS.notesMax) {
    return 'Notes must be 400 characters or fewer.';
  }
  return null;
}

export function validateModInput(input: {
  name: string;
  version: string;
  author: string;
  size: string;
  summary: string;
  installPath: string;
  downloadUrl: string;
  imageUrl: string;
  loadOrder: number;
}): string | null {
  if (input.name.trim().length < 2 || input.name.trim().length > 80) {
    return 'Mod name must be 2–80 characters.';
  }
  if (!input.version.trim() || input.version.trim().length > 24) {
    return 'Version is required (max 24 chars).';
  }
  if (!input.author.trim() || input.author.trim().length > 60) {
    return 'Author is required (max 60 chars).';
  }
  if (!input.size.trim() || input.size.trim().length > 24) {
    return 'Size is required (e.g. 420 MB).';
  }
  if (input.summary.trim().length < 2 || input.summary.trim().length > 400) {
    return 'Summary must be 2–400 characters.';
  }
  if (!input.installPath.trim() || input.installPath.trim().length > 160) {
    return 'Install path is required (max 160 chars).';
  }
  if (input.downloadUrl.trim() && !isSafeHttpUrl(input.downloadUrl)) {
    return 'Download URL must start with http:// or https://.';
  }
  if (input.imageUrl.trim() && !isSafeImageOrAssetUrl(input.imageUrl)) {
    return 'Preview image must be an http(s) URL or local /src/assets/images/ path.';
  }
  if (!Number.isFinite(input.loadOrder) || input.loadOrder < 0 || input.loadOrder > 10000) {
    return 'Load order must be a number between 0 and 10,000.';
  }
  return null;
}

export function filterMods(
  mods: ModItem[],
  category: ModCategory | 'All',
  query: string
): ModItem[] {
  const q = query.trim().toLowerCase();
  return [...mods]
    .filter((mod) => {
      if (category !== 'All' && mod.category !== category) return false;
      if (!q) return true;
      return (
        mod.name.toLowerCase().includes(q) ||
        mod.author.toLowerCase().includes(q) ||
        mod.summary.toLowerCase().includes(q) ||
        mod.category.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.loadOrder - b.loadOrder || a.name.localeCompare(b.name));
}

export function filterGameFiles(
  files: GameFile[],
  folder: FileFolder | 'all',
  query: string
): GameFile[] {
  const q = query.trim().toLowerCase();
  return [...files]
    .filter((file) => {
      if (folder !== 'all' && file.folder !== folder) return false;
      if (!q) return true;
      return (
        file.fileName.toLowerCase().includes(q) ||
        file.folder.toLowerCase().includes(q) ||
        file.notes.toLowerCase().includes(q) ||
        file.fileType.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.folder.localeCompare(b.folder) || a.fileName.localeCompare(b.fileName));
}

export function resolveRedirectLink(
  links: RedirectLink[],
  slug: string | null | undefined
): RedirectLink | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  return links.find((l) => l.slug.toLowerCase() === normalized && isSafeHttpUrl(l.url)) ?? null;
}

export function formatByteSize(byteLength: number): string {
  if (byteLength < 1024) return `${byteLength} B`;
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`;
  return `${(byteLength / (1024 * 1024)).toFixed(2)} MB`;
}

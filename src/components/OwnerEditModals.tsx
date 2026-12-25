import { useState } from 'react';
import { X } from 'lucide-react';
import type {
  FileFolder,
  GameFile,
  GameFileType,
  LauncherConfig,
  LinkCategory,
  ModCategory,
  ModItem,
  PatchNote,
  RedirectLink,
} from '../types/launcher';
import {
  FILE_FOLDERS,
  GAME_FILE_TYPES,
  LINK_CATEGORIES,
  MOD_CATEGORIES,
} from '../types/launcher';
import {
  BLUEPRINT_LIMITS,
  formatByteSize,
  isSafeImageOrAssetUrl,
  sanitizeSlug,
  validateGameFileInput,
  validateModInput,
  validateRedirectLinkInput,
} from '../utils/launcherUtils';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, children }: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="fixed inset-0 bg-black/75"
      />
      <div className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto scrollbar-subtle bg-[#13171E] border border-[#2A313E] rounded-lg">
        <div className="px-6 py-4 border-b border-[#232833] flex items-center justify-between gap-4 sticky top-0 bg-[#13171E] z-10">
          <h2 className="font-display text-2xl font-bold text-[#F4F4F1]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-[#9AA3B2] hover:text-[#F4F4F1] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 text-sm bg-[#0D1015] border border-[#282F3C] rounded-md text-[#F4F4F1] placeholder:text-[#667080] focus:border-amber-500 focus:outline-none';
const labelCls = 'block text-xs font-medium text-[#A2AAB7] mb-1.5';

export function LauncherConfigModal({
  config,
  links,
  saving,
  onSave,
  onClose,
}: {
  config: LauncherConfig;
  links: RedirectLink[];
  saving: boolean;
  onSave: (data: Omit<LauncherConfig, 'id' | 'updatedBy' | 'updatedAt'>) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(config.title);
  const [tagline, setTagline] = useState(config.tagline);
  const [buildVersion, setBuildVersion] = useState(config.buildVersion);
  const [installSize, setInstallSize] = useState(config.installSize);
  const [heroImageUrl, setHeroImageUrl] = useState(config.heroImageUrl);
  const [primaryLaunchSlug, setPrimaryLaunchSlug] = useState(config.primaryLaunchSlug);
  const [installerSlug, setInstallerSlug] = useState(config.installerSlug);
  const [announcement, setAnnouncement] = useState(config.announcement);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 2 || title.trim().length > BLUEPRINT_LIMITS.titleMax) {
      setError('Title must be 2–80 characters.');
      return;
    }
    if (tagline.trim().length < 2 || tagline.trim().length > BLUEPRINT_LIMITS.taglineMax) {
      setError('Tagline must be 2–220 characters.');
      return;
    }
    if (!BLUEPRINT_LIMITS.buildVersionRegex.test(buildVersion.trim())) {
      setError('Build version may only contain letters, numbers, dots, spaces, underscores, and hyphens.');
      return;
    }
    if (!heroImageUrl.trim() || !isSafeImageOrAssetUrl(heroImageUrl)) {
      setError('Hero image must be an http(s) URL or local /src/assets/images/ path.');
      return;
    }
    const cleanPlaySlug = sanitizeSlug(primaryLaunchSlug);
    const cleanInstallerSlug = sanitizeSlug(installerSlug);
    if (!cleanPlaySlug || !cleanInstallerSlug) {
      setError('Launch and installer link slugs are required.');
      return;
    }
    await onSave({
      title: title.trim(),
      tagline: tagline.trim(),
      buildVersion: buildVersion.trim(),
      installSize: installSize.trim(),
      heroImageUrl: heroImageUrl.trim(),
      primaryLaunchSlug: cleanPlaySlug,
      installerSlug: cleanInstallerSlug,
      announcement: announcement.trim(),
    });
  };

  return (
    <ModalShell title="Edit Dashboard Hero" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="cfg-title" className={labelCls}>Edition Title</label>
          <input id="cfg-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={inputCls} />
        </div>
        <div>
          <label htmlFor="cfg-tagline" className={labelCls}>Hero Tagline</label>
          <textarea id="cfg-tagline" rows={2} value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={220} className={inputCls} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cfg-build" className={labelCls}>Build Version</label>
            <input id="cfg-build" value={buildVersion} onChange={(e) => setBuildVersion(e.target.value)} maxLength={32} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label htmlFor="cfg-size" className={labelCls}>Install Size</label>
            <input id="cfg-size" value={installSize} onChange={(e) => setInstallSize(e.target.value)} maxLength={24} className={`${inputCls} font-mono`} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cfg-play-slug" className={labelCls}>Primary Play Button Link</label>
            <select id="cfg-play-slug" value={primaryLaunchSlug} onChange={(e) => setPrimaryLaunchSlug(e.target.value)} className={inputCls}>
              {links.map((l) => (
                <option key={l.id} value={l.slug}>{l.label} (/{l.slug})</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cfg-installer-slug" className={labelCls}>Secondary Download Link</label>
            <select id="cfg-installer-slug" value={installerSlug} onChange={(e) => setInstallerSlug(e.target.value)} className={inputCls}>
              {links.map((l) => (
                <option key={l.id} value={l.slug}>{l.label} (/{l.slug})</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="cfg-hero-url" className={labelCls}>Hero Banner URL or Local Asset Path</label>
          <input id="cfg-hero-url" value={heroImageUrl} onChange={(e) => setHeroImageUrl(e.target.value)} maxLength={500} className={`${inputCls} font-mono text-xs`} />
        </div>
        <div>
          <label htmlFor="cfg-announcement" className={labelCls}>Dashboard Notice (optional)</label>
          <textarea id="cfg-announcement" rows={2} value={announcement} onChange={(e) => setAnnouncement(e.target.value)} maxLength={280} className={inputCls} />
        </div>
        {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1]">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save Dashboard'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ModFormModal({
  initial,
  saving,
  onSave,
  onClose,
}: {
  initial: ModItem | null;
  saving: boolean;
  onSave: (id: string, data: Omit<ModItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onClose: () => void;
}) {
  const isNew = initial === null;
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<ModCategory>(initial?.category ?? 'Vehicles');
  const [version, setVersion] = useState(initial?.version ?? '1.0.0');
  const [author, setAuthor] = useState(initial?.author ?? 'RudraBuild');
  const [size, setSize] = useState(initial?.size ?? '120 MB');
  const [loadOrder, setLoadOrder] = useState(String(initial?.loadOrder ?? 60));
  const [installPath, setInstallPath] = useState(initial?.installPath ?? 'mods/update/x64/dlcpacks/custom');
  const [downloadUrl, setDownloadUrl] = useState(initial?.downloadUrl ?? '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [summary, setSummary] = useState(initial?.summary ?? '');
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedOrder = Number(loadOrder);
    const validationError = validateModInput({
      name,
      version,
      author,
      size,
      summary,
      installPath,
      downloadUrl,
      imageUrl,
      loadOrder: parsedOrder,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    const id = initial?.id ?? (sanitizeSlug(name) || `mod-${Date.now()}`);
    await onSave(
      id,
      {
        name: name.trim(),
        category,
        version: version.trim(),
        author: author.trim(),
        size: size.trim(),
        summary: summary.trim(),
        installPath: installPath.trim(),
        downloadUrl: downloadUrl.trim(),
        imageUrl: imageUrl.trim(),
        enabled,
        loadOrder: parsedOrder,
      },
      isNew
    );
  };

  return (
    <ModalShell title={isNew ? 'Add Mod Pack' : 'Edit Mod Pack'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="mod-name" className={labelCls}>Mod Name</label>
            <input id="mod-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={inputCls} />
          </div>
          <div>
            <label htmlFor="mod-category" className={labelCls}>Category</label>
            <select id="mod-category" value={category} onChange={(e) => setCategory(e.target.value as ModCategory)} className={inputCls}>
              {MOD_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="mod-version" className={labelCls}>Version</label>
            <input id="mod-version" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={24} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label htmlFor="mod-size" className={labelCls}>Size</label>
            <input id="mod-size" value={size} onChange={(e) => setSize(e.target.value)} maxLength={24} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label htmlFor="mod-order" className={labelCls}>Load Order</label>
            <input id="mod-order" type="number" min={0} max={10000} value={loadOrder} onChange={(e) => setLoadOrder(e.target.value)} className={`${inputCls} font-mono`} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="mod-author" className={labelCls}>Author</label>
            <input id="mod-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} className={inputCls} />
          </div>
          <div>
            <label htmlFor="mod-path" className={labelCls}>Install Path</label>
            <input id="mod-path" value={installPath} onChange={(e) => setInstallPath(e.target.value)} maxLength={160} className={`${inputCls} font-mono text-xs`} />
          </div>
        </div>
        <div>
          <label htmlFor="mod-url" className={labelCls}>Download URL (optional)</label>
          <input id="mod-url" type="url" value={downloadUrl} onChange={(e) => setDownloadUrl(e.target.value)} placeholder="https://..." maxLength={500} className={`${inputCls} font-mono text-xs`} />
        </div>
        <div>
          <label htmlFor="mod-image" className={labelCls}>Cover Image URL or Asset Path (optional)</label>
          <input id="mod-image" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} maxLength={500} className={`${inputCls} font-mono text-xs`} />
        </div>
        <div>
          <label htmlFor="mod-summary" className={labelCls}>Summary</label>
          <textarea id="mod-summary" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={400} className={inputCls} />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#CFD5DF]">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="accent-amber-500" />
          Enable this mod in the active loadout
        </label>
        {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1]">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 disabled:opacity-50">
            {saving ? 'Saving...' : isNew ? 'Add Mod' : 'Save Changes'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function NewGameFileModal({
  saving,
  onSave,
  onClose,
}: {
  saving: boolean;
  onSave: (id: string, data: Omit<GameFile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onClose: () => void;
}) {
  const [fileName, setFileName] = useState('custom_config.ini');
  const [folder, setFolder] = useState<FileFolder>('config');
  const [fileType, setFileType] = useState<GameFileType>('ini');
  const [version, setVersion] = useState('1.0.0');
  const [checksum, setChecksum] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [content, setContent] = useState('[Settings]\nEnabled=true\n');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const sizeLabel = formatByteSize(new TextEncoder().encode(content).length);
    const validationError = validateGameFileInput({
      fileName,
      version,
      sizeLabel,
      downloadUrl,
      content,
      notes,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    const id = sanitizeSlug(`${folder}-${fileName.replace(/\./g, '-')}`) || `file-${Date.now()}`;
    await onSave(id, {
      fileName: fileName.trim(),
      folder,
      fileType,
      version: version.trim(),
      sizeLabel,
      checksum: checksum.trim(),
      notes: notes.trim(),
      downloadUrl: downloadUrl.trim(),
      content,
    });
  };

  return (
    <ModalShell title="Create Game File" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="gf-name" className={labelCls}>File Name</label>
            <input id="gf-name" value={fileName} onChange={(e) => setFileName(e.target.value)} maxLength={96} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label htmlFor="gf-version" className={labelCls}>Version</label>
            <input id="gf-version" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={24} className={`${inputCls} font-mono`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="gf-folder" className={labelCls}>Folder</label>
            <select id="gf-folder" value={folder} onChange={(e) => setFolder(e.target.value as FileFolder)} className={inputCls}>
              {FILE_FOLDERS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="gf-type" className={labelCls}>Format</label>
            <select id="gf-type" value={fileType} onChange={(e) => setFileType(e.target.value as GameFileType)} className={inputCls}>
              {GAME_FILE_TYPES.map((t) => <option key={t} value={t}>{t.toUpperCase()}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="gf-checksum" className={labelCls}>Checksum (optional)</label>
            <input id="gf-checksum" value={checksum} onChange={(e) => setChecksum(e.target.value)} maxLength={64} className={`${inputCls} font-mono text-xs`} />
          </div>
          <div>
            <label htmlFor="gf-url" className={labelCls}>Mirror URL (optional)</label>
            <input id="gf-url" type="url" value={downloadUrl} onChange={(e) => setDownloadUrl(e.target.value)} placeholder="https://..." maxLength={500} className={`${inputCls} font-mono text-xs`} />
          </div>
        </div>
        <div>
          <label htmlFor="gf-notes" className={labelCls}>Notes</label>
          <input id="gf-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={400} className={inputCls} />
        </div>
        <div>
          <label htmlFor="gf-content" className={labelCls}>Initial File Contents</label>
          <textarea id="gf-content" rows={6} value={content} onChange={(e) => setContent(e.target.value)} spellCheck={false} className={`${inputCls} font-mono text-xs`} />
        </div>
        {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1]">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 disabled:opacity-50">
            {saving ? 'Creating...' : 'Create File'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function RedirectLinkModal({
  initial,
  saving,
  onSave,
  onClose,
}: {
  initial: RedirectLink | null;
  saving: boolean;
  onSave: (id: string, data: Omit<RedirectLink, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onClose: () => void;
}) {
  const isNew = initial === null;
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [label, setLabel] = useState(initial?.label ?? '');
  const [category, setCategory] = useState<LinkCategory>(initial?.category ?? 'Mirror');
  const [url, setUrl] = useState(initial?.url ?? 'https://');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [featured, setFeatured] = useState(initial?.featured ?? true);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanSlug = sanitizeSlug(slug);
    const validationError = validateRedirectLinkInput({
      slug: cleanSlug,
      label,
      url,
      description,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    const id = initial?.id ?? `link-${cleanSlug}`;
    await onSave(
      id,
      {
        slug: cleanSlug,
        label: label.trim(),
        category,
        url: url.trim(),
        description: description.trim(),
        featured,
      },
      isNew
    );
  };

  return (
    <ModalShell title={isNew ? 'Add Redirect Link' : 'Edit Redirect Link'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="lnk-label" className={labelCls}>Button Label</label>
            <input id="lnk-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={64} className={inputCls} />
          </div>
          <div>
            <label htmlFor="lnk-slug" className={labelCls}>Short Slug (/?go=...)</label>
            <input id="lnk-slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="play" maxLength={48} className={`${inputCls} font-mono`} />
          </div>
        </div>
        <div>
          <label htmlFor="lnk-cat" className={labelCls}>Category</label>
          <select id="lnk-cat" value={category} onChange={(e) => setCategory(e.target.value as LinkCategory)} className={inputCls}>
            {LINK_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="lnk-url" className={labelCls}>Destination URL (http:// or https://)</label>
          <input id="lnk-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={500} className={`${inputCls} font-mono text-xs`} />
        </div>
        <div>
          <label htmlFor="lnk-desc" className={labelCls}>Description</label>
          <textarea id="lnk-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={220} className={inputCls} />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#CFD5DF]">
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-amber-500" />
          Show in Dashboard Quick Links
        </label>
        {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1]">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 disabled:opacity-50">
            {saving ? 'Saving...' : isNew ? 'Add Link' : 'Save Link'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function PatchNoteModal({
  initial,
  saving,
  onSave,
  onClose,
}: {
  initial: PatchNote | null;
  saving: boolean;
  onSave: (id: string, data: Omit<PatchNote, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onClose: () => void;
}) {
  const isNew = initial === null;
  const [version, setVersion] = useState(initial?.version ?? '2.4.2');
  const [releaseDate, setReleaseDate] = useState(initial?.releaseDate ?? 'December 2026');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [summary, setSummary] = useState(initial?.summary ?? '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [highlightsText, setHighlightsText] = useState((initial?.highlights ?? []).join('\n'));
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!version.trim() || title.trim().length < 2 || summary.trim().length < 2) {
      setError('Version, title, and summary are required.');
      return;
    }
    if (imageUrl.trim() && !isSafeImageOrAssetUrl(imageUrl)) {
      setError('Image must be an http(s) URL or local /src/assets/images/ path.');
      return;
    }
    const highlights = highlightsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 10)
      .map((line) => line.slice(0, 200));
    const id = initial?.id ?? `patch-${sanitizeSlug(version) || Date.now()}`;
    await onSave(
      id,
      {
        version: version.trim().slice(0, 24),
        releaseDate: releaseDate.trim().slice(0, 32),
        title: title.trim().slice(0, 100),
        summary: summary.trim().slice(0, 500),
        imageUrl: imageUrl.trim(),
        highlights,
      },
      isNew
    );
  };

  return (
    <ModalShell title={isNew ? 'New Release Note' : 'Edit Release Note'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="pn-version" className={labelCls}>Version</label>
            <input id="pn-version" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={24} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label htmlFor="pn-date" className={labelCls}>Release Date</label>
            <input id="pn-date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} maxLength={32} className={inputCls} />
          </div>
        </div>
        <div>
          <label htmlFor="pn-title" className={labelCls}>Headline</label>
          <input id="pn-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} className={inputCls} />
        </div>
        <div>
          <label htmlFor="pn-summary" className={labelCls}>Summary</label>
          <textarea id="pn-summary" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={500} className={inputCls} />
        </div>
        <div>
          <label htmlFor="pn-image" className={labelCls}>Preview Image URL (optional)</label>
          <input id="pn-image" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} maxLength={500} className={`${inputCls} font-mono text-xs`} />
        </div>
        <div>
          <label htmlFor="pn-highlights" className={labelCls}>Highlights (one per line, max 10)</label>
          <textarea id="pn-highlights" rows={4} value={highlightsText} onChange={(e) => setHighlightsText(e.target.value)} className={inputCls} />
        </div>
        {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1]">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 disabled:opacity-50">
            {saving ? 'Saving...' : isNew ? 'Publish Note' : 'Save Note'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

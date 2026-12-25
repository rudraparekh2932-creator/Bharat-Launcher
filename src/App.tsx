import { useCallback, useEffect, useState } from 'react';
import { Menu, Play, ShieldCheck, X } from 'lucide-react';
import {
  DEFAULT_GAME_FILES,
  DEFAULT_LAUNCHER_CONFIG,
  DEFAULT_LINKS,
  DEFAULT_MODS,
  DEFAULT_PATCH_NOTES,
} from './data/seedData';
import type {
  FileFolder,
  GameFile,
  LauncherConfig,
  LauncherView,
  ModCategory,
  ModItem,
  PatchNote,
  RedirectLink,
} from './types/launcher';
import {
  type AdminAuthStatus,
  createServerFile,
  deleteServerFile,
  deleteServerLink,
  deleteServerMod,
  deleteServerNote,
  fetchAuthStatus,
  fetchServerCatalog,
  loginAdminWithPassword,
  loginAdminWithToken,
  logoutAdmin,
  saveServerConfig,
  saveServerLink,
  saveServerMod,
  saveServerNote,
  scanModsDirectory,
  setServerGameStatus,
  setupAdminPassword,
  toggleServerMod,
  updateServerFile,
  uploadCustomMod,
} from './lib/adminApi';
import { isSafeHttpUrl, resolveRedirectLink } from './utils/launcherUtils';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { ModManagerView } from './components/ModManagerView';
import { GameFilesView } from './components/GameFilesView';
import { LinksView } from './components/LinksView';
import { PatchNotesView } from './components/PatchNotesView';
import { RedirectInterstitial } from './components/RedirectInterstitial';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AdminWelcomeModal } from './components/AdminWelcomeModal';
import { UploadModModal } from './components/UploadModModal';
import {
  LauncherConfigModal,
  ModFormModal,
  NewGameFileModal,
  PatchNoteModal,
  RedirectLinkModal,
} from './components/OwnerEditModals';

const VIEW_LABELS: Record<LauncherView, string> = {
  dashboard: 'Dashboard',
  mods: 'Mod Manager',
  files: 'Game Files',
  links: 'Links & Mirrors',
  notes: 'Patch Notes',
};

type ConfirmDeleteState =
  | { type: 'mod'; item: ModItem }
  | { type: 'file'; item: GameFile }
  | { type: 'link'; item: RedirectLink }
  | { type: 'note'; item: PatchNote }
  | null;

function LauncherApp() {
  const [activeView, setActiveView] = useState<LauncherView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [redirectSlug, setRedirectSlug] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('go');
  });

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus>({
    authenticated: false,
    setupRequired: false,
    envConfigured: false,
    expiresAt: null,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [welcomeModalOpen, setWelcomeModalOpen] = useState(false);
  const [uploadModOpen, setUploadModOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [gameFilesRoot, setGameFilesRoot] = useState('game_data/game_files');
  const [config, setConfig] = useState<LauncherConfig>(DEFAULT_LAUNCHER_CONFIG);
  const [mods, setMods] = useState<ModItem[]>(DEFAULT_MODS);
  const [files, setFiles] = useState<GameFile[]>(DEFAULT_GAME_FILES);
  const [links, setLinks] = useState<RedirectLink[]>(DEFAULT_LINKS);
  const [patchNotes, setPatchNotes] = useState<PatchNote[]>(DEFAULT_PATCH_NOTES);

  const [saving, setSaving] = useState(false);
  const [scanningMods, setScanningMods] = useState(false);
  const [lastScanSummary, setLastScanSummary] = useState<string | null>(null);
  const [busyModId, setBusyModId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [editingConfig, setEditingConfig] = useState(false);
  const [editingMod, setEditingMod] = useState<ModItem | 'new' | null>(null);
  const [creatingFile, setCreatingFile] = useState(false);
  const [editingLink, setEditingLink] = useState<RedirectLink | 'new' | null>(null);
  const [editingNote, setEditingNote] = useState<PatchNote | 'new' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState>(null);

  const isAdmin = authStatus.authenticated;

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3800);
  }, []);

  const applyCatalog = useCallback(
    (snap: {
      config: LauncherConfig;
      mods: ModItem[];
      gameFiles: GameFile[];
      links: RedirectLink[];
      patchNotes: PatchNote[];
      gameFilesRoot?: string;
    }) => {
      setConfig(snap.config);
      setMods(snap.mods);
      setFiles(snap.gameFiles);
      setLinks(snap.links);
      setPatchNotes(snap.patchNotes);
      if (snap.gameFilesRoot) setGameFilesRoot(snap.gameFilesRoot);
    },
    []
  );

  const loadInitialState = useCallback(async () => {
    try {
      const [status, catalog] = await Promise.all([
        fetchAuthStatus(),
        fetchServerCatalog(),
      ]);
      setAuthStatus(status);
      applyCatalog(catalog);
    } catch {
      showToast('error', 'Could not reach launcher backend; showing cached view.');
    } finally {
      setLoading(false);
    }
  }, [applyCatalog, showToast]);

  useEffect(() => {
    loadInitialState();
  }, [loadInitialState]);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
    } catch {
      // keep previous status
    }
  }, []);

  const handleSetupPassword = async (password: string) => {
    await setupAdminPassword(password);
    await refreshAuthStatus();
    setWelcomeModalOpen(true);
    showToast('success', 'Admin password saved and unlocked.');
  };

  const handleLoginPassword = async (password: string) => {
    await loginAdminWithPassword(password);
    await refreshAuthStatus();
    setWelcomeModalOpen(true);
    showToast('success', 'Admin access unlocked.');
  };

  const handleLoginToken = async (token: string) => {
    await loginAdminWithToken(token);
    await refreshAuthStatus();
    setWelcomeModalOpen(true);
    showToast('success', 'Admin token verified.');
  };

  const handleLockAdmin = async () => {
    setWelcomeModalOpen(false);
    await logoutAdmin();
    await refreshAuthStatus();
    showToast('success', 'Admin session locked.');
  };

  const handleSetGameClosed = async (closed: boolean, message?: string) => {
    setSaving(true);
    try {
      const result = await setServerGameStatus(closed, message);
      applyCatalog(result.catalog);
      showToast(
        'success',
        closed
          ? 'Entire game closed for players.'
          : 'Game reopened for players.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleScanMods = async () => {
    if (!isAdmin) {
      setAuthModalOpen(true);
      return;
    }
    setScanningMods(true);
    try {
      const result = await scanModsDirectory();
      applyCatalog(result.catalog);
      const summary = `Scanned ${result.totalMods} mod pack(s) · ${result.newlyDiscovered.length} newly discovered · ${result.conflicts.length} file conflict(s).`;
      setLastScanSummary(summary);
      showToast('success', summary);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Mod scan failed.');
    } finally {
      setScanningMods(false);
    }
  };

  const handleUploadCustomMod = async (payload: {
    name: string;
    category: ModCategory;
    version: string;
    author: string;
    summary: string;
    targetFolder: FileFolder;
    fileName: string;
    contentBase64: string;
    autoDeploy: boolean;
  }) => {
    setSaving(true);
    try {
      const result = await uploadCustomMod(payload);
      applyCatalog(result.catalog);
      showToast(
        'success',
        payload.autoDeploy
          ? `Uploaded and deployed ${payload.fileName} to ${payload.targetFolder}/.`
          : `Uploaded ${payload.fileName} to mods library.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMod = async (mod: ModItem) => {
    if (!isAdmin) {
      setAuthModalOpen(true);
      return;
    }
    setBusyModId(mod.id);
    try {
      const result = await toggleServerMod(mod.id, !mod.enabled);
      applyCatalog(result.catalog);
      showToast(
        'success',
        !mod.enabled
          ? `Deployed ${mod.name} into game_files.`
          : `Undeployed ${mod.name} from game_files.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not toggle mod.');
    } finally {
      setBusyModId(null);
    }
  };

  const handleOpenLinkPreview = (slug: string) => {
    setRedirectSlug(slug);
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('go', slug);
    window.history.pushState({}, '', nextUrl.toString());
  };

  const handleCloseRedirect = () => {
    setRedirectSlug(null);
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete('go');
    window.history.pushState({}, '', nextUrl.toString());
  };

  useEffect(() => {
    const handlePop = () => {
      const params = new URLSearchParams(window.location.search);
      setRedirectSlug(params.get('go'));
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  if (redirectSlug) {
    if (config.gameClosed && redirectSlug === config.primaryLaunchSlug) {
      return (
        <div className="min-h-screen bg-[#0D1015] text-[#F4F4F1] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#13171E] border border-red-500/35 rounded-lg p-6 space-y-4">
            <h1 className="font-display text-3xl font-extrabold text-red-200">Game Closed</h1>
            <p className="text-sm text-[#B8C0CC] leading-relaxed">
              {config.gameClosedMessage || 'The game has been closed by the administrator.'}
            </p>
            <button
              type="button"
              onClick={handleCloseRedirect}
              className="px-4 py-2 text-xs font-bold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors"
            >
              Back to Launcher
            </button>
          </div>
        </div>
      );
    }
    const matched = resolveRedirectLink(links, redirectSlug);
    return (
      <RedirectInterstitial
        slug={redirectSlug}
        link={matched}
        onBack={handleCloseRedirect}
      />
    );
  }

  const handleSaveConfig = async (
    data: Omit<LauncherConfig, 'id' | 'updatedBy' | 'updatedAt'>
  ) => {
    setSaving(true);
    try {
      const result = await saveServerConfig(data);
      applyCatalog(result.catalog);
      setEditingConfig(false);
      showToast('success', 'Dashboard updated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update dashboard.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMod = async (
    id: string,
    data: Omit<ModItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    setSaving(true);
    try {
      const result = await saveServerMod(id, data);
      applyCatalog(result.catalog);
      setEditingMod(null);
      showToast('success', isNew ? 'Mod pack added.' : 'Mod pack updated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save mod pack.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateGameFile = async (
    _id: string,
    data: Omit<GameFile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    setSaving(true);
    try {
      const result = await createServerFile({
        fileName: data.fileName,
        folder: data.folder,
        version: data.version,
        notes: data.notes,
        downloadUrl: data.downloadUrl,
        content: data.content,
      });
      applyCatalog(result.catalog);
      setSelectedFileId(result.file.id);
      setCreatingFile(false);
      showToast('success', `Created ${data.folder}/${data.fileName}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to create game file.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGameFileInline = async (file: GameFile, updates: Partial<GameFile>) => {
    setSaving(true);
    try {
      const result = await updateServerFile(file.id, updates);
      applyCatalog(result.catalog);
      showToast('success', `Saved ${file.folder}/${file.fileName}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save game file.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLink = async (
    id: string,
    data: Omit<RedirectLink, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    setSaving(true);
    try {
      const result = await saveServerLink(id, data);
      applyCatalog(result.catalog);
      setEditingLink(null);
      showToast('success', isNew ? 'Redirect link added.' : 'Redirect link updated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save redirect link.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNote = async (
    id: string,
    data: Omit<PatchNote, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => {
    setSaving(true);
    try {
      const result = await saveServerNote(id, data);
      applyCatalog(result.catalog);
      setEditingNote(null);
      showToast('success', isNew ? 'Release note published.' : 'Release note updated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save release note.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || !isAdmin) return;
    setSaving(true);
    try {
      if (confirmDelete.type === 'mod') {
        const result = await deleteServerMod(confirmDelete.item.id);
        applyCatalog(result.catalog);
        showToast('success', `Removed ${confirmDelete.item.name}.`);
      } else if (confirmDelete.type === 'file') {
        const result = await deleteServerFile(confirmDelete.item.id);
        applyCatalog(result.catalog);
        showToast('success', `Deleted ${confirmDelete.item.fileName}.`);
      } else if (confirmDelete.type === 'link') {
        const result = await deleteServerLink(confirmDelete.item.id);
        applyCatalog(result.catalog);
        showToast('success', `Deleted ${confirmDelete.item.label}.`);
      } else if (confirmDelete.type === 'note') {
        const result = await deleteServerNote(confirmDelete.item.id);
        applyCatalog(result.catalog);
        showToast('success', `Deleted ${confirmDelete.item.title}.`);
      }
      setConfirmDelete(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  const primaryPlayLink = resolveRedirectLink(links, config.primaryLaunchSlug);

  return (
    <div className="min-h-screen bg-[#0C0E12] text-[#F4F4F1] flex">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        isAdmin={isAdmin}
        setupRequired={authStatus.setupRequired}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onLockAdmin={handleLockAdmin}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        modCount={mods.length}
        fileCount={files.length}
        linkCount={links.length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-[#232833] bg-[#0C0E12]/95 sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#A2AAB7] hover:text-[#F4F4F1] rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-[#8E97A6] truncate">
              {VIEW_LABELS[activeView]}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setWelcomeModalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 whitespace-nowrap transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Hello Rudra
              </button>
            )}
            {config.gameClosed ? (
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-red-200 bg-red-500/15 border border-red-500/35 rounded-md cursor-not-allowed whitespace-nowrap shrink-0"
              >
                Game Closed
              </button>
            ) : primaryPlayLink && isSafeHttpUrl(primaryPlayLink.url) ? (
              <a
                href={primaryPlayLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {primaryPlayLink.label}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView('links')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Bharat I
              </button>
            )}
          </div>
        </header>

        {config.gameClosed && (
          <div className="px-4 sm:px-6 lg:px-8 py-3 bg-red-500/15 border-b border-red-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-red-200">
            <p className="font-medium">
              Game Closed: {config.gameClosedMessage || 'The game has been closed by the administrator.'}
            </p>
            {isAdmin && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSetGameClosed(false, '').catch(() => showToast('error', 'Could not reopen game.'))}
                className="px-3 py-1.5 font-semibold text-[#0C0E12] bg-emerald-400 rounded-md hover:bg-emerald-300 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                {saving ? 'Reopening...' : 'Reopen Game'}
              </button>
            )}
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1360px] w-full mx-auto space-y-6">
          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-[360px] rounded-lg bg-[#14181F] border border-[#232833]" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-24 rounded-lg bg-[#14181F]" />
                <div className="h-24 rounded-lg bg-[#14181F]" />
                <div className="h-24 rounded-lg bg-[#14181F]" />
                <div className="h-24 rounded-lg bg-[#14181F]" />
              </div>
            </div>
          ) : activeView === 'dashboard' ? (
            <DashboardView
              config={config}
              mods={mods}
              files={files}
              links={links}
              patchNotes={patchNotes}
              isAdmin={isAdmin}
              gameFilesRoot={gameFilesRoot}
              scanningMods={scanningMods}
              busyModId={busyModId}
              lastScanSummary={lastScanSummary}
              onNavigate={setActiveView}
              onEditConfig={() => setEditingConfig(true)}
              onOpenLinkPreview={handleOpenLinkPreview}
              onSelectFile={(fileId) => {
                setSelectedFileId(fileId);
                setActiveView('files');
              }}
              onScanMods={handleScanMods}
              onOpenUploadMod={() => setUploadModOpen(true)}
              onToggleMod={handleToggleMod}
              onRequestAuth={() => setAuthModalOpen(true)}
            />
          ) : activeView === 'mods' ? (
            <ModManagerView
              mods={mods}
              isOwner={isAdmin}
              busyId={busyModId}
              scanningMods={scanningMods}
              onScanMods={handleScanMods}
              onOpenUploadMod={() => setUploadModOpen(true)}
              onToggleEnabled={handleToggleMod}
              onCreateMod={() => setEditingMod('new')}
              onEditMod={(mod) => setEditingMod(mod)}
              onDeleteMod={(item) => setConfirmDelete({ type: 'mod', item })}
              onRequestSignIn={() => setAuthModalOpen(true)}
            />
          ) : activeView === 'files' ? (
            <GameFilesView
              files={files}
              isOwner={isAdmin}
              initialFileId={selectedFileId}
              saving={saving}
              onSaveFileContent={handleSaveGameFileInline}
              onCreateFile={() => setCreatingFile(true)}
              onDeleteFile={(item) => setConfirmDelete({ type: 'file', item })}
              onRequestSignIn={() => setAuthModalOpen(true)}
            />
          ) : activeView === 'links' ? (
            <LinksView
              links={links}
              isOwner={isAdmin}
              onCreateLink={() => setEditingLink('new')}
              onEditLink={(link) => setEditingLink(link)}
              onDeleteLink={(item) => setConfirmDelete({ type: 'link', item })}
              onOpenLinkPreview={handleOpenLinkPreview}
              onRequestSignIn={() => setAuthModalOpen(true)}
            />
          ) : (
            <PatchNotesView
              notes={patchNotes}
              isOwner={isAdmin}
              onCreateNote={() => setEditingNote('new')}
              onEditNote={(note) => setEditingNote(note)}
              onDeleteNote={(item) => setConfirmDelete({ type: 'note', item })}
              onRequestSignIn={() => setAuthModalOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Admin Password / Token Login Modal */}
      {authModalOpen && (
        <AdminAuthModal
          authStatus={authStatus}
          onSetup={handleSetupPassword}
          onLoginPassword={handleLoginPassword}
          onLoginToken={handleLoginToken}
          onClose={() => setAuthModalOpen(false)}
        />
      )}

      {/* Admin Welcome Popup ("Hello Rudra" + Close Entire Game) */}
      {welcomeModalOpen && isAdmin && (
        <AdminWelcomeModal
          gameClosed={Boolean(config.gameClosed)}
          gameClosedMessage={config.gameClosedMessage ?? ''}
          saving={saving}
          onSetGameClosed={handleSetGameClosed}
          onClose={() => setWelcomeModalOpen(false)}
        />
      )}

      {/* Custom Mod Upload Modal */}
      {uploadModOpen && isAdmin && (
        <UploadModModal
          saving={saving}
          onUpload={handleUploadCustomMod}
          onClose={() => setUploadModOpen(false)}
        />
      )}

      {/* Owner Modals */}
      {editingConfig && isAdmin && (
        <LauncherConfigModal
          config={config}
          links={links}
          saving={saving}
          onSave={handleSaveConfig}
          onClose={() => setEditingConfig(false)}
        />
      )}

      {editingMod && isAdmin && (
        <ModFormModal
          initial={editingMod === 'new' ? null : editingMod}
          saving={saving}
          onSave={handleSaveMod}
          onClose={() => setEditingMod(null)}
        />
      )}

      {creatingFile && isAdmin && (
        <NewGameFileModal
          saving={saving}
          onSave={handleCreateGameFile}
          onClose={() => setCreatingFile(false)}
        />
      )}

      {editingLink && isAdmin && (
        <RedirectLinkModal
          initial={editingLink === 'new' ? null : editingLink}
          saving={saving}
          onSave={handleSaveLink}
          onClose={() => setEditingLink(null)}
        />
      )}

      {editingNote && isAdmin && (
        <PatchNoteModal
          initial={editingNote === 'new' ? null : editingNote}
          saving={saving}
          onSave={handleSaveNote}
          onClose={() => setEditingNote(null)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDelete && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion"
        >
          <button
            type="button"
            aria-label="Cancel deletion"
            onClick={() => setConfirmDelete(null)}
            className="fixed inset-0 bg-black/75"
          />
          <div className="relative z-10 max-w-sm w-full bg-[#14181F] border border-[#2B3240] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#F4F4F1]">
              Confirm Delete
            </h2>
            <p className="text-sm text-[#A5AEBD]">
              Remove{' '}
              <span className="font-semibold text-[#F4F4F1]">
                {confirmDelete.type === 'file'
                  ? confirmDelete.item.fileName
                  : confirmDelete.type === 'mod'
                    ? confirmDelete.item.name
                    : confirmDelete.type === 'link'
                      ? confirmDelete.item.label
                      : confirmDelete.item.title}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-md hover:bg-red-500 disabled:opacity-50"
              >
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-md border text-xs font-medium shadow-lg ${
            toast.kind === 'success'
              ? 'bg-[#141E1A] border-emerald-500/35 text-emerald-200'
              : 'bg-[#221416] border-red-500/35 text-red-200'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss message"
            className="text-current/70 hover:text-current"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LauncherApp />
    </ErrorBoundary>
  );
}

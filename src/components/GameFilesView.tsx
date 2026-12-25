import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileCode2,
  Folder,
  Lock,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { FileFolder, GameFile } from '../types/launcher';
import { FILE_FOLDERS } from '../types/launcher';
import {
  BLUEPRINT_LIMITS,
  filterGameFiles,
  formatByteSize,
  isSafeHttpUrl,
  validateGameFileInput,
} from '../utils/launcherUtils';

interface GameFilesViewProps {
  files: GameFile[];
  isOwner: boolean;
  initialFileId: string | null;
  saving: boolean;
  onSaveFileContent: (file: GameFile, updates: Partial<GameFile>) => Promise<void>;
  onCreateFile: () => void;
  onDeleteFile: (file: GameFile) => void;
  onRequestSignIn: () => void;
}

export function GameFilesView({
  files,
  isOwner,
  initialFileId,
  saving,
  onSaveFileContent,
  onCreateFile,
  onDeleteFile,
  onRequestSignIn,
}: GameFilesViewProps) {
  const [folder, setFolder] = useState<FileFolder | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialFileId ?? files[0]?.id ?? null);
  const [draftContent, setDraftContent] = useState('');
  const [draftVersion, setDraftVersion] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftChecksum, setDraftChecksum] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(
    () => filterGameFiles(files, folder, query),
    [files, folder, query]
  );

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedId) ?? filtered[0] ?? null,
    [files, selectedId, filtered]
  );

  useEffect(() => {
    if (initialFileId && files.some((f) => f.id === initialFileId)) {
      setSelectedId(initialFileId);
    }
  }, [initialFileId, files]);

  useEffect(() => {
    if (selectedFile) {
      setDraftContent(selectedFile.content);
      setDraftVersion(selectedFile.version);
      setDraftUrl(selectedFile.downloadUrl);
      setDraftNotes(selectedFile.notes);
      setDraftChecksum(selectedFile.checksum);
      setError(null);
      setStatusMessage(null);
    }
  }, [selectedFile?.id, selectedFile?.version, selectedFile?.content, selectedFile?.downloadUrl, selectedFile?.notes, selectedFile?.checksum]);

  const handleSave = async () => {
    if (!selectedFile || !isOwner) return;
    setError(null);
    setStatusMessage(null);
    const computedSize = formatByteSize(new TextEncoder().encode(draftContent).length);
    const nextSize = draftContent.length > 0 ? computedSize : selectedFile.sizeLabel;
    const validationError = validateGameFileInput({
      fileName: selectedFile.fileName,
      version: draftVersion,
      sizeLabel: nextSize,
      downloadUrl: draftUrl,
      content: draftContent,
      notes: draftNotes,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    await onSaveFileContent(selectedFile, {
      content: draftContent,
      version: draftVersion.trim(),
      sizeLabel: nextSize,
      downloadUrl: draftUrl.trim(),
      notes: draftNotes.trim(),
      checksum: draftChecksum.trim(),
    });
    setStatusMessage('Saved changes directly to the launcher catalog.');
  };

  const handleImportTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked || !isOwner) return;
    if (picked.size > 40000) {
      setError('Imported text file must be under 40 KB to store directly in the app. Use a Mirror Download URL for larger binaries.');
      return;
    }
    const text = await picked.text();
    setDraftContent(text.slice(0, BLUEPRINT_LIMITS.fileContentMax));
    setStatusMessage(`Loaded ${picked.name} into editor. Click Save File to publish.`);
  };

  const handleDownloadBlob = () => {
    if (!selectedFile) return;
    const blob = new Blob([selectedFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFile.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const hasChanges =
    selectedFile !== null &&
    (draftContent !== selectedFile.content ||
      draftVersion !== selectedFile.version ||
      draftUrl !== selectedFile.downloadUrl ||
      draftNotes !== selectedFile.notes ||
      draftChecksum !== selectedFile.checksum);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#232833]">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F4F1]">
            Game Files
          </h1>
          <p className="text-sm text-[#98A1B0]">
            Inspect, download, and edit launcher configuration and script files directly.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isOwner ? (
            <button
              type="button"
              onClick={onCreateFile}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Game File
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#C5CCD8] bg-[#161A22] border border-[#2A313F] rounded-md hover:bg-[#1E242F] transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              Owner Sign-In to Edit Files
            </button>
          )}
        </div>
      </div>

      {/* Folder Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-[#14181F] border border-[#242A35] rounded-md"
          role="tablist"
          aria-label="Filter files by folder"
        >
          {(['all', ...FILE_FOLDERS] as const).map((f) => {
            const active = folder === f;
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFolder(f)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-[#0C0E12]'
                    : 'text-[#A2AAB7] hover:text-[#F4F4F1] hover:bg-[#1D232E]'
                }`}
              >
                {f}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#7C8594] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="file-search" className="sr-only">
            Search game files
          </label>
          <input
            id="file-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search filenames or folders..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#14181F] border border-[#242A35] rounded-md text-[#F4F4F1] placeholder:text-[#737C8C] focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Master-Detail File Browser & Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-4 border border-[#232833] rounded-lg bg-[#12161C] divide-y divide-[#232833] overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm text-[#D6DBE3]">No files in this folder.</p>
              <button
                type="button"
                onClick={() => {
                  setFolder('all');
                  setQuery('');
                }}
                className="text-xs font-medium text-amber-400 hover:text-amber-300"
              >
                Show all files
              </button>
            </div>
          ) : (
            filtered.map((file) => {
              const active = selectedFile?.id === file.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedId(file.id)}
                  className={`w-full px-4 py-3.5 text-left transition-colors flex items-start gap-3 ${
                    active
                      ? 'bg-amber-500/10 text-[#F4F4F1]'
                      : 'text-[#B3BAC7] hover:bg-[#191F29]'
                  }`}
                >
                  <FileCode2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      active ? 'text-amber-400' : 'text-[#7C8594]'
                    }`}
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-mono text-sm font-medium truncate text-[#F4F4F1]">
                      {file.fileName}
                    </p>
                    <p className="text-xs text-[#8892A2] font-mono tabular-nums flex items-center gap-1.5">
                      <Folder className="w-3 h-3 shrink-0" />
                      <span>{file.folder}</span>
                      <span aria-hidden="true">·</span>
                      <span>v{file.version}</span>
                      <span aria-hidden="true">·</span>
                      <span>{file.sizeLabel}</span>
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <section className="xl:col-span-8 border border-[#232833] rounded-lg bg-[#12161C] overflow-hidden">
          {!selectedFile ? (
            <div className="p-12 text-center text-sm text-[#8E97A6]">
              Select a game file on the left to inspect or edit its contents.
            </div>
          ) : (
            <div className="flex flex-col">
              <div className="px-5 py-4 border-b border-[#232833] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-mono text-base font-semibold text-[#F4F4F1] truncate">
                    {selectedFile.folder}/{selectedFile.fileName}
                  </h2>
                  <p className="text-xs text-[#8E97A6] font-mono tabular-nums">
                    {selectedFile.fileType.toUpperCase()} · {selectedFile.sizeLabel}
                    {selectedFile.checksum ? ` · SHA ${selectedFile.checksum}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadBlob}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5E9F0] bg-[#1C222C] border border-[#2D3646] rounded-md hover:bg-[#242B38] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>

                  {isSafeHttpUrl(selectedFile.downloadUrl) && (
                    <a
                      href={selectedFile.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5E9F0] bg-[#1C222C] border border-[#2D3646] rounded-md hover:bg-[#242B38] transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Mirror
                    </a>
                  )}

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => onDeleteFile(selectedFile)}
                      aria-label={`Delete ${selectedFile.fileName}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-300 bg-red-500/10 border border-red-500/25 rounded-md hover:bg-red-500/20 transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-5">
                {!isOwner && (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#171C24] border border-[#262E3B] rounded-md text-xs text-[#B3BBC9]">
                    <span className="flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      Read-only view. Only the verified owner can edit or replace game files.
                    </span>
                    <button
                      type="button"
                      onClick={onRequestSignIn}
                      className="text-amber-400 font-semibold hover:text-amber-300 whitespace-nowrap"
                    >
                      Sign in
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="file-version-input" className="block text-xs font-medium text-[#9EA7B5]">
                      Version
                    </label>
                    <input
                      id="file-version-input"
                      type="text"
                      value={draftVersion}
                      readOnly={!isOwner}
                      onChange={(e) => setDraftVersion(e.target.value)}
                      className="w-full px-3 py-2 font-mono text-xs bg-[#0E1117] border border-[#262C38] rounded-md text-[#F4F4F1] focus:border-amber-500 focus:outline-none read-only:opacity-75"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="file-checksum-input" className="block text-xs font-medium text-[#9EA7B5]">
                      Checksum (optional)
                    </label>
                    <input
                      id="file-checksum-input"
                      type="text"
                      value={draftChecksum}
                      readOnly={!isOwner}
                      onChange={(e) => setDraftChecksum(e.target.value)}
                      placeholder="SHA-256 or short hash"
                      className="w-full px-3 py-2 font-mono text-xs bg-[#0E1117] border border-[#262C38] rounded-md text-[#F4F4F1] focus:border-amber-500 focus:outline-none read-only:opacity-75"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="file-mirror-url" className="block text-xs font-medium text-[#9EA7B5]">
                      Mirror Download URL (optional)
                    </label>
                    <input
                      id="file-mirror-url"
                      type="url"
                      value={draftUrl}
                      readOnly={!isOwner}
                      onChange={(e) => setDraftUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 font-mono text-xs bg-[#0E1117] border border-[#262C38] rounded-md text-[#F4F4F1] placeholder:text-[#667080] focus:border-amber-500 focus:outline-none read-only:opacity-75"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="file-notes-input" className="block text-xs font-medium text-[#9EA7B5]">
                      File Notes
                    </label>
                    <input
                      id="file-notes-input"
                      type="text"
                      value={draftNotes}
                      readOnly={!isOwner}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#0E1117] border border-[#262C38] rounded-md text-[#F4F4F1] focus:border-amber-500 focus:outline-none read-only:opacity-75"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="file-content-editor" className="text-xs font-medium text-[#9EA7B5]">
                      File Contents ({draftContent.length.toLocaleString()} / 40,000 chars)
                    </label>
                    {isOwner && (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".ini,.json,.xml,.meta,.cfg,.txt"
                          onChange={handleImportTextFile}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Load Local File
                        </button>
                      </>
                    )}
                  </div>

                  <textarea
                    id="file-content-editor"
                    value={draftContent}
                    readOnly={!isOwner}
                    onChange={(e) => setDraftContent(e.target.value)}
                    spellCheck={false}
                    rows={14}
                    className="w-full p-4 font-mono text-xs leading-relaxed bg-[#090B0F] border border-[#252B36] rounded-md text-[#E6ECF5] focus:border-amber-500 focus:outline-none resize-y scrollbar-subtle read-only:text-[#BFC7D4]"
                  />
                </div>

                {error && (
                  <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-md px-3 py-2" role="alert">
                    {error}
                  </p>
                )}

                {statusMessage && (
                  <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-md px-3 py-2" role="status">
                    {statusMessage}
                  </p>
                )}

                {isOwner && (
                  <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                    {hasChanges && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftContent(selectedFile.content);
                          setDraftVersion(selectedFile.version);
                          setDraftUrl(selectedFile.downloadUrl);
                          setDraftNotes(selectedFile.notes);
                          setDraftChecksum(selectedFile.checksum);
                          setError(null);
                          setStatusMessage(null);
                        }}
                        className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1] transition-colors"
                      >
                        Discard Changes
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving || !hasChanges}
                      onClick={handleSave}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? 'Saving...' : 'Save File'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

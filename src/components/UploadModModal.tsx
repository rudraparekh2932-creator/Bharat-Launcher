import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { FileFolder, ModCategory } from '../types/launcher';
import { FILE_FOLDERS, MOD_CATEGORIES } from '../types/launcher';
import { formatByteSize } from '../utils/launcherUtils';

interface UploadModModalProps {
  saving: boolean;
  onUpload: (payload: {
    name: string;
    category: ModCategory;
    version: string;
    author: string;
    summary: string;
    targetFolder: FileFolder;
    fileName: string;
    contentBase64: string;
    autoDeploy: boolean;
  }) => Promise<void>;
  onClose: () => void;
}

const inputCls =
  'w-full px-3 py-2 text-sm bg-[#0D1015] border border-[#282F3C] rounded-md text-[#F4F4F1] placeholder:text-[#667080] focus:border-amber-500 focus:outline-none';
const labelCls = 'block text-xs font-medium text-[#A2AAB7] mb-1.5';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function UploadModModal({ saving, onUpload, onClose }: UploadModModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ModCategory>('Scripts');
  const [version, setVersion] = useState('1.0.0');
  const [author, setAuthor] = useState('RudraBuild');
  const [targetFolder, setTargetFolder] = useState<FileFolder>('mods');
  const [summary, setSummary] = useState('');
  const [autoDeploy, setAutoDeploy] = useState(true);
  const [pickedFile, setPickedFile] = useState<{ name: string; size: number; base64: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setError(null);
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Uploaded mod file must be 2 MB or smaller.');
      return;
    }
    const base64 = arrayBufferToBase64(await file.arrayBuffer());
    setPickedFile({ name: file.name, size: file.size, base64 });
    if (!name.trim()) {
      const stem = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      setName(stem.charAt(0).toUpperCase() + stem.slice(1));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!pickedFile) {
      setError('Select a mod file to upload.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Enter a mod name (at least 2 characters).');
      return;
    }
    try {
      await onUpload({
        name: name.trim(),
        category,
        version: version.trim() || '1.0.0',
        author: author.trim() || 'Admin',
        summary: summary.trim() || `Custom uploaded mod file (${pickedFile.name}).`,
        targetFolder,
        fileName: pickedFile.name,
        contentBase64: pickedFile.base64,
        autoDeploy,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Upload Custom Mod"
    >
      <button
        type="button"
        aria-label="Close upload dialog"
        onClick={onClose}
        className="fixed inset-0 bg-black/75"
      />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-subtle bg-[#13171E] border border-[#2A313E] rounded-lg">
        <div className="px-6 py-4 border-b border-[#232833] flex items-center justify-between sticky top-0 bg-[#13171E] z-10">
          <h2 className="font-display text-2xl font-bold text-[#F4F4F1]">Upload Custom Mod</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-[#9AA3B2] hover:text-[#F4F4F1] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-2">
            <label htmlFor="upload-mod-file" className={labelCls}>
              Mod File (.ini, .json, .xml, .meta, .cfg, .txt, .lua, .asi, .pak, .zip — max 2 MB)
            </label>
            <input
              id="upload-mod-file"
              ref={fileRef}
              type="file"
              accept=".ini,.json,.xml,.meta,.cfg,.txt,.lua,.asi,.pak,.zip,.ydr,.ytd,.ymap"
              onChange={handleFileChange}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full py-5 px-4 border border-dashed border-[#364052] rounded-md bg-[#0D1015] hover:border-amber-500/70 transition-colors flex flex-col items-center gap-1.5 text-center"
            >
              <Upload className="w-5 h-5 text-amber-400" />
              <span className="text-xs font-medium text-[#E5E9F0]">
                {pickedFile ? `${pickedFile.name} (${formatByteSize(pickedFile.size)})` : 'Choose a custom mod file'}
              </span>
              <span className="text-[11px] text-[#7D8696]">
                Stored in mods_library/ and safely deployed on toggle
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="up-name" className={labelCls}>Mod Name</label>
              <input id="up-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={inputCls} />
            </div>
            <div>
              <label htmlFor="up-version" className={labelCls}>Version</label>
              <input id="up-version" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={24} className={`${inputCls} font-mono`} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="up-category" className={labelCls}>Category</label>
              <select id="up-category" value={category} onChange={(e) => setCategory(e.target.value as ModCategory)} className={inputCls}>
                {MOD_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="up-folder" className={labelCls}>Target Game Folder</label>
              <select id="up-folder" value={targetFolder} onChange={(e) => setTargetFolder(e.target.value as FileFolder)} className={inputCls}>
                {FILE_FOLDERS.map((f) => <option key={f} value={f}>game_files/{f}/</option>)}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="up-author" className={labelCls}>Author</label>
            <input id="up-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} className={inputCls} />
          </div>

          <div>
            <label htmlFor="up-summary" className={labelCls}>Summary</label>
            <textarea id="up-summary" rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={400} placeholder="Briefly describe what this mod adds or modifies." className={inputCls} />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#CFD5DF]">
            <input
              type="checkbox"
              checked={autoDeploy}
              onChange={(e) => setAutoDeploy(e.target.checked)}
              className="accent-amber-500"
            />
            Deploy immediately to <span className="font-mono text-amber-300">game_files/{targetFolder}/</span>
          </label>

          {error && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-md px-3 py-2" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#B8C0CC] hover:text-[#F4F4F1]">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-[#0C0E12] bg-amber-500 rounded-md hover:bg-amber-400 transition-colors disabled:opacity-50"
            >
              {saving ? 'Uploading...' : 'Upload Mod'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

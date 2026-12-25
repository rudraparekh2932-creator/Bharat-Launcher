import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_GAME_FILES,
  DEFAULT_LAUNCHER_CONFIG,
  DEFAULT_LINKS,
  DEFAULT_MODS,
  DEFAULT_PATCH_NOTES,
} from '../data/seedData';
import type {
  GameFile,
  LauncherConfig,
  ModItem,
  PatchNote,
  RedirectLink,
} from '../types/launcher';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';

export interface LauncherSnapshot {
  config: LauncherConfig;
  mods: ModItem[];
  gameFiles: GameFile[];
  links: RedirectLink[];
  patchNotes: PatchNote[];
  hasCloudData: boolean;
}

export async function loadLauncherCatalog(): Promise<LauncherSnapshot> {
  try {
    const [configSnap, modsSnap, filesSnap, linksSnap, notesSnap] = await Promise.all([
      getDoc(doc(db, 'launcherConfig', 'main')),
      getDocs(query(collection(db, 'mods'), limit(50))),
      getDocs(query(collection(db, 'gameFiles'), limit(50))),
      getDocs(query(collection(db, 'links'), limit(50))),
      getDocs(query(collection(db, 'patchNotes'), limit(30))),
    ]);

    const hasCloudData =
      configSnap.exists() ||
      !modsSnap.empty ||
      !filesSnap.empty ||
      !linksSnap.empty ||
      !notesSnap.empty;

    const config: LauncherConfig = configSnap.exists()
      ? ({ id: configSnap.id, ...configSnap.data() } as LauncherConfig)
      : DEFAULT_LAUNCHER_CONFIG;

    const mods: ModItem[] = !modsSnap.empty
      ? modsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ModItem))
      : DEFAULT_MODS;

    const gameFiles: GameFile[] = !filesSnap.empty
      ? filesSnap.docs.map((d) => ({ id: d.id, ...d.data() } as GameFile))
      : DEFAULT_GAME_FILES;

    const links: RedirectLink[] = !linksSnap.empty
      ? linksSnap.docs.map((d) => ({ id: d.id, ...d.data() } as RedirectLink))
      : DEFAULT_LINKS;

    const patchNotes: PatchNote[] = !notesSnap.empty
      ? notesSnap.docs.map((d) => ({ id: d.id, ...d.data() } as PatchNote))
      : DEFAULT_PATCH_NOTES;

    return { config, mods, gameFiles, links, patchNotes, hasCloudData };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'launcherConfig/main');
  }
}

export async function seedStarterCatalog(ownerUid: string): Promise<void> {
  const batch = writeBatch(db);
  try {
    batch.set(doc(db, 'launcherConfig', 'main'), {
      title: DEFAULT_LAUNCHER_CONFIG.title,
      tagline: DEFAULT_LAUNCHER_CONFIG.tagline,
      buildVersion: DEFAULT_LAUNCHER_CONFIG.buildVersion,
      installSize: DEFAULT_LAUNCHER_CONFIG.installSize,
      heroImageUrl: DEFAULT_LAUNCHER_CONFIG.heroImageUrl,
      primaryLaunchSlug: DEFAULT_LAUNCHER_CONFIG.primaryLaunchSlug,
      installerSlug: DEFAULT_LAUNCHER_CONFIG.installerSlug,
      announcement: DEFAULT_LAUNCHER_CONFIG.announcement,
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    });

    for (const mod of DEFAULT_MODS) {
      batch.set(doc(db, 'mods', mod.id), {
        name: mod.name,
        category: mod.category,
        version: mod.version,
        author: mod.author,
        size: mod.size,
        summary: mod.summary,
        installPath: mod.installPath,
        downloadUrl: mod.downloadUrl,
        imageUrl: mod.imageUrl,
        enabled: mod.enabled,
        loadOrder: mod.loadOrder,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const file of DEFAULT_GAME_FILES) {
      batch.set(doc(db, 'gameFiles', file.id), {
        fileName: file.fileName,
        folder: file.folder,
        fileType: file.fileType,
        version: file.version,
        sizeLabel: file.sizeLabel,
        checksum: file.checksum,
        notes: file.notes,
        downloadUrl: file.downloadUrl,
        content: file.content,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const link of DEFAULT_LINKS) {
      batch.set(doc(db, 'links', link.id), {
        slug: link.slug,
        label: link.label,
        category: link.category,
        url: link.url,
        description: link.description,
        featured: link.featured,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const note of DEFAULT_PATCH_NOTES) {
      batch.set(doc(db, 'patchNotes', note.id), {
        version: note.version,
        title: note.title,
        releaseDate: note.releaseDate,
        summary: note.summary,
        imageUrl: note.imageUrl,
        highlights: note.highlights.slice(0, 10),
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'launcherConfig/main');
  }
}

export async function saveLauncherConfig(
  ownerUid: string,
  data: Omit<LauncherConfig, 'id' | 'updatedBy' | 'updatedAt'>
): Promise<void> {
  const path = 'launcherConfig/main';
  try {
    const ref = doc(db, 'launcherConfig', 'main');
    const existing = await getDoc(ref);
    const payload = {
      title: data.title.trim(),
      tagline: data.tagline.trim(),
      buildVersion: data.buildVersion.trim(),
      installSize: data.installSize.trim(),
      heroImageUrl: data.heroImageUrl.trim(),
      primaryLaunchSlug: data.primaryLaunchSlug.trim(),
      installerSlug: data.installerSlug.trim(),
      announcement: data.announcement.trim(),
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMod(
  ownerUid: string,
  id: string,
  data: Omit<ModItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `mods/${id}`;
  try {
    const ref = doc(db, 'mods', id);
    const fields = {
      name: data.name.trim(),
      category: data.category,
      version: data.version.trim(),
      author: data.author.trim(),
      size: data.size.trim(),
      summary: data.summary.trim(),
      installPath: data.installPath.trim(),
      downloadUrl: data.downloadUrl.trim(),
      imageUrl: data.imageUrl.trim(),
      enabled: data.enabled,
      loadOrder: Number(data.loadOrder),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, {
        ...fields,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, fields);
      } else {
        await setDoc(ref, {
          ...fields,
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleModEnabled(
  ownerUid: string,
  mod: ModItem,
  enabled: boolean
): Promise<void> {
  const path = `mods/${mod.id}`;
  try {
    const ref = doc(db, 'mods', mod.id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        enabled,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        name: mod.name,
        category: mod.category,
        version: mod.version,
        author: mod.author,
        size: mod.size,
        summary: mod.summary,
        installPath: mod.installPath,
        downloadUrl: mod.downloadUrl,
        imageUrl: mod.imageUrl,
        enabled,
        loadOrder: mod.loadOrder,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMod(id: string): Promise<void> {
  const path = `mods/${id}`;
  try {
    await deleteDoc(doc(db, 'mods', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveGameFile(
  ownerUid: string,
  id: string,
  data: Omit<GameFile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `gameFiles/${id}`;
  try {
    const ref = doc(db, 'gameFiles', id);
    const fields = {
      fileName: data.fileName.trim(),
      folder: data.folder,
      fileType: data.fileType,
      version: data.version.trim(),
      sizeLabel: data.sizeLabel.trim(),
      checksum: data.checksum.trim(),
      notes: data.notes.trim(),
      downloadUrl: data.downloadUrl.trim(),
      content: data.content,
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, {
        ...fields,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, fields);
      } else {
        await setDoc(ref, {
          ...fields,
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteGameFile(id: string): Promise<void> {
  const path = `gameFiles/${id}`;
  try {
    await deleteDoc(doc(db, 'gameFiles', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRedirectLink(
  ownerUid: string,
  id: string,
  data: Omit<RedirectLink, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `links/${id}`;
  try {
    const ref = doc(db, 'links', id);
    const fields = {
      slug: data.slug.trim().toLowerCase(),
      label: data.label.trim(),
      category: data.category,
      url: data.url.trim(),
      description: data.description.trim(),
      featured: data.featured,
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, {
        ...fields,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, fields);
      } else {
        await setDoc(ref, {
          ...fields,
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteRedirectLink(id: string): Promise<void> {
  const path = `links/${id}`;
  try {
    await deleteDoc(doc(db, 'links', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePatchNote(
  ownerUid: string,
  id: string,
  data: Omit<PatchNote, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `patchNotes/${id}`;
  try {
    const ref = doc(db, 'patchNotes', id);
    const fields = {
      version: data.version.trim(),
      title: data.title.trim(),
      releaseDate: data.releaseDate.trim(),
      summary: data.summary.trim(),
      imageUrl: data.imageUrl.trim(),
      highlights: data.highlights.map((h) => h.trim()).filter(Boolean).slice(0, 10),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, {
        ...fields,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, fields);
      } else {
        await setDoc(ref, {
          ...fields,
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deletePatchNote(id: string): Promise<void> {
  const path = `patchNotes/${id}`;
  try {
    await deleteDoc(doc(db, 'patchNotes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

import type { AttachmentBlob } from '../types';

export const ATTACHMENT_STORAGE_KEY = 'MERCHGRID_ATTACHMENTS_V1';

export function makeAttachmentStorageKey(
  entityName: string,
  slot: string,
  season?: string,
  buyer?: string
): string {
  const cleanName = (entityName || '').trim();
  const cleanSeason = (season || '').trim();
  const cleanBuyer = (buyer || '').trim();
  if (cleanName && cleanSeason && cleanBuyer) {
    return `${cleanName}::${cleanSeason}::${cleanBuyer}::${slot}`;
  }
  return `${cleanName}::${slot}`;
}

export function resolveAttachmentFromStore(
  store: Record<string, AttachmentBlob>,
  entityName: string,
  slot: string,
  season?: string,
  buyer?: string
): AttachmentBlob | undefined {
  if (season && buyer) {
    const scopedKey = makeAttachmentStorageKey(entityName, slot, season, buyer);
    if (store[scopedKey]) return store[scopedKey];
  }
  return store[makeAttachmentStorageKey(entityName, slot)];
}

export function loadPersistedAttachments(): Record<string, AttachmentBlob> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(ATTACHMENT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, AttachmentBlob> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (
        v &&
        typeof v === 'object' &&
        !Array.isArray(v) &&
        typeof (v as AttachmentBlob).name === 'string' &&
        typeof (v as AttachmentBlob).dataUrl === 'string'
      ) {
        clean[k] = {
          name: (v as AttachmentBlob).name,
          type: typeof (v as AttachmentBlob).type === 'string' ? (v as AttachmentBlob).type : '',
          dataUrl: (v as AttachmentBlob).dataUrl,
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function savePersistedAttachments(
  store: Record<string, AttachmentBlob>
): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(ATTACHMENT_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

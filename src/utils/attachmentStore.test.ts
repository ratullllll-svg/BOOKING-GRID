import assert from 'node:assert/strict';
import test from 'node:test';
import type { AttachmentBlob } from '../types';
import {
  makeAttachmentStorageKey,
  resolveAttachmentFromStore,
} from './attachmentStore';

test('makeAttachmentStorageKey creates scoped and base keys cleanly', () => {
  assert.equal(
    makeAttachmentStorageKey(' YKK ', 'pi', ' S3 2027 ', " Levi's "),
    "YKK::S3 2027::Levi's::pi"
  );
  assert.equal(makeAttachmentStorageKey('YKK', 'docs'), 'YKK::docs');
});

test('resolveAttachmentFromStore prefers slice-scoped attachment and falls back to base key', () => {
  const baseBlob: AttachmentBlob = { name: 'base-pi.pdf', type: 'application/pdf', dataUrl: 'data:base' };
  const sliceBlob: AttachmentBlob = { name: 'slice-pi.pdf', type: 'application/pdf', dataUrl: 'data:slice' };

  const store: Record<string, AttachmentBlob> = {
    'YKK::pi': baseBlob,
    "YKK::S3 2027::Levi's::pi": sliceBlob,
  };

  assert.equal(
    resolveAttachmentFromStore(store, 'YKK', 'pi', 'S3 2027', "Levi's")?.name,
    'slice-pi.pdf'
  );
  assert.equal(
    resolveAttachmentFromStore(store, 'YKK', 'pi', 'H2 2027', 'Orbico')?.name,
    'base-pi.pdf'
  );
  assert.equal(resolveAttachmentFromStore(store, 'Akij', 'pi'), undefined);
});

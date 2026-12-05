'use strict';

const legacyProgressPrefix = '#v3.';
const bitmapProgressPrefix = '#v4.';
const runProgressPrefix = '#v4r.';
const slotsPerBox = 30;
const progressByteCount = Math.ceil(dexCatalog.length * slotsPerBox / 8);
const maxProgressPayloadLength = Math.ceil(progressByteCount * 8 / 6);

function encodeProgressFragment(prefix, bytes) {
  const encoded = btoa(String.fromCharCode(...bytes));
  return prefix + encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeProgress(bytes) {
  let length = bytes.length;
  while (length > 0 && bytes[length - 1] === 0) length--;
  if (length === 0) return '';

  // Each run stores a byte count followed by the repeated value.
  const runs = [];
  for (let start = 0; start < length;) {
    const value = bytes[start];
    const limit = Math.min(start + 255, length);
    let end = start + 1;
    while (end < limit && bytes[end] === value) end++;
    runs.push(end - start, value);
    start = end;
  }

  const bitmap = encodeProgressFragment(bitmapProgressPrefix, bytes.subarray(0, length));
  const compressed = encodeProgressFragment(runProgressPrefix, runs);
  return compressed.length < bitmap.length ? compressed : bitmap;
}

function decodeProgress(fragment) {
  const progress = new Uint8Array(progressByteCount);
  if (!fragment) return progress;

  const prefix = fragment.slice(0, fragment.indexOf('.') + 1);
  const value = fragment.slice(prefix.length);
  if (value.length > maxProgressPayloadLength || value.length % 4 === 1 || !/^[A-Za-z0-9_-]+$/.test(value)) {
    return null;
  }

  const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(raw, character => character.charCodeAt(0));
  if (encodeProgressFragment(prefix, bytes) !== fragment) return null;

  if (prefix === legacyProgressPrefix) {
    return bytes.length === progressByteCount ? bytes : null;
  }
  if (prefix === bitmapProgressPrefix) {
    progress.set(bytes);
    return progress;
  }
  if (prefix !== runProgressPrefix || bytes.length % 2 !== 0) return null;

  let start = 0;
  for (let index = 0; index < bytes.length; index += 2) {
    const end = start + bytes[index];
    if (end === start || end > progress.length) return null;
    progress.fill(bytes[index + 1], start, end);
    start = end;
  }
  return progress;
}

function isOwned(bytes, index) {
  return Boolean(bytes[index >> 3] & (1 << (index % 8)));
}

function setOwned(bytes, index, owned) {
  const byteIndex = index >> 3;
  const mask = 1 << (index % 8);
  bytes[byteIndex] = owned ? bytes[byteIndex] | mask : bytes[byteIndex] & ~mask;
}

'use strict';

const progressVersion = 'v3';
const slotsPerBox = 30;
const progressByteCount = Math.ceil(dexCatalog.length * slotsPerBox / 8);

function encodeProgress(bytes) {
  const encoded = btoa(String.fromCharCode(...bytes));
  return '#' + progressVersion + '.' + encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeProgress(fragment) {
  if (!fragment) return new Uint8Array(progressByteCount);

  const prefix = '#' + progressVersion + '.';
  const value = fragment.slice(prefix.length);
  const encodedLength = Math.ceil(progressByteCount * 8 / 6);
  if (!fragment.startsWith(prefix) || value.length !== encodedLength || !/^[A-Za-z0-9_-]+$/.test(value)) {
    return null;
  }

  const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(raw, character => character.charCodeAt(0));
  return encodeProgress(bytes) === fragment ? bytes : null;
}

function isOwned(bytes, index) {
  return Boolean(bytes[index >> 3] & (1 << (index % 8)));
}

function setOwned(bytes, index, owned) {
  const byteIndex = index >> 3;
  const mask = 1 << (index % 8);
  bytes[byteIndex] = owned ? bytes[byteIndex] | mask : bytes[byteIndex] & ~mask;
}

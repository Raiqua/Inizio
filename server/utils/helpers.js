import mongoose from 'mongoose';

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const validId = (id) => mongoose.isValidObjectId(id);
export const clean = (v, max) => String(v ?? '').trim().slice(0, max);

// Photos arrive as small JPEG data URLs (the website shrinks them first). Returns a Buffer or null.
export function parseJpeg(dataUrl) {
  const s = String(dataUrl ?? '');
  if (s.length > 320000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
  return Buffer.from(s.split(',')[1], 'base64');
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

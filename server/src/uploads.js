import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';
import { Upload } from './db.js';
import { HttpError } from './validate.js';

export const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1, fields: 0, parts: 2 } }).single('file');

// Type is decided from the file's bytes, never from its name or the browser's claim.
function sniff(buffer) {
  const hex = buffer.subarray(0, 12).toString('hex');
  if (buffer.subarray(0, 5).toString() === '%PDF-') return 'pdf';
  if (hex.startsWith('ffd8ff')) return 'jpg';
  if (hex.startsWith('89504e470d0a1a0a')) return 'png';
  if (hex.startsWith('47494638')) return 'gif';
  if (hex.startsWith('52494646') && buffer.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (hex.startsWith('00000100')) return 'ico';
  return null;
}

export const TYPES = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon' };
const NAME = /^[\w-]+\.(pdf|jpg|png|gif|webp|ico)$/;

async function store(buffer, ext) {
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  await Upload.create({ name, type: TYPES[ext], data: buffer });
  return `/uploads/${name}`;
}

// A file from the database, or one of the images that ship with the code (server/uploads).
export async function readUpload(name) {
  if (!NAME.test(name)) return null;
  const row = await Upload.findByPk(name);
  if (row) return { type: row.type, data: row.data };
  try {
    return { type: TYPES[name.split('.').pop()], data: await fs.readFile(path.join(config.uploadDir, name)) };
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function saveUpload(file) {
  if (!file) throw new HttpError(400, 'Choose a file to upload.');
  const type = sniff(file.buffer);
  if (!type) throw new HttpError(400, 'Only JPG, PNG, WebP, GIF, ICO and PDF files are allowed.');
  if (type === 'pdf' || type === 'ico' || type === 'gif') return { url: await store(file.buffer, type) };
  let optimised;
  try {
    // The pixel limit stops a tiny file that expands into gigabytes of memory.
    optimised = await sharp(file.buffer, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw new HttpError(400, 'That image could not be read.');
  }
  return { url: await store(optimised, 'webp') };
}

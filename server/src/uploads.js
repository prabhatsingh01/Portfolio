import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { config } from './config.js';
import { HttpError } from './validate.js';

if (config.cloudinaryUrl) cloudinary.config({ secure: true });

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

async function store(buffer, ext) {
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  if (config.cloudinaryUrl) {
    const resourceType = ext === 'pdf' || ext === 'ico' ? 'raw' : 'image';
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: 'portfolio', resource_type: resourceType, public_id: resourceType === 'raw' ? name : name.replace(/\.\w+$/, '') },
          (error, out) => (error ? reject(error) : resolve(out)))
        .end(buffer);
    });
    return result.secure_url;
  }
  // Vercel has no permanent disk.
  if (config.vercel) throw new HttpError(400, 'Uploads need file storage. Add CLOUDINARY_URL in the Vercel project settings and redeploy.');
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.writeFile(path.join(config.uploadDir, name), buffer);
  return `/uploads/${name}`;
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

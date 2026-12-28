import { rateLimit } from 'express-rate-limit';
import express, { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { requireAdmin, requireAdminCsrf, requireAdminPermission } from '../auth/admin-auth.js';
import { createRateLimitOptions, getClientIp } from '../middleware/rate-limit.js';

const router = Router();
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const mediaDir = path.resolve(process.env.MEDIA_STORAGE_DIR || path.join(currentDir, '../../private-media'));
const webRoot = path.resolve(currentDir, '../../dist');
const relativeToWebRoot = path.relative(webRoot, mediaDir);
if (relativeToWebRoot === '' || (relativeToWebRoot !== '..' && !relativeToWebRoot.startsWith(`..${path.sep}`) && !path.isAbsolute(relativeToWebRoot))) {
  throw new Error('MEDIA_STORAGE_DIR must be outside the public web root.');
}
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const mediaUploadRateLimit = rateLimit(createRateLimitOptions({
  name: 'media-upload',
  rule: { id: 'ip', max: 120, windowMs: 60 * 60 * 1000, key: getClientIp },
  errorCode: 'MEDIA_RATE_LIMITED'
}));
const mediaReadRateLimit = rateLimit(createRateLimitOptions({
  name: 'media-read',
  rule: { id: 'ip', max: 300, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'MEDIA_READ_RATE_LIMITED'
}));
const MAX_PIXELS = 40_000_000;
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.post('/media', mediaUploadRateLimit, requireAdmin, requireAdminPermission('catalog:write'), requireAdminCsrf,
  (req, res, next) => {
    const contentType = (req.get('content-type') || '').split(';', 1)[0].trim().toLowerCase();
    if (contentType !== 'application/octet-stream') return res.status(415).json({ error: 'BINARY_IMAGE_REQUIRED' });
    const lengthHeader = req.get('content-length');
    if (lengthHeader !== undefined &&
        (!/^[0-9]+$/.test(lengthHeader) || Number(lengthHeader) < 1 || Number(lengthHeader) > MAX_UPLOAD_BYTES)) {
      return res.status(413).json({ error: 'IMAGE_SIZE_LIMIT_EXCEEDED' });
    }
    express.raw({ type: 'application/octet-stream', limit: MAX_UPLOAD_BYTES })(req, res, next);
  },
  async (req, res, next) => {
    const requestBody = req.body;
    if (!Buffer.isBuffer(requestBody)) {
      return res.status(400).json({ error: 'INVALID_IMAGE' });
    }
    const imageBuffer = Buffer.from(requestBody);
    if (imageBuffer.byteLength < 12 || imageBuffer.byteLength > MAX_UPLOAD_BYTES) {
      return res.status(400).json({ error: 'INVALID_IMAGE' });
    }
    try {
      const image = sharp(imageBuffer, { failOn: 'error', limitInputPixels: MAX_PIXELS, animated: false });
      const metadata = await image.metadata();
      if (!['jpeg', 'png', 'webp'].includes(metadata.format || '') ||
          !Number.isInteger(metadata.width) || !Number.isInteger(metadata.height) ||
          metadata.width < 1 || metadata.height < 1 ||
          metadata.width * metadata.height > MAX_PIXELS) {
        return res.status(415).json({ error: 'UNSUPPORTED_IMAGE_FORMAT' });
      }
      const id = randomUUID();
      await mkdir(mediaDir, { recursive: true, mode: 0o700 });
      const finalPath = path.join(mediaDir, `${id}.webp`);
      const output = await image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84, effort: 4 }).toBuffer();
      await writeFile(finalPath, output, { flag: 'wx', mode: 0o600 });
      return res.status(201).set({
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Type': 'application/json'
      }).json({ data: { url: `/api/media/${id}` } });
    } catch (error) {
      const safeMessage = typeof error?.message === 'string' ? error.message.replace(/[\\r\\n\\t]/g, ' ').slice(0, 180) : null;
      process.stderr.write(JSON.stringify({ event: 'media_processing_failed', errorType: error?.name || 'Error', message: safeMessage }) + String.fromCharCode(10));
      if (error?.name === 'Error' && /unsupported image format|input buffer contains|corrupt|invalid/i.test(error.message || '')) {
        return res.status(415).json({ error: 'INVALID_IMAGE_CONTENT' });
      }
      return next(error);
    }
  }
);

router.get('/media/:id', mediaReadRateLimit, async (req, res, next) => {
  const mediaId = path.basename(req.params.id);
  if (mediaId !== req.params.id || !ID_PATTERN.test(mediaId)) return res.status(404).end();
  try {
    const filePath = path.resolve(mediaDir, `${mediaId}.webp`);
    const relativeToMediaDir = path.relative(mediaDir, filePath);
    if (relativeToMediaDir === '' || relativeToMediaDir === '..' ||
        relativeToMediaDir.startsWith(`..${path.sep}`) || path.isAbsolute(relativeToMediaDir)) {
      return res.status(404).end();
    }
    const data = await readFile(filePath);
    return res.status(200).set({
      'Content-Type': 'image/webp',
      'Content-Length': String(data.length),
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Content-Disposition': 'inline',
      'Cache-Control': 'public, max-age=31536000, immutable'
    }).send(data);
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).end();
    return next(error);
  }
});

export default router;

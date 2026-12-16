import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { check } from '../checkout/pricing.js';

const formats = new Set(['jpeg', 'png', 'webp', 'gif', 'heif', 'tiff']);
const maxPixels = 32000000;

export async function optimizeImage(buffer) {
  try {
    const photo = sharp(buffer, { limitInputPixels: maxPixels, animated: true, failOn: 'error' });
    const info = await photo.metadata();
    if (!formats.has(info.format) || info.width * info.height > maxPixels || (info.pages || 1) > 200) {
      throw Error('Invalid image');
    }
    if (!info.pages || info.pages === 1) photo.autoOrient();
    return await photo.resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88, alphaQuality: 100, effort: 4 }).toBuffer();
  } catch {
    check(false, 'Choose a valid image up to 32 megapixels, such as JPEG, PNG or WebP.', 400);
  }
}

export async function storeImage(buffer, env = process.env, uploader = cloudinary.uploader) {
  const id = randomUUID();
  if (!env.CLOUDINARY_CLOUD_NAME) {
    const directory = path.resolve('uploads');
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, id + '.webp'), buffer, { flag: 'wx' });
    return '/uploads/' + id + '.webp';
  }

  const options = {
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    resource_type: 'image', public_id: 'amazona/' + id, overwrite: false, timeout: 30000,
  };
  try {
    return await new Promise((resolve, reject) => {
      const stream = uploader.upload_stream(options, (error, result) => {
        if (error || !result?.secure_url?.startsWith('https://')) reject(Error('Image upload failed'));
        else resolve(result.secure_url);
      });
      stream.on('error', reject);
      stream.end(buffer);
    });
  } catch {
    check(false, 'Image storage is unavailable. Please try again.', 502);
  }
}

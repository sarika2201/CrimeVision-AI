/**
 * server/lib/cloudinary.js
 * Configures cloudinary v2 and exports a helper to upload a file buffer.
 * Falls back gracefully to a dark-themed placeholder if env vars are absent.
 */
import { v2 as cloudinary } from 'cloudinary';

const isConfigured =
  Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
  Boolean(process.env.CLOUDINARY_API_KEY) &&
  Boolean(process.env.CLOUDINARY_API_SECRET);

if (isConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  console.log('✅ Cloudinary configured successfully.');
} else {
  console.warn(
    '⚠️ [Cloudinary Warning] CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET not set. ' +
    'Photo uploads will use a placeholder URL.'
  );
}

/**
 * Upload a Buffer to Cloudinary.
 * @param {Buffer} buffer   File contents from multer memoryStorage
 * @param {string} filename Original filename (used as public_id hint)
 * @returns {Promise<{secure_url: string}>}
 */
export async function uploadToCloudinary(buffer, filename) {
  if (!isConfigured) {
    // Return a dark-themed placeholder so the UI always shows something
    return {
      secure_url:
        'https://placehold.co/800x600/11131b/b4c5ff?text=Evidence+Photo',
    };
  }

  return new Promise((resolve, reject) => {
    const publicId = `crimevision/${Date.now()}-${filename.replace(/\.[^.]+$/, '')}`;
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        folder: 'crimevision-evidence',
        resource_type: 'image',
        transformation: [{ width: 1200, quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({ secure_url: result.secure_url });
      }
    );
    uploadStream.end(buffer);
  });
}

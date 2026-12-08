const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'uploads';

const useSupabaseStorage = Boolean(supabaseUrl && (supabaseServiceKey || supabaseAnonKey));

let supabaseAdmin = null;
function getSupabaseStorageClient() {
  if (!useSupabaseStorage) return null;
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return supabaseAdmin;
}

function isRemoteUrl(val) {
  return typeof val === 'string' && /^https?:\/\//i.test(val.trim());
}

function isUploadedLogoUrl(value) {
  if (typeof value !== 'string' || value.length > 500) return false;
  const filename = /^[\w-]+\.(?:png|jpe?g)$/i;
  if (value.startsWith('/uploads/')) return filename.test(value.slice('/uploads/'.length));
  if (!supabaseUrl) return false;
  const prefix = `${supabaseUrl}/storage/v1/object/public/${bucketName}/`;
  return value.startsWith(prefix) && filename.test(value.slice(prefix.length));
}

function makeUniqueFilename(file) {
  const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
  const base = (file.fieldname || 'file').replace(/[^a-zA-Z0-9_-]/g, '');
  const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
  return `${base}-${uniqueSuffix}${ext}`;
}

async function saveUploadedImage(file, localUploadsDir) {
  if (!file) return null;
  const filename = file.filename || makeUniqueFilename(file);
  const buffer = file.buffer || (file.path && fs.existsSync(file.path) ? fs.readFileSync(file.path) : null);
  if (!buffer) return null;

  if (useSupabaseStorage) {
    const client = getSupabaseStorageClient();
    const { error } = await client.storage
      .from(bucketName)
      .upload(filename, buffer, {
        contentType: file.mimetype || 'application/octet-stream',
        cacheControl: '86400',
        upsert: false
      });

    if (error) {
      throw new Error(`Supabase Storage upload failed: ${error.message}`);
    }

    const { data } = client.storage.from(bucketName).getPublicUrl(filename);
    return data?.publicUrl || `${supabaseUrl}/storage/v1/object/public/${bucketName}/${filename}`;
  }

  if (localUploadsDir) {
    if (!fs.existsSync(localUploadsDir)) {
      fs.mkdirSync(localUploadsDir, { recursive: true });
    }
    if (!file.path) {
      const target = path.join(localUploadsDir, filename);
      fs.writeFileSync(target, buffer);
    }
    return `/uploads/${filename}`;
  }

  return null;
}

async function deleteStoredFile(urlOrPath, localPublicDir) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return;
  const trimmed = urlOrPath.trim();

  if (isRemoteUrl(trimmed) && useSupabaseStorage) {
    const marker = `/storage/v1/object/public/${bucketName}/`;
    const idx = trimmed.indexOf(marker);
    if (idx !== -1) {
      const objectPath = decodeURIComponent(trimmed.slice(idx + marker.length).split('?')[0]);
      const client = getSupabaseStorageClient();
      await client.storage.from(bucketName).remove([objectPath]).catch(() => {});
    }
    return;
  }

  if (localPublicDir && trimmed.startsWith('/uploads/')) {
    const normalized = path.normalize(trimmed).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(localPublicDir, normalized);
    const uploadsRoot = path.join(localPublicDir, 'uploads');
    if (fullPath.startsWith(uploadsRoot) && fs.existsSync(fullPath)) {
      fs.unlink(fullPath, () => {});
    }
  }
}

module.exports = {
  useSupabaseStorage,
  bucketName,
  isRemoteUrl,
  saveUploadedImage,
  isUploadedLogoUrl,
  deleteStoredFile,
  getSupabaseStorageClient
};

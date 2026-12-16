const crypto = require('crypto');
const { HttpError } = require('../utils/httpError');

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function uploadBufferToSupabase({ buffer, mimetype, folder = 'epod' }) {
  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'paolotory-epod';

  if (!supabaseUrl || !serviceKey) {
    throw new HttpError(500, 'Konfigurasi Supabase Storage (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) belum diatur.');
  }

  const ext = EXT_BY_MIME[mimetype] || 'bin';
  const objectPath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const uploadEndpoint = `${supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`;

  const response = await fetch(uploadEndpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      'Content-Type': mimetype,
      'x-upsert': 'true',
    },
    body: buffer,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new HttpError(502, `Gagal mengunggah berkas ke Supabase Storage (${response.status}): ${detail}`);
  }

  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectPath}`;
}

module.exports = { uploadBufferToSupabase };

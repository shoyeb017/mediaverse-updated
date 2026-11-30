const { randomUUID } = require('node:crypto');
const { getSupabase } = require('../DB/supabase');
const { fail } = require('./http');
const allowed = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
function decodeImage(dataUrl) {
  const match = typeof dataUrl === 'string' && dataUrl.match(/^data:(image\/[\w+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match || !allowed[match[1]]) throw fail(400, 'Choose a JPEG, PNG, WebP, or GIF image.');
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > 2 * 1024 * 1024) throw fail(400, 'Images must be no larger than 2 MB.');
  const signatures = {
    'image/jpeg': buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
    'image/png': buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
    'image/gif': /^GIF8[79]a/.test(buffer.subarray(0,6).toString()),
    'image/webp': buffer.subarray(0,4).toString() === 'RIFF' && buffer.subarray(8,12).toString() === 'WEBP',
  };
  if (!signatures[match[1]]) throw fail(400, 'The file content does not match its image type.');
  return { buffer, contentType: match[1], extension: allowed[match[1]] };
}
async function uploadImage(dataUrl, folder, owner) {
  const { buffer, contentType, extension } = decodeImage(dataUrl);
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'mediaverse';
  const path = `${folder}/${owner}/${randomUUID()}.${extension}`;
  const supabase = getSupabase();
  const { error } = await supabase.storage.from(bucket).upload(path, buffer, { contentType, upsert: false });
  if (error) throw fail(502, 'Image upload failed. Check the Supabase bucket and backend storage settings.');
  return { url: supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl, path };
}
async function removeImage(path) {
  await getSupabase().storage.from(process.env.SUPABASE_STORAGE_BUCKET || 'mediaverse').remove([path]);
}
module.exports = { decodeImage, uploadImage, removeImage };

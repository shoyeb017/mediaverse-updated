import { apiFetch, readError } from './api';

export function imageDataUrl(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    return Promise.reject(new Error('Choose a JPEG, PNG, WebP, or GIF image.'));
  }
  if (file.size > 2 * 1024 * 1024) return Promise.reject(new Error('Images must be no larger than 2 MB.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadImage(file, folder) {
  const image = await imageDataUrl(file);
  const response = await apiFetch('/uploads', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image, folder }),
  });
  if (!response.ok) throw new Error(await readError(response, 'The image could not be uploaded.'));
  return (await response.json()).url;
}

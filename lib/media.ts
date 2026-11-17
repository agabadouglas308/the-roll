import { createClient } from '@/lib/supabase/client';

export type MediaKind = 'image' | 'video';

export const MEDIA_BUCKET = 'media';
export const MAX_MEDIA = 4;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export function mediaKind(file: File): MediaKind | null {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  return null;
}

export function mediaFileError(file: File, kind: MediaKind) {
  if (kind === 'image' && file.size > MAX_IMAGE_BYTES) {
    return 'Images must be 10 MB or smaller.';
  }
  if (kind === 'video' && file.size > MAX_VIDEO_BYTES) {
    return 'Videos must be 50 MB or smaller.';
  }
  return '';
}

export type UploadedMedia = {
  url: string;
  kind: MediaKind;
  path: string;
};

export async function uploadMedia(file: File, userId: string): Promise<UploadedMedia> {
  const supabase = createClient();
  const kind = mediaKind(file);
  if (!kind) throw new Error('Only images and videos can be uploaded.');

  const ext = (file.name.split('.').pop() || (kind === 'image' ? 'jpg' : 'mp4'))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8) || 'bin';
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    cacheControl: '3600',
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, kind, path };
}

/** Remove uploaded files when the following insert fails, so no orphans remain. */
export async function removeMedia(paths: string[]) {
  if (paths.length === 0) return;
  const supabase = createClient();
  await supabase.storage.from(MEDIA_BUCKET).remove(paths);
}

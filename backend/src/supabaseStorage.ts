import { createClient, SupabaseClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { log } from './shared/log';

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
/** Open to everyone. Holds the example pictures, and people's photos from before they were private. */
const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'wardrobe-images';

/** People's own photos. They open only with a signed link, which stops working after a day. */
const PHOTO_BUCKET = 'wardrobe-photos';
const PHOTO_LINK_SECONDS = 24 * 60 * 60;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_STORED_PHOTO_BYTES = 20 * 1024 * 1024;
const SAVE_AGAIN_AFTER_MS = 500;

const PUBLIC_PREFIX = `${SUPABASE_URL?.replace(/\/+$/, '')}/storage/v1/object/public/${STORAGE_BUCKET}/`;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  log.warn('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set, so photos are not kept in Supabase');
}

// Create Supabase client with service role key (has admin privileges)
let supabaseClient: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient {
  if (!supabaseClient) {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Supabase credentials not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables.');
    }
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
  return supabaseClient;
}

/**
 * Upload a file to Supabase Storage
 * @param filePath Local file path to upload
 * @param fileName Name for the file in storage (can include path)
 * @returns Public URL of the uploaded file
 */
export async function uploadFile(filePath: string, fileName: string): Promise<string> {
  const supabase = getSupabaseClient();
  
  // Read file from local path
  const fileBuffer = fs.readFileSync(filePath);
  
  // Upload to Supabase Storage
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(fileName, fileBuffer, {
      contentType: getContentType(fileName),
      upsert: false // Don't overwrite existing files
    });

  if (error) {
    throw new Error(`Failed to upload file to Supabase: ${error.message}`);
  }

  // Get public URL
  const { data: urlData } = supabase.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(data.path);

  return urlData.publicUrl;
}

/**
 * Upload a file buffer directly to Supabase Storage
 * @param buffer File buffer
 * @param fileName Name for the file in storage
 * @param contentType MIME type of the file
 * @returns Public URL of the uploaded file
 */
export async function uploadBuffer(
  buffer: Buffer,
  fileName: string,
  contentType: string
): Promise<string> {
  const supabase = getSupabaseClient();
  
  // Upload to Supabase Storage
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(fileName, buffer, {
      contentType,
      upsert: false
    });

  if (error) {
    throw new Error(`Failed to upload file to Supabase: ${error.message}`);
  }

  // Get public URL
  const { data: urlData } = supabase.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(data.path);

  return urlData.publicUrl;
}

/** Deletes a file from the public bucket, given its address. */
export async function deleteFile(publicUrl: string): Promise<void> {
  await removeFrom(STORAGE_BUCKET, extractStoragePath(publicUrl));
}

export async function deletePrivatePhoto(fileName: string): Promise<void> {
  await removeFrom(PHOTO_BUCKET, fileName);
}

async function removeFrom(bucket: string, filePath: string): Promise<void> {
  const { data: removed, error } = await getSupabaseClient().storage.from(bucket).remove([filePath]);
  if (error) {
    throw error;
  }
  if (removed.length === 0) {
    throw new Error(`There was no ${filePath} in ${bucket} to delete`);
  }
}

/** Makes the private bucket on the first start. */
export async function createPhotoBucket(): Promise<void> {
  const { error } = await getSupabaseClient().storage.createBucket(PHOTO_BUCKET, {
    public: false,
    fileSizeLimit: MAX_STORED_PHOTO_BYTES,
    allowedMimeTypes: PHOTO_TYPES,
  });
  if (error && !/already exists/i.test(error.message)) {
    throw error;
  }
}

/** Tries twice, because the storage service sometimes drops a request, and an outfit picture is paid for by then. */
export async function savePrivatePhoto(photo: Buffer, fileName: string, contentType: string): Promise<void> {
  // The dropped request may still have saved the photo, so the second one must be allowed to replace it.
  const save = () =>
    getSupabaseClient().storage.from(PHOTO_BUCKET).upload(fileName, photo, { contentType, upsert: true });

  let { error } = await save();
  if (error && !isRefusal(error)) {
    log.warn('Saving a photo again after the storage service failed', error);
    await new Promise(resolve => setTimeout(resolve, SAVE_AGAIN_AFTER_MS));
    ({ error } = await save());
  }
  if (error) {
    throw error;
  }
}

/** True when the storage service answered that the request itself is wrong. A lost connection has no status. */
const isRefusal = ({ status }: { status?: number }): boolean => status !== undefined && status < 500;

/** Links that open private photos for a day, by file name. A file that is missing gets no link. */
export async function signPrivatePhotos(fileNames: string[]): Promise<Map<string, string>> {
  const { data, error } = await getSupabaseClient()
    .storage.from(PHOTO_BUCKET)
    .createSignedUrls(fileNames, PHOTO_LINK_SECONDS);
  if (error) {
    throw error;
  }
  const links = new Map<string, string>();
  for (const { path: fileName, signedUrl } of data) {
    if (fileName && signedUrl) {
      links.set(fileName, signedUrl);
    }
  }
  return links;
}

/** Copies a photo from the public bucket to the private one. The public copy stays until it is deleted. */
export async function copyToPrivatePhotos(publicUrl: string, fileName: string): Promise<void> {
  const { error } = await getSupabaseClient()
    .storage.from(STORAGE_BUCKET)
    .copy(extractStoragePath(publicUrl), fileName, { destinationBucket: PHOTO_BUCKET });
  if (error) {
    throw error;
  }
}

/** True for a photo in the public bucket, where anyone with its address can open it. */
export function isPublicPhotoUrl(imageUrl: string): boolean {
  return isSupabaseConfigured() && imageUrl.startsWith(PUBLIC_PREFIX);
}

/** The public address of a stored file, or null if there is no such file. */
export async function findFileUrl(filePath: string): Promise<string | null> {
  const bucket = getSupabaseClient().storage.from(STORAGE_BUCKET);
  const { data: exists } = await bucket.exists(filePath);
  return exists ? bucket.getPublicUrl(filePath).data.publicUrl : null;
}

/** The public address of the last file added to a folder, or null if there is none. */
export async function findNewestFileUrl(folder: string): Promise<string | null> {
  const bucket = getSupabaseClient().storage.from(STORAGE_BUCKET);
  const { data: files, error } = await bucket.list(folder, {
    limit: 1,
    sortBy: { column: 'created_at', order: 'desc' },
  });
  if (error) {
    log.error('Could not list a storage folder', error, { folder });
  }
  return files?.length ? bucket.getPublicUrl(`${folder}/${files[0].name}`).data.publicUrl : null;
}

/** True for any address in our own storage, signed links included. An item must never adopt one as a shop image. */
export function isManagedImageUrl(imageUrl: string): boolean {
  if (imageUrl.startsWith('/uploads/')) {
    return true;
  }
  return !!SUPABASE_URL && imageUrl.startsWith(`${SUPABASE_URL.replace(/\/+$/, '')}/storage/`);
}

/** The path of a file in the public bucket. An address has spaces and accents encoded, and the path does not. */
function extractStoragePath(publicUrl: string): string {
  return decodeURIComponent(publicUrl.slice(PUBLIC_PREFIX.length));
}

/**
 * Get content type from file extension
 */
function getContentType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  const contentTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp'
  };
  return contentTypes[ext] || 'image/jpeg';
}

/**
 * Check if Supabase is configured
 */
export function isSupabaseConfigured(): boolean {
  return !!(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
}


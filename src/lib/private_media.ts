/**
 * Local-only photos and emails, read only when CSMD_PRIVATE_DIR is set.
 *
 * Every function returns nothing without that variable, so the normal build
 * cannot contain this data. Layout of the folder:
 *   members/<member id>.jpg|jpeg|png|webp   photo
 *   members/<member id>.yaml                email: someone@example.org
 *   news/<news id>.jpg                      photo that shows people
 *   news/<news id>-2.jpg, <news id>-3.jpg   more photos of the same post
 *   pages/contact.yaml                      email: someone@example.org
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse_yaml } from './content_reader.ts';
import { COLLECTION_NAMES, type CollectionName } from '../schemas/index.ts';
import { private_contact_schema } from '../schemas/private.ts';

const IMAGE_NAME_PATTERN = /^([a-z0-9][a-z0-9-]*)\.(jpg|jpeg|png|webp)$/;
export const PRIVATE_MEDIA_ROUTE = '/local-private';

export interface PrivateImage {
  collection: CollectionName;
  name: string;
  path: string;
}

/** Absolute path of the private folder, or null when the mode is off. */
export function get_private_dir(): string | null {
  const value = process.env.CSMD_PRIVATE_DIR;
  if (!value) return null;
  const folder = resolve(value);
  return existsSync(folder) ? folder : null;
}

function list_collection_images(folder: string, collection: CollectionName): PrivateImage[] {
  const collection_dir = join(folder, collection);
  if (!existsSync(collection_dir)) return [];
  return readdirSync(collection_dir).flatMap((file_name) => {
    const name = IMAGE_NAME_PATTERN.exec(file_name)?.[1];
    return name ? [{ collection, name, path: join(collection_dir, file_name) }] : [];
  });
}

export function list_private_images(): PrivateImage[] {
  const folder = get_private_dir();
  return folder ? COLLECTION_NAMES.flatMap((name) => list_collection_images(folder, name)) : [];
}

/** Address of a private image on the local site, or null. */
export function find_private_image_url(collection: CollectionName, name: string): string | null {
  const image = list_private_images().find((item) => item.collection === collection && item.name === name);
  return image ? `${PRIVATE_MEDIA_ROUTE}/${collection}/${name}.webp` : null;
}

/** Position of an image among the photos of one entry: 1 for "<id>", 2 for "<id>-2". */
function get_photo_position(name: string, id: string): number | null {
  if (name === id) return 1;
  if (!name.startsWith(`${id}-`)) return null;
  const suffix = name.slice(id.length + 1);
  return /^([2-9]|[1-9]\d+)$/.test(suffix) ? Number(suffix) : null;
}

/**
 * Addresses of all private photos of one entry: "<id>", "<id>-2", "<id>-3" and
 * so on. "all_ids" holds the ids of the whole collection, because "<id>-2" may
 * be the id of another entry, whose photos are then left out.
 */
export function list_private_image_urls(collection: CollectionName, id: string, all_ids: Iterable<string>): string[] {
  const other_ids = new Set(all_ids);
  other_ids.delete(id);
  const photos = list_private_images().flatMap((image) => {
    if (image.collection !== collection || other_ids.has(image.name)) return [];
    const position = get_photo_position(image.name, id);
    return position === null ? [] : [{ position, name: image.name }];
  });
  photos.sort((left, right) => left.position - right.position);
  return [...new Set(photos.map(({ name }) => `${PRIVATE_MEDIA_ROUTE}/${collection}/${name}.webp`))];
}

export function read_private_email(collection: CollectionName, name: string): string | null {
  const folder = get_private_dir();
  if (!folder) return null;
  const path = join(folder, collection, `${name}.yaml`);
  if (!existsSync(path)) return null;
  return private_contact_schema.parse(parse_yaml(readFileSync(path, 'utf8'))).email ?? null;
}

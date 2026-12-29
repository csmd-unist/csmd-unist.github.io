/** Finds the images that lie next to the data files. Astro only. */
import type { ImageMetadata } from 'astro';
import type { CollectionName } from '../schemas/index.ts';

const IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg'] as const;

const IMAGE_MODULES = import.meta.glob<{ default: ImageMetadata }>('/content/*/*.{webp,png,jpg,jpeg}', {
  eager: true,
});

/** Image by file name, for the "file" of an images entry. */
export function find_content_image(collection: CollectionName, file: string): ImageMetadata | null {
  return IMAGE_MODULES[`/content/${collection}/${file}`]?.default ?? null;
}

/** Same as find_content_image, but a missing file stops the build. */
export function get_content_image(collection: CollectionName, file: string): ImageMetadata {
  const image = find_content_image(collection, file);
  if (!image) throw new Error(`그림 파일이 없습니다: content/${collection}/${file}`);
  return image;
}

/** Image that has the same name as its data file, such as j-2026-hong-paper.webp. */
export function find_image_by_id(collection: CollectionName, id: string): ImageMetadata | null {
  for (const extension of IMAGE_EXTENSIONS) {
    const image = find_content_image(collection, `${id}.${extension}`);
    if (image) return image;
  }
  return null;
}

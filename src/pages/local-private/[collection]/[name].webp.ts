/**
 * Serves the local-only images of src/lib/private_media.ts.
 * Without CSMD_PRIVATE_DIR there are no paths, so the build writes no file.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { list_private_images } from '../../../lib/private_media.ts';

const MAX_WIDTH = 960;

export const getStaticPaths: GetStaticPaths = () =>
  list_private_images().map(({ collection, name, path }) => ({ params: { collection, name }, props: { path } }));

export const GET: APIRoute<{ path: string }> = async ({ props }) => {
  // Some phone photos have a harmless header warning, which sharp rejects by default.
  const image = await sharp(props.path, { failOn: 'error' })
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp()
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } });
};

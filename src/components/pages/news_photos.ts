/** Photos of a news entry: the committed ones, then the local-only ones that show people. */
import { list_private_image_urls } from '../../lib/private_media.ts';
import type { NewsData } from '../../schemas/news.ts';

export type NewsPhoto =
  | { kind: 'committed'; image: NewsData['images'][number] }
  | { kind: 'local'; url: string; alt: string };

/** File name without its folder and extension. */
function get_base_name(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1).replace(/\.[a-z]+$/, '');
}

/** "all_ids" holds the ids of all news entries, see list_private_image_urls. */
export function list_news_photos(id: string, data: NewsData, all_ids: readonly string[]): NewsPhoto[] {
  const committed_names = new Set(data.images.map(({ file }) => get_base_name(file)));
  const local_urls = list_private_image_urls('news', id, all_ids).filter((url) => !committed_names.has(get_base_name(url)));
  return [
    ...data.images.map((image): NewsPhoto => ({ kind: 'committed', image })),
    ...local_urls.map((url, index): NewsPhoto => {
      const position = local_urls.length > 1 ? ` (${index + 1} of ${local_urls.length})` : '';
      return { kind: 'local', url, alt: `Photo: ${data.title}${position}` };
    }),
  ];
}

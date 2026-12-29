/** News categories and the search on the news page, shared by the browser script and the tests. */
import type { NewsCategory } from '../../schemas/news.ts';

export const CATEGORY_LABELS: Record<NewsCategory, string> = {
  conference: 'Conference',
  award: 'Award',
  seminar: 'Seminar',
  people: 'People',
  'lab-life': 'Lab life',
};

/** Empty strings stand for "all". */
export interface NewsChoice {
  category: string;
  query: string;
}

export interface SearchableNews {
  /** Separated by spaces. */
  categories: string;
  text: string;
}

function normalize(text: string): string {
  return text.normalize('NFC').toLowerCase().replaceAll('\u2060', '');
}

/** Every word of the query has to occur, in any order. */
export function matches_news(choice: NewsChoice, { categories, text }: SearchableNews): boolean {
  if (choice.category !== '' && !categories.split(' ').includes(choice.category)) return false;
  const searched = normalize(text);
  return normalize(choice.query).split(/\s+/).every((word) => searched.includes(word));
}

export function is_choosing(choice: NewsChoice): boolean {
  return choice.category !== '' || choice.query.trim() !== '';
}

export function format_news_count(shown: number, total: number): string {
  if (shown === 0) return 'No news match this search.';
  return shown === total ? `${total} news` : `${shown} of ${total} news`;
}

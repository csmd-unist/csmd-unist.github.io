import { publication_schema, type PublicationData } from '../../src/schemas/publications.ts';

const DEFAULT_FIELDS = {
  type: 'journal',
  scope: 'international',
  title: 'Example title',
  authors: ['Gildong Hong', 'Jane Doe'],
  venue: 'Example Journal of Mechanics',
  year: 2026,
};

/** Valid publication data with some fields replaced. */
export function make_publication(fields: Record<string, unknown> = {}): PublicationData {
  return publication_schema.parse({ ...DEFAULT_FIELDS, ...fields });
}

/** Messages of the schema for a publication with some fields replaced. */
export function list_publication_issues(fields: Record<string, unknown>): { field: string; message: string }[] {
  const result = publication_schema.safeParse({ ...DEFAULT_FIELDS, ...fields });
  return result.success
    ? []
    : result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
}

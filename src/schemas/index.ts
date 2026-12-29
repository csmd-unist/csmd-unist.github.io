import { equipment_schema } from './equipments.ts';
import { lecture_schema } from './lectures.ts';
import { member_schema } from './members.ts';
import { news_schema } from './news.ts';
import { page_schema } from './pages.ts';
import { project_schema } from './projects.ts';
import { publication_schema } from './publications.ts';
import { research_schema } from './research.ts';

/** Folder name under content/ and the schema of its files. */
export const COLLECTION_SCHEMAS = {
  members: member_schema,
  publications: publication_schema,
  news: news_schema,
  research: research_schema,
  projects: project_schema,
  lectures: lecture_schema,
  equipments: equipment_schema,
  pages: page_schema,
} as const;

export type CollectionName = keyof typeof COLLECTION_SCHEMAS;
export const COLLECTION_NAMES = Object.keys(COLLECTION_SCHEMAS) as CollectionName[];

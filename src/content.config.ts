import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { COLLECTION_SCHEMAS } from './schemas/index.ts';

/** The file name without its extension is the entry id. */
function file_stem({ entry }: { entry: string }): string {
  return entry.replace(/\.yaml$/, '');
}

function yaml_files(folder: string) {
  return glob({ pattern: '*.yaml', base: `./content/${folder}`, generateId: file_stem });
}

export const collections = {
  members: defineCollection({ loader: yaml_files('members'), schema: COLLECTION_SCHEMAS.members }),
  publications: defineCollection({ loader: yaml_files('publications'), schema: COLLECTION_SCHEMAS.publications }),
  news: defineCollection({ loader: yaml_files('news'), schema: COLLECTION_SCHEMAS.news }),
  research: defineCollection({ loader: yaml_files('research'), schema: COLLECTION_SCHEMAS.research }),
  projects: defineCollection({ loader: yaml_files('projects'), schema: COLLECTION_SCHEMAS.projects }),
  lectures: defineCollection({ loader: yaml_files('lectures'), schema: COLLECTION_SCHEMAS.lectures }),
  equipments: defineCollection({ loader: yaml_files('equipments'), schema: COLLECTION_SCHEMAS.equipments }),
  pages: defineCollection({ loader: yaml_files('pages'), schema: COLLECTION_SCHEMAS.pages }),
};

/** Runs every rule on a content folder. */
import { dirname } from 'node:path';
import { find_misplaced_files, list_content_files } from './file_rules.ts';
import { find_image_problems } from './image_rules.ts';
import { check_names, type LinkSummary } from './member_rules.ts';
import { find_owner_problems } from './owner_rules.ts';
import { compare_problems, make_warning, type Problem } from './problem.ts';
import { find_publication_problems } from './publication_rules.ts';
import { find_reference_problems } from './reference_rules.ts';
import { read_all_source_files } from './source_files.ts';
import { find_text_problems } from './text_rules.ts';

export interface CheckReport {
  problems: Problem[];
  links: LinkSummary[];
  file_count: number;
  image_count: number;
}

export async function check_content(content_dir: string): Promise<CheckReport> {
  const { images, problems: file_problems } = list_content_files(content_dir);
  const files = read_all_source_files(content_dir);
  const names = check_names(files);
  const figure_names = images.filter(({ collection }) => collection === 'publications').map(({ name }) => name);
  const image_problems = await Promise.all(images.map(({ path, file }) => find_image_problems(path, file)));
  const problems = [
    ...file_problems,
    ...find_misplaced_files(dirname(content_dir)),
    ...find_owner_problems(dirname(content_dir)).map(make_warning),
    ...files.flatMap((file) => file.problems),
    ...image_problems.flat(),
    ...find_reference_problems(files, images),
    ...find_publication_problems(files, figure_names),
    ...names.problems,
    ...find_text_problems(files),
  ];
  return { problems: problems.sort(compare_problems), links: names.links, file_count: files.length, image_count: images.length };
}

/**
 * Reads content files with plain node, for the check scripts and the tests.
 * Astro pages use src/lib/site_data.ts instead. Both apply the same schemas.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseDocument } from 'yaml';
import type { z } from 'zod';
import { COLLECTION_SCHEMAS, type CollectionName } from '../schemas/index.ts';

export interface ContentIssue {
  /** File name relative to the content folder, such as publications/j-2026-hong-paper.yaml. */
  file: string;
  /** Field path such as "authors.1". Empty when the whole file is affected. */
  field: string;
  message: string;
}

export interface ContentRecord<Name extends CollectionName> {
  id: string;
  file: string;
  data: z.output<(typeof COLLECTION_SCHEMAS)[Name]>;
}

export interface CollectionResult<Name extends CollectionName> {
  records: ContentRecord<Name>[];
  issues: ContentIssue[];
}

/** Same YAML options as Astro 7 (@astrojs/internal-helpers/yaml). */
export function parse_yaml(source: string): unknown {
  const document = parseDocument(source, { customTags: ['timestamp'], merge: true, schema: 'core' });
  const [first_error] = document.errors;
  if (first_error) throw first_error;
  return document.toJS();
}

function read_yaml_file(path: string, file: string): { value: unknown; issues: ContentIssue[] } {
  try {
    return { value: parse_yaml(readFileSync(path, 'utf8')), issues: [] };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { value: undefined, issues: [{ file, field: '', message: `YAML 형식 오류: ${detail}` }] };
  }
}

export function read_collection<Name extends CollectionName>(
  name: Name,
  content_dir: string,
): CollectionResult<Name> {
  const folder = join(content_dir, name);
  const result: CollectionResult<Name> = { records: [], issues: [] };
  if (!existsSync(folder)) return result;
  for (const file_name of readdirSync(folder).filter((entry) => entry.endsWith('.yaml')).sort()) {
    const file = `${name}/${file_name}`;
    const { value, issues } = read_yaml_file(join(folder, file_name), file);
    result.issues.push(...issues);
    if (issues.length > 0) continue;
    const parsed = COLLECTION_SCHEMAS[name].safeParse(value);
    if (parsed.success) {
      const data = parsed.data as ContentRecord<Name>['data'];
      result.records.push({ id: file_name.replace(/\.yaml$/, ''), file, data });
    } else {
      result.issues.push(
        ...parsed.error.issues.map((issue) => ({ file, field: issue.path.join('.'), message: issue.message })),
      );
    }
  }
  return result;
}

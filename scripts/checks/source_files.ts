/**
 * Reads every data file once, with the line numbers that the reports need.
 * Same YAML options and schemas as src/lib/content_reader.ts.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LineCounter, isMap, isScalar, parseDocument, type Document } from 'yaml';
import type { z } from 'zod';
import { parse_yaml } from '../../src/lib/content_reader.ts';
import { COLLECTION_NAMES, COLLECTION_SCHEMAS, type CollectionName } from '../../src/schemas/index.ts';
import { clean_yaml_value } from '../../src/schemas/common.ts';
import { MAX_YAML_BYTES } from './file_rules.ts';
import { make_error, type Problem } from './problem.ts';
import { describe_schema_issue, describe_yaml_error } from './schema_messages.ts';

export interface SourceFile<Name extends CollectionName = CollectionName> {
  collection: Name;
  /** File name without its extension. */
  id: string;
  /** Path from the project folder. */
  file: string;
  /** The whole file as text, with its comments. */
  text: string;
  /** Values as written, with blank entries dropped. Null when the YAML is broken. */
  raw: unknown;
  /** Null when the file does not match the schema. */
  data: z.output<(typeof COLLECTION_SCHEMAS)[Name]> | null;
  document: Document;
  problems: Problem[];
  /** Line of a field such as "authors.1", or of its closest parent. */
  find_line: (field: string) => number | undefined;
}

function find_key_offset(document: Document, path: readonly (string | number)[]): number | undefined {
  const parent = path.length === 1 ? document.contents : document.getIn(path.slice(0, -1), true);
  if (!isMap(parent)) return undefined;
  const pair = parent.items.find((item) => isScalar(item.key) && item.key.value === path.at(-1));
  return isScalar(pair?.key) ? pair.key.range?.[0] : undefined;
}

function find_node_offset(document: Document, path: readonly (string | number)[]): number | undefined {
  const node = document.getIn(path, true);
  return isScalar(node) || isMap(node) ? node.range?.[0] : undefined;
}

function make_line_finder(document: Document, counter: LineCounter): (field: string) => number | undefined {
  return (field) => {
    const path = field.split('.').filter(Boolean).map((part) => (/^\d+$/.test(part) ? Number(part) : part));
    while (path.length > 0) {
      const offset = find_key_offset(document, path) ?? find_node_offset(document, path);
      if (offset !== undefined) return counter.linePos(offset).line;
      path.pop();
    }
    return undefined;
  };
}

/** Values of the file, or the reason why it cannot be read. */
function read_raw(file: string, source: string, document: Document): { raw: unknown; problems: Problem[] } {
  if (source.includes('\ufffd')) {
    const message = '글자가 깨져 있습니다. 파일이 UTF-8 로 저장되지 않았습니다.';
    const fix = '편집기에서 인코딩을 UTF-8 로 골라 다시 저장합니다. GitHub 웹 화면에서 글을 붙여 넣어 만들어도 됩니다.';
    return { raw: null, problems: [make_error({ file, message, fix })] };
  }
  const [error] = document.errors;
  if (error) return { raw: null, problems: [make_error({ file, line: error.linePos?.[0].line, ...describe_yaml_error(error) })] };
  try {
    return { raw: clean_yaml_value(parse_yaml(source)), problems: [] };
  } catch {
    const message = '파일의 형식이 맞지 않아 읽을 수 없습니다.';
    const fix = '값에 & 나 * 로 시작하는 글이 있으면 큰따옴표로 감쌉니다.';
    return { raw: null, problems: [make_error({ file, message, fix })] };
  }
}

function read_source_file<Name extends CollectionName>(collection: Name, folder: string, name: string): SourceFile<Name> {
  const source = readFileSync(join(folder, name), 'utf8');
  const file = `content/${collection}/${name}`;
  const counter = new LineCounter();
  const document = parseDocument(source, {
    customTags: ['timestamp'],
    merge: true,
    schema: 'core',
    lineCounter: counter,
  });
  const find_line = make_line_finder(document, counter);
  const { raw, problems } = read_raw(file, source, document);
  const base = { collection, id: name.replace(/\.yaml$/, ''), file, text: source, raw, document, find_line };
  if (problems.length > 0) return { ...base, data: null, problems };
  const parsed = COLLECTION_SCHEMAS[collection].safeParse(raw);
  if (parsed.success) return { ...base, data: parsed.data as SourceFile<Name>['data'], problems: [] };
  const issues = parsed.error.issues.flatMap((issue) => describe_schema_issue(collection, issue, raw));
  return {
    ...base,
    data: null,
    problems: issues.map((issue) => make_error({ file, line: find_line(issue.field), ...issue })),
  };
}

export function read_source_files<Name extends CollectionName>(collection: Name, content_dir: string): SourceFile<Name>[] {
  const folder = join(content_dir, collection);
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))
    // file_rules.ts reports a file over the limit. Reading it could take minutes.
    .filter((entry) => statSync(join(folder, entry.name)).size <= MAX_YAML_BYTES)
    .map((entry) => entry.name)
    .sort()
    .map((name) => read_source_file(collection, folder, name));
}

/** The files of every collection. Symbolic links are left out on purpose. */
export function read_all_source_files(content_dir: string): SourceFile[] {
  return COLLECTION_NAMES.flatMap((name) => read_source_files(name, content_dir) as SourceFile[]);
}

export function select_files<Name extends CollectionName>(files: readonly SourceFile[], collection: Name): SourceFile<Name>[] {
  return files.filter((file) => file.collection === collection) as SourceFile<Name>[];
}

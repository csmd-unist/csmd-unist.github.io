/** Turns YAML and schema errors into sentences that a first-year student can act on. */
import type { YAMLError } from 'yaml';
import type { z } from 'zod';
import { edit_distance } from '../../src/lib/names.ts';
import type { CollectionName } from '../../src/schemas/index.ts';
import { PUBLICATION_FIELD_NAMES, describe_field } from './field_guide.ts';

export interface Advice {
  message: string;
  fix: string;
}

const QUOTE_ADVICE = '값에 콜론 (:), #, 큰따옴표, 대괄호가 있으면 값 전체를 따옴표로 감쌉니다. 예: title: "Part 1: Example"';
const YAML_ADVICE: Partial<Record<YAMLError['code'], Advice>> = {
  BLOCK_AS_IMPLICIT_KEY: { message: '한 줄에 콜론 (:) 이 두 번 있어 읽을 수 없습니다.', fix: QUOTE_ADVICE },
  DUPLICATE_KEY: { message: '같은 항목이 두 번 있습니다.', fix: '두 줄 중 하나를 지웁니다.' },
  TAB_AS_INDENT: { message: '줄 앞에 탭이 있습니다.', fix: '탭을 지우고 빈칸 두 개로 들여 씁니다.' },
  BAD_INDENT: { message: '들여쓰기가 맞지 않습니다.', fix: '같은 묶음의 줄은 앞의 빈칸 수를 같게 맞춥니다.' },
  MISSING_CHAR: {
    message: '따옴표, 대괄호, 콜론 중 하나가 빠졌습니다.',
    fix: '연 따옴표와 대괄호를 같은 줄에서 닫았는지, 항목 이름 뒤에 콜론 (:) 과 빈칸이 있는지 확인합니다.',
  },
};
const DEFAULT_YAML_ADVICE: Advice = {
  message: '파일의 형식이 맞지 않아 읽을 수 없습니다.',
  fix: `"항목: 값" 꼴인지, 콜론 뒤에 빈칸이 있는지 확인합니다. ${QUOTE_ADVICE}`,
};

export function describe_yaml_error(error: YAMLError): Advice {
  return YAML_ADVICE[error.code] ?? DEFAULT_YAML_ADVICE;
}

function find_value(value: unknown, path: readonly PropertyKey[]): unknown {
  return path.reduce<unknown>(
    (current, key) => (typeof current === 'object' && current !== null ? Reflect.get(current, key) : undefined),
    value,
  );
}

function find_closest_field(key: string): string | undefined {
  return PUBLICATION_FIELD_NAMES.map((name) => ({ name, distance: edit_distance(key.toLowerCase(), name) }))
    .filter(({ distance }) => distance <= 2)
    .sort((left, right) => left.distance - right.distance)[0]?.name;
}

function describe_unknown_field(collection: CollectionName, key: string): string {
  const closest = collection === 'publications' ? find_closest_field(key) : undefined;
  if (closest) return `철자가 틀린 것으로 보입니다. "${key}" 대신 "${closest}" 이라고 적습니다.`;
  return '항목 이름의 철자를 확인합니다. 필요 없는 항목이면 그 줄을 지웁니다.';
}

const TYPE_MESSAGES: Record<string, string> = {
  array: '목록으로 적어야 합니다.',
  string: '글자로 적어야 합니다. 숫자만 있는 값은 큰따옴표로 감쌉니다.',
  number: '숫자로 적어야 합니다.',
  int: '정수로 적어야 합니다.',
  boolean: 'true 나 false 로 적어야 합니다.',
  object: '"항목: 값" 꼴로 적어야 합니다.',
};

function describe_issue_message(issue: z.core.$ZodIssue, value: unknown): string {
  const is_missing = value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
  if (is_missing && issue.code !== 'custom') return '필수 항목이 비어 있습니다.';
  if (issue.code === 'invalid_value') {
    return `쓸 수 없는 값입니다: ${String(value)}. ${issue.values.map(String).join(', ')} 중 하나를 적습니다.`;
  }
  if (issue.code === 'invalid_type') return TYPE_MESSAGES[issue.expected] ?? '값의 꼴이 맞지 않습니다.';
  if (issue.code === 'too_small') return issue.origin === 'array' ? '한 개 이상 적어야 합니다.' : `${issue.minimum} 이상이어야 합니다.`;
  if (issue.code === 'too_big') return `${issue.maximum} 이하여야 합니다.`;
  if (issue.code === 'invalid_union') return '값의 꼴이 맞지 않습니다.';
  if (issue.code === 'invalid_format' && issue.format === 'email') return '이메일 주소의 꼴이 아닙니다.';
  return issue.message;
}

export interface IssueAdvice extends Advice {
  field: string;
}

/** One schema issue can name several unknown fields, so the result is a list. */
export function describe_schema_issue(
  collection: CollectionName,
  issue: z.core.$ZodIssue,
  value: unknown,
): IssueAdvice[] {
  if (issue.path.length === 0 && issue.code === 'invalid_type') {
    return [{
      field: '',
      message: '파일이 비어 있거나 "항목: 값" 꼴이 아닙니다.',
      fix: '예시 파일 (scripts/templates) 의 내용을 복사해 붙이고 값을 채웁니다.',
    }];
  }
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((key) => ({
      field: [...issue.path, key].join('.'),
      message: `쓸 수 없는 항목입니다: ${key}`,
      fix: describe_unknown_field(collection, key),
    }));
  }
  const field = issue.path.join('.');
  return [{
    field,
    message: describe_issue_message(issue, find_value(value, issue.path)),
    fix: describe_field(collection, field),
  }];
}

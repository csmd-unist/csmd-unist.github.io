/**
 * CODEOWNERS must give every file a real owner before the site is published. Without
 * one, or with a team that does not exist, nobody has to approve a change.
 *
 * No npm packages here: the release job runs this without installing them.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Problem } from './problem.ts';

const OWNERS_FILE = '.github/CODEOWNERS';
const PLACEHOLDER = 'CHANGE-ME';
const EVERY_FILE = '*';
/** The only folder that people other than the administrators may approve. */
const SHARED_FOLDER = '/content/publications/';
const SITE_CONFIG_FILE = 'astro.config.ts';
const PAGES_ADDRESS_PATTERN = /site:\s*['"]https:\/\/([\w-]+)\.github\.io/i;
/** "@account", "@organization/team" or an email address. */
const OWNER_PATTERN = /^(?:@[\w-]+(?:\/[\w.-]+)?|[^\s@]+@[^\s@]+\.[^\s@]+)$/;

type OwnerFinding = Omit<Problem, 'level'>;

interface OwnerRule {
  pattern: string;
  owners: string[];
  line: number;
}

/** Lines without comments and blank lines. A space in a path is written as "\ ". */
function parse_rules(source: string): OwnerRule[] {
  return source.split(/\r?\n/).flatMap((text, position) => {
    const [pattern, ...owners] = text.replace(/(^|\s)#.*$/, '').trim().split(/(?<!\\)\s+/);
    return pattern ? [{ pattern, owners, line: position + 1 }] : [];
  });
}

/** Each placeholder once, at its first line. */
function find_placeholders(rules: readonly OwnerRule[]): OwnerFinding[] {
  const found = rules.flatMap(({ owners, line }) => owners.filter((owner) => owner.includes(PLACEHOLDER)).map((owner) => ({ owner, line })));
  const first_uses = found.filter(({ owner }, position) => found.findIndex((item) => item.owner === owner) === position);
  return first_uses.map(({ owner, line }) => ({
    file: OWNERS_FILE,
    line,
    field: owner,
    message: `승인자가 아직 임시 이름입니다: ${owner}. 이대로 게시하면 관리자 승인 없이 변경이 병합될 수 있습니다.`,
    fix: `관리자가 이 파일의 ${owner} 를 모두 실제 GitHub 계정이나 팀으로 바꿉니다. 예: @계정이름 또는 @csmd-unist/팀이름. 저장소의 쓰기 권한이 있는 계정이나 팀이어야 합니다.`,
  }));
}

function find_ownerless_rules(rules: readonly OwnerRule[]): OwnerFinding[] {
  const ownerless = rules.filter(({ owners }) => owners.length === 0 || !owners.every((owner) => OWNER_PATTERN.test(owner)));
  return ownerless.map(({ pattern, line }) => ({
    file: OWNERS_FILE,
    line,
    field: pattern,
    message: `승인자가 없거나 잘못 적힌 규칙입니다: ${pattern}. 여기에 맞는 파일은 승인 없이 병합될 수 있습니다.`,
    fix: `경로 뒤에 승인자를 @ 로 시작하게 적습니다. 예: ${pattern} @계정이름`,
  }));
}

function find_missing_default_rule(rules: readonly OwnerRule[]): OwnerFinding[] {
  if (rules.some(({ pattern }) => pattern === EVERY_FILE)) return [];
  return [{
    file: OWNERS_FILE,
    field: EVERY_FILE,
    message: '모든 파일에 적용되는 * 규칙이 없습니다. 다른 규칙에 없는 파일은 승인 없이 병합될 수 있습니다.',
    fix: '다른 규칙보다 위에 한 줄을 적습니다. 예: * @csmd-unist/팀이름',
  }];
}

/** A later rule wins, so one line could hand the workflows to somebody else. */
function find_loose_rules(rules: readonly OwnerRule[]): OwnerFinding[] {
  const default_rules = rules.filter(({ pattern }) => pattern === EVERY_FILE);
  const admins = new Set(default_rules[0]?.owners);
  if (admins.size === 0) return [];
  const fix = `관리자만 승인하도록 ${EVERY_FILE} 규칙과 같은 승인자를 적습니다. 논문 승인자는 ${SHARED_FOLDER} 에만 적습니다.`;
  return rules
    .filter(({ pattern, owners }) => !pattern.startsWith(SHARED_FOLDER) && owners.some((owner) => !admins.has(owner)))
    .map(({ pattern, line }) => ({
      file: OWNERS_FILE,
      line,
      field: pattern,
      message: `관리자가 아닌 승인자가 있는 규칙입니다: ${pattern}.`,
      fix,
    }));
}

/** GitHub ignores a line with these signs, so it protects nothing. */
function find_unsupported_rules(rules: readonly OwnerRule[]): OwnerFinding[] {
  return rules
    .filter(({ pattern }) => /^!|[[\]]/.test(pattern))
    .map(({ pattern, line }) => ({
      file: OWNERS_FILE,
      line,
      field: pattern,
      message: `GitHub 이 읽지 못하는 규칙입니다: ${pattern}.`,
      fix: '! 와 [ ] 를 쓰지 않고 폴더나 파일의 경로를 적습니다.',
    }));
}

/** Teams of another organization and an address of another account are leftovers of the draft name. */
export function find_foreign_names(project_dir: string, organization: string): OwnerFinding[] {
  const expected = organization.toLowerCase();
  const owners_path = join(project_dir, OWNERS_FILE);
  const rules = existsSync(owners_path) ? parse_rules(readFileSync(owners_path, 'utf8')) : [];
  const foreign_teams = rules.flatMap(({ owners, line }) =>
    owners
      .filter((owner) => owner.includes('/') && owner.slice(1).split('/')[0]?.toLowerCase() !== expected)
      .map((owner) => ({ file: OWNERS_FILE, line, field: owner, message: `다른 Organization 의 팀입니다: ${owner}.`, fix: `@${organization}/팀이름 으로 바꿉니다.` })),
  );
  const config_path = join(project_dir, SITE_CONFIG_FILE);
  const account = existsSync(config_path) ? PAGES_ADDRESS_PATTERN.exec(readFileSync(config_path, 'utf8'))?.[1] : undefined;
  if (account === undefined || account.toLowerCase() === expected) return foreign_teams;
  const message = `홈페이지 주소가 다른 계정의 것입니다: ${account}.github.io.`;
  return [...foreign_teams, { file: SITE_CONFIG_FILE, field: 'site', message, fix: `site 를 https://${expected}.github.io 로 바꿉니다.` }];
}

/** The caller decides whether a finding is a warning or an error. */
export function find_owner_problems(project_dir: string): OwnerFinding[] {
  const path = join(project_dir, OWNERS_FILE);
  if (!existsSync(path)) return [];
  const rules = parse_rules(readFileSync(path, 'utf8'));
  return [...find_missing_default_rule(rules), ...find_ownerless_rules(rules), ...find_loose_rules(rules), ...find_unsupported_rules(rules), ...find_placeholders(rules)];
}

export function find_missing_owner_file(project_dir: string): OwnerFinding[] {
  if (existsSync(join(project_dir, OWNERS_FILE))) return [];
  return [{
    file: OWNERS_FILE,
    field: '',
    message: '승인자를 정하는 파일이 없습니다.',
    fix: '이 파일을 되돌립니다. 없으면 관리자 승인 없이 변경이 병합될 수 있습니다.',
  }];
}

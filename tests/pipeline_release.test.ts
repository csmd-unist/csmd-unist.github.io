import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { check_content } from '../scripts/checks/run_checks.ts';
import { make_project, write_project_file, write_valid_content } from './helpers/pipeline_content.ts';

const REAL_OWNERS = '# CHANGE-ME in a comment does not count\n* @csmd-unist/admins # CHANGE-ME later\n/content/publications/ @account-one @account-two\n';
const PLACEHOLDER_OWNERS = '* @csmd-unist/CHANGE-ME-admins\n/content/publications/ @csmd-unist/CHANGE-ME-approvers @csmd-unist/CHANGE-ME-admins\n';
let project = '';

/** Runs a copy without node_modules, as the release job does. */
function run_release_check(env: Record<string, string> = {}): { status: number | null; output: string } {
  const { GITHUB_ACTIONS: _actions, GITHUB_STEP_SUMMARY: _summary, GITHUB_REPOSITORY_OWNER: _owner, ...own_env } = process.env;
  const options = { cwd: project, encoding: 'utf8', env: { ...own_env, ...env } } as const;
  const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/check_release.ts'], options);
  return { status, output: stdout + stderr };
}

beforeEach(() => {
  project = make_project();
  cpSync('scripts', join(project, 'scripts'), { recursive: true });
  write_project_file(project, 'package.json', '{ "type": "module" }');
  write_valid_content(project);
});

afterEach(() => rmSync(project, { recursive: true }));

test('placeholder owners stop the release with a Korean explanation', () => {
  write_project_file(project, '.github/CODEOWNERS', PLACEHOLDER_OWNERS);
  const summary_path = join(project, 'summary.md');
  const { status, output } = run_release_check({ GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary_path });
  assert.equal(status, 1);
  assert.match(output, /\[오류 1\] \.github\/CODEOWNERS \(1번째 줄\)\n {2}항목: @csmd-unist\/CHANGE-ME-admins\n {2}내용: 승인자가 아직 임시 이름입니다/);
  assert.match(output, /\[오류 2\] \.github\/CODEOWNERS \(2번째 줄\)\n {2}항목: @csmd-unist\/CHANGE-ME-approvers/);
  assert.match(output, /게시할 수 없습니다/);
  assert.equal(output.split('\n').filter((line) => line.startsWith('::error file=.github/CODEOWNERS,')).length, 2);
  assert.match(readFileSync(summary_path, 'utf8'), /게시 전 검사: 실패/);
});

test('a missing CODEOWNERS file stops the release', () => {
  const { status, output } = run_release_check();
  assert.equal(status, 1);
  assert.match(output, /승인자를 정하는 파일이 없습니다/);
});

const UNPROTECTED: [name: string, source: string, message: RegExp][] = [
  ['an empty file', '', /모든 파일에 적용되는 \* 규칙이 없습니다/],
  ['only comments', '# * @account\n\n', /모든 파일에 적용되는 \* 규칙이 없습니다/],
  ['no rule for every file', '/content/ @account\n', /모든 파일에 적용되는 \* 규칙이 없습니다/],
  ['a default rule without an owner', '*\n', /\(1번째 줄\)\n {2}항목: \*\n {2}내용: 승인자가 없거나 잘못 적힌/],
  ['a later rule without an owner', '* @account\n/scripts/ # @account\n', /\(2번째 줄\)\n {2}항목: \/scripts\/\n {2}내용: 승인자가 없거나/],
  ['somebody else for the workflows', '* @account\n/.github/ @student\n', /관리자가 아닌 승인자/],
  ['a second default rule', '* @account\n* @student\n', /관리자가 아닌 승인자/],
  ['a rule that GitHub cannot read', '* @account\n/[a-z]/ @account\n', /읽지 못하는 규칙/],
  ['an owner without @', '* account\n', /승인자가 없거나 잘못 적힌/],
];

for (const [name, source, message] of UNPROTECTED) {
  test(`CODEOWNERS that protects too little stops the release: ${name}`, () => {
    write_project_file(project, '.github/CODEOWNERS', source);
    const { status, output } = run_release_check();
    assert.equal(status, 1);
    assert.match(output, message);
    assert.doesNotMatch(output, /\[오류 2\]/);
  });
}

test('a leftover draft name stops the release', () => {
  write_project_file(project, '.github/CODEOWNERS', '* @lab-one/admins\n');
  write_project_file(project, 'astro.config.ts', "export default { site: 'https://lab-two.github.io' };\n");
  const { status, output } = run_release_check({ GITHUB_REPOSITORY_OWNER: 'Lab-One' });
  assert.equal(status, 1);
  assert.match(output, /다른 계정의 것입니다: lab-two\.github\.io/);
  assert.doesNotMatch(output, /다른 Organization/);
  assert.match(run_release_check({ GITHUB_REPOSITORY_OWNER: 'lab-two' }).output, /다른 Organization 의 팀입니다: @lab-one\/admins/);
});

test('real owners pass, whatever the comments say', () => {
  write_project_file(project, '.github/CODEOWNERS', REAL_OWNERS);
  const { status, output } = run_release_check();
  assert.equal(status, 0, output);
  assert.match(output, /게시할 수 있습니다/);
});

test('the content check shows placeholder owners as warnings only', async () => {
  write_project_file(project, '.github/CODEOWNERS', PLACEHOLDER_OWNERS);
  const { problems } = await check_content(join(project, 'content'));
  assert.deepEqual(problems.map(({ level, file }) => [level, file]), [['warning', '.github/CODEOWNERS'], ['warning', '.github/CODEOWNERS']]);
});

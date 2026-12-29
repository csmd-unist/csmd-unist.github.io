/**
 * Checks what must be settled before the site is published. deploy.yml runs this
 * before the deploy job; "npm run check" shows the same findings as warnings.
 *
 * Usage: npm run check:release
 * Uses node only, so that the job does not need "npm ci".
 */
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { find_foreign_names, find_missing_owner_file, find_owner_problems } from './checks/owner_rules.ts';
import { make_error } from './checks/problem.ts';
import { format_problem } from './checks/report_console.ts';
import { format_annotation, format_problem_table } from './checks/report_github.ts';

function main(): void {
  const project_dir = resolve('.');
  // GitHub Actions sets this to the account that holds the repository.
  const organization = process.env.GITHUB_REPOSITORY_OWNER;
  const problems = [
    ...find_missing_owner_file(project_dir),
    ...find_owner_problems(project_dir),
    ...(organization ? find_foreign_names(project_dir, organization) : []),
  ].map(make_error);
  for (const [position, problem] of problems.entries()) console.log(`${format_problem(problem, position + 1)}\n`);
  console.log(problems.length > 0 ? '결과: 게시할 수 없습니다. 위의 오류를 고친 뒤 다시 실행합니다.' : '결과: 게시할 수 있습니다.');
  if (process.env.GITHUB_ACTIONS === 'true') for (const problem of problems) console.log(format_annotation(problem));
  if (process.env.GITHUB_STEP_SUMMARY && problems.length > 0) {
    const summary = ['## 게시 전 검사: 실패', ...format_problem_table('오류', problems)].join('\n\n');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  }
  if (problems.length > 0) process.exitCode = 1;
}

main();

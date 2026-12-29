/**
 * Checks the files in content/ and explains every problem in Korean.
 *
 * Usage:
 *   npm run check                         warnings of unchanged files are only counted
 *   npm run check -- --all                every warning
 *   node scripts/check_content.ts --content <folder>
 *
 * In GitHub Actions it also writes marks for the changed files and a summary.
 * CHECK_BASE names the commit to compare with, such as HEAD^1.
 * Exit code: 1 with errors, 0 with warnings only.
 */
import { appendFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { list_files_changed_since, list_uncommitted_files } from './checks/git_files.ts';
import { format_report } from './checks/report_console.ts';
import { format_summary, list_annotations } from './checks/report_github.ts';
import { check_content } from './checks/run_checks.ts';

function find_changed_files(project_dir: string): Set<string> {
  const base = process.env.CHECK_BASE;
  return new Set(base ? list_files_changed_since(project_dir, base) : list_uncommitted_files(project_dir));
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { all: { type: 'boolean', default: false }, content: { type: 'string', default: 'content' } },
  });
  const content_dir = resolve(values.content);
  if (!existsSync(content_dir)) {
    console.error(`${content_dir} 폴더가 없습니다. 저장소의 맨 위 폴더에서 실행합니다.`);
    process.exitCode = 1;
    return;
  }
  const report = await check_content(content_dir);
  const changed = values.all ? new Set<string>() : find_changed_files(dirname(content_dir));
  console.log(format_report(report, changed));
  if (process.env.GITHUB_ACTIONS === 'true') {
    for (const annotation of list_annotations(report, changed)) console.log(annotation);
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, format_summary(report, changed));
  if (report.problems.some(({ level }) => level === 'error')) process.exitCode = 1;
}

await main();

/** Prints the result of the content check for a person. */
import type { LinkSummary } from './member_rules.ts';
import type { Problem } from './problem.ts';
import type { CheckReport } from './run_checks.ts';
import { escape_log_text } from './safe_output.ts';

const LEVEL_TITLES = { error: '오류', warning: '경고' } as const;

export function format_problem(problem: Problem, position: number): string {
  const lines = [
    `[${LEVEL_TITLES[problem.level]} ${position}] ${problem.file}${problem.line ? ` (${problem.line}번째 줄)` : ''}`,
    ...(problem.field ? [`  항목: ${problem.field}`] : []),
    `  내용: ${problem.message}`,
    `  고치는 방법: ${problem.fix}`,
  ];
  return lines.map(escape_log_text).join('\n');
}

export function format_links({ file, authors }: LinkSummary): string {
  const names = authors.map(({ name, member_id }) => `    ${name}: ${member_id ? `구성원 ${member_id}` : '외부 저자'}`);
  return [`  ${file}`, ...names].map(escape_log_text).join('\n');
}

/** Warnings of files that the user did not touch are only counted. */
export function select_visible_problems(report: CheckReport, changed: ReadonlySet<string>): Problem[] {
  if (changed.size === 0) return report.problems;
  return report.problems.filter(({ level, file }) => level === 'error' || changed.has(file));
}

export function select_changed_links(report: CheckReport, changed: ReadonlySet<string>): LinkSummary[] {
  return report.links.filter(({ file }) => changed.has(file));
}

export function format_totals({ problems, links, file_count, image_count }: CheckReport): string {
  const authors = links.flatMap((link) => link.authors);
  const member_count = authors.filter(({ member_id }) => member_id !== null).length;
  const error_count = problems.filter(({ level }) => level === 'error').length;
  return [
    `데이터 파일 ${file_count}개, 그림 ${image_count}개 검사.`,
    ...(links.length > 0 ? [`저자 ${authors.length}명 중 구성원 연결 ${member_count}명, 외부 ${authors.length - member_count}명.`] : []),
    `오류 ${error_count}건, 경고 ${problems.length - error_count}건.`,
  ].join(' ');
}

export function format_report(report: CheckReport, changed: ReadonlySet<string>): string {
  const visible = select_visible_problems(report, changed);
  const errors = visible.filter(({ level }) => level === 'error');
  const warnings = visible.filter(({ level }) => level === 'warning');
  const links = select_changed_links(report, changed);
  const hidden_count = report.problems.length - visible.length;
  return [
    ...errors.map((problem, position) => format_problem(problem, position + 1)),
    ...warnings.map((problem, position) => format_problem(problem, position + 1)),
    ...(links.length > 0 ? [`바꾼 파일의 저자 연결 결과\n${links.map(format_links).join('\n')}`] : []),
    ...(hidden_count > 0 ? [`바꾸지 않은 파일의 경고 ${hidden_count}건은 줄였습니다. 모두 보려면: npm run check -- --all`] : []),
    format_totals(report),
    errors.length > 0 ? '결과: 실패. 위의 오류를 고친 뒤 다시 실행합니다.' : '결과: 통과',
  ].join('\n\n');
}

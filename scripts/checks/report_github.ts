/** Shows the result on the web pages of GitHub: marks in the changed files and a job summary. */
import type { LinkSummary } from './member_rules.ts';
import type { Problem } from './problem.ts';
import { format_totals, select_changed_links, select_visible_problems } from './report_console.ts';
import type { CheckReport } from './run_checks.ts';
import { escape_command_data, escape_command_property, escape_html } from './safe_output.ts';

/** GitHub shows ten marks of each level per step. */
const MAX_ANNOTATIONS = 10;
/** A summary may hold 1 MiB. */
const MAX_SUMMARY_ROWS = 200;

export function format_annotation({ level, file, line, field, message, fix }: Problem): string {
  const properties = [`file=${escape_command_property(file)}`, `line=${line ?? 1}`, `title=${escape_command_property(field || '파일')}`];
  return `::${level} ${properties.join(',')}::${escape_command_data(`${message}\n고치는 방법: ${fix}`)}`;
}

export function list_annotations(report: CheckReport, changed: ReadonlySet<string>): string[] {
  const visible = select_visible_problems(report, changed);
  const by_change = (left: Problem, right: Problem) => Number(changed.has(right.file)) - Number(changed.has(left.file));
  return (['error', 'warning'] as const).flatMap((level) =>
    visible.filter((problem) => problem.level === level).sort(by_change).slice(0, MAX_ANNOTATIONS).map(format_annotation),
  );
}

function format_table(headings: readonly string[], rows: readonly string[][]): string {
  const head = `<tr>${headings.map((heading) => `<th>${heading}</th>`).join('')}</tr>`;
  const body = rows.slice(0, MAX_SUMMARY_ROWS).map((row) => `<tr>${row.map((cell) => `<td>${escape_html(cell)}</td>`).join('')}</tr>`);
  const rest = rows.length > MAX_SUMMARY_ROWS ? `\n\n나머지 ${rows.length - MAX_SUMMARY_ROWS}건은 실행 기록에서 봅니다.` : '';
  return `<table>${head}\n${body.join('\n')}\n</table>${rest}`;
}

export function format_problem_table(title: string, problems: readonly Problem[]): string[] {
  if (problems.length === 0) return [];
  const rows = problems.map(({ file, line, field, message, fix }) => [line ? `${file} (${line}번째 줄)` : file, field || '파일', message, fix]);
  return [`### ${title} ${problems.length}건`, format_table(['파일', '항목', '내용', '고치는 방법'], rows)];
}

function format_link_table(links: readonly LinkSummary[]): string[] {
  if (links.length === 0) return [];
  const rows = links.flatMap(({ file, authors }) => authors.map(({ name, member_id }) => [file, name, member_id ?? '외부 저자']));
  return ['### 바꾼 파일의 저자 연결 결과', format_table(['파일', '저자', '연결된 구성원'], rows)];
}

/** Markdown for GITHUB_STEP_SUMMARY. */
export function format_summary(report: CheckReport, changed: ReadonlySet<string>): string {
  const visible = select_visible_problems(report, changed);
  const errors = visible.filter(({ level }) => level === 'error');
  return `${[
    `## 콘텐츠 검사: ${errors.length > 0 ? '실패' : '통과'}`,
    ...(errors.length > 0 ? ['아래 표의 파일을 고쳐 같은 PR 에 다시 올리면 검사가 자동으로 다시 실행됩니다.'] : []),
    ...format_problem_table('오류', errors),
    ...format_problem_table('경고', visible.filter(({ level }) => level === 'warning')),
    ...format_link_table(select_changed_links(report, changed)),
    format_totals(report),
  ].join('\n\n')}\n`;
}

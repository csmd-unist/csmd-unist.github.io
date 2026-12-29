/** One finding of the content check. The texts are Korean because students read them. */
export type ProblemLevel = 'error' | 'warning';

export interface Problem {
  level: ProblemLevel;
  /** Path from the project folder, such as content/publications/j-2026-hong-paper.yaml. */
  file: string;
  line?: number | undefined;
  /** Field such as "title" or "authors.1". Empty when the whole file is affected. */
  field: string;
  message: string;
  /** What to do about it. */
  fix: string;
}

type ProblemDetails = Omit<Problem, 'level' | 'field'> & { field?: string };

export function make_error(details: ProblemDetails): Problem {
  return { field: '', ...details, level: 'error' };
}

export function make_warning(details: ProblemDetails): Problem {
  return { field: '', ...details, level: 'warning' };
}

/** Errors first, then by file and line. */
export function compare_problems(left: Problem, right: Problem): number {
  return (
    left.level.localeCompare(right.level) ||
    left.file.localeCompare(right.file) ||
    (left.line ?? 0) - (right.line ?? 0) ||
    left.field.localeCompare(right.field)
  );
}

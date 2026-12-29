/** File lists from git. Outside a repository every list is empty. */
import { execFileSync } from 'node:child_process';

function run_git(project_dir: string, options: string[]): string[] {
  try {
    const output = execFileSync('git', options, { cwd: project_dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return output.split('\0').filter(Boolean);
  } catch {
    return [];
  }
}

/** Files that git knows or would add. */
export function list_repository_files(project_dir: string): string[] {
  return run_git(project_dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
}

/** Content files that differ from a commit, such as the base of a pull request. */
export function list_files_changed_since(project_dir: string, base: string): string[] {
  return run_git(project_dir, ['diff', '--name-only', '-z', '--relative', '--diff-filter=d', '--end-of-options', base, '--', 'content']);
}

/** Content files that are not committed yet. */
export function list_uncommitted_files(project_dir: string): string[] {
  const added = run_git(project_dir, ['ls-files', '-z', '--others', '--exclude-standard', '--', 'content']);
  return [...new Set([...list_files_changed_since(project_dir, 'HEAD'), ...added])];
}

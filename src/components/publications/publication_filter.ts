/** Filter rules, shared by the browser script and the tests. */

/** An empty string stands for "all". */
export interface FilterChoice {
  type: string;
  scope: string;
  year: string;
}

export const NO_FILTER: FilterChoice = { type: '', scope: '', year: '' };

function accepts(choice: string, value: string | undefined): boolean {
  return choice === '' || choice === value;
}

export function accepts_group(choice: FilterChoice, group: { type?: string; scope?: string }): boolean {
  return accepts(choice.type, group.type) && accepts(choice.scope, group.scope);
}

export function accepts_year(choice: FilterChoice, year: string | undefined): boolean {
  return accepts(choice.year, year);
}

export function is_filtering(choice: FilterChoice): boolean {
  return choice.type !== '' || choice.scope !== '' || choice.year !== '';
}

export function format_result_count(shown: number, total: number): string {
  if (shown === 0) return 'No publications match this filter.';
  const noun = total === 1 ? 'publication' : 'publications';
  return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
}

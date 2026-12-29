/** Helpers for dates that may lack a day or a month. All input is ISO style. */

const PARTIAL_DATE_PATTERN = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface DateParts {
  year: number;
  month?: number;
  day?: number;
}

function parse_partial_date(value: string): DateParts | null {
  const match = PARTIAL_DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  if (match[2] === undefined) return { year };
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  if (match[3] === undefined) return { year, month };
  const day = Number(match[3]);
  const days_in_month = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= 1 && day <= days_in_month ? { year, month, day } : null;
}

export function is_partial_date(value: string): boolean {
  return parse_partial_date(value) !== null;
}

export function is_date_or_range(value: string): boolean {
  const parts = value.split('/');
  if (parts.length === 1) return is_partial_date(value);
  const [start = '', end = ''] = parts;
  return parts.length === 2 && is_partial_date(start) && is_partial_date(end) && start <= end;
}

/** "2026-07" becomes "Jul 2026", "2026-07-19" becomes "Jul 19, 2026". */
export function format_partial_date(value: string): string {
  const parts = parse_partial_date(value);
  if (!parts) return value;
  if (parts.month === undefined) return String(parts.year);
  const month = MONTH_NAMES[parts.month - 1];
  return parts.day === undefined ? `${month} ${parts.year}` : `${month} ${parts.day}, ${parts.year}`;
}

/** Format a single date or a "start/end" range. */
export function format_date_or_range(value: string): string {
  return value.split('/').map(format_partial_date).join(' to ');
}

export function get_year(value: string): number {
  return Number(value.slice(0, 4));
}

/** Newest first. A date without a day comes after the full dates of that month. */
export function compare_dates_descending(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? 1 : -1;
}

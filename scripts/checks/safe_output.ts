/**
 * Escaping for text that comes from data files. A pull request can contain any
 * text, so it must not turn into a terminal code, a workflow command or HTML.
 */
const CONTROL_PATTERN = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g;
const DIRECTION_PATTERN = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

/** One printable line. "##[" and "::" would start a command of the GitHub runner. */
export function escape_log_text(text: string): string {
  return text
    .replace(CONTROL_PATTERN, ' ')
    .replace(DIRECTION_PATTERN, '')
    .replace(/##\[/g, '## [')
    .replace(/:(?=:)/g, ': ');
}

/** Message of a workflow command. */
export function escape_command_data(text: string): string {
  return text.replace(DIRECTION_PATTERN, '').replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

/** Property of a workflow command, such as "file=". */
export function escape_command_property(text: string): string {
  return escape_command_data(text).replace(/:/g, '%3A').replace(/,/g, '%2C');
}

/** Text inside an HTML element of the job summary. No line breaks, so Markdown stays off. */
export function escape_html(text: string): string {
  return text
    .replace(CONTROL_PATTERN, ' ')
    .replace(DIRECTION_PATTERN, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

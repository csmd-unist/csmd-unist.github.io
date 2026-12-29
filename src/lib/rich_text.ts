/**
 * A small text notation for the "body" fields.
 *
 * Supported: paragraphs separated by a blank line, "## heading", "- item",
 * "1. item", **strong** and [label](https://...). The parser returns data, not
 * HTML, so components print every character through Astro's escaping.
 */
import { is_safe_link } from './links.ts';

export type InlinePiece =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'link'; text: string; href: string };

export type TextBlock =
  | { kind: 'paragraph'; pieces: InlinePiece[] }
  | { kind: 'heading'; pieces: InlinePiece[] }
  | { kind: 'bullet_list'; items: InlinePiece[][] }
  | { kind: 'numbered_list'; items: InlinePiece[][] };

const INLINE_PATTERN = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/g;
const LINK_PATTERN = /\[([^\]]+)\]\(([^)]*)\)/g;
/** A link text that a reader takes for an address. */
const ADDRESS_LABEL_PATTERN = /^\s*(?:https?:\/\/|www\.)([^\s/?#:]+)/i;
const HTML_TAG_PATTERN = /<\/?[a-z][a-z0-9-]*(\s[^<>]*)?\/?>|<!--/i;
const HEADING_PATTERN = /^#{1,6}\s+(.*)$/;
const BULLET_PATTERN = /^[-*]\s+(.*)$/;
const NUMBER_PATTERN = /^\d+[.)]\s+(.*)$/;

export function parse_inline(source: string): InlinePiece[] {
  const pieces: InlinePiece[] = [];
  let position = 0;
  for (const match of source.matchAll(INLINE_PATTERN)) {
    const [whole, strong, label, href] = match;
    if (href !== undefined && !is_safe_link(href)) continue;
    if (match.index > position) {
      pieces.push({ kind: 'text', text: source.slice(position, match.index) });
    }
    if (strong !== undefined) {
      pieces.push({ kind: 'strong', text: strong });
    } else if (label !== undefined && href !== undefined) {
      pieces.push({ kind: 'link', text: label, href });
    }
    position = match.index + whole.length;
  }
  if (position < source.length) pieces.push({ kind: 'text', text: source.slice(position) });
  return pieces;
}

type LineKind = 'heading' | 'bullet_list' | 'numbered_list' | 'paragraph';

function classify_line(line: string): { kind: LineKind; content: string } {
  const heading = HEADING_PATTERN.exec(line);
  if (heading) return { kind: 'heading', content: heading[1] ?? '' };
  const bullet = BULLET_PATTERN.exec(line);
  if (bullet) return { kind: 'bullet_list', content: bullet[1] ?? '' };
  const numbered = NUMBER_PATTERN.exec(line);
  if (numbered) return { kind: 'numbered_list', content: numbered[1] ?? '' };
  return { kind: 'paragraph', content: line };
}

interface RawBlock {
  kind: LineKind;
  lines: string[];
}

function group_lines(source: string): RawBlock[] {
  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;
  for (const raw_line of source.split(/\r?\n/)) {
    const line = raw_line.trim();
    if (line === '') {
      current = null;
      continue;
    }
    const { kind, content } = classify_line(line);
    const is_wrapped_item = kind === 'paragraph' && /^\s/.test(raw_line) && current?.kind.endsWith('_list');
    if (current && is_wrapped_item) {
      current.lines.push(`${current.lines.pop() ?? ''} ${content}`);
    } else if (current && current.kind === kind && kind !== 'heading') {
      current.lines.push(content);
    } else {
      current = { kind, lines: [content] };
      blocks.push(current);
    }
  }
  return blocks;
}

export function parse_rich_text(source: string): TextBlock[] {
  return group_lines(source).map(({ kind, lines }): TextBlock => {
    if (kind === 'paragraph' || kind === 'heading') {
      return { kind, pieces: parse_inline(lines.join(' ')) };
    }
    return { kind, items: lines.map(parse_inline) };
  });
}

function get_host(value: string): string {
  return value.toLowerCase().replace(/^www\./, '');
}

/** "[https://a.example](https://b.example)" sends the reader somewhere else than it says. */
function is_misleading_link(label: string, href: string): boolean {
  const shown = ADDRESS_LABEL_PATTERN.exec(label)?.[1];
  return shown !== undefined && URL.canParse(href) && get_host(shown) !== get_host(new URL(href).hostname);
}

/** Problems that must stop a file from being accepted, in Korean. */
export function find_rich_text_problems(source: string): string[] {
  const problems: string[] = [];
  if (HTML_TAG_PATTERN.test(source)) {
    problems.push('HTML 태그는 쓸 수 없습니다. 태그를 지우고 글만 남깁니다.');
  }
  for (const [, label = '', href = ''] of source.matchAll(LINK_PATTERN)) {
    // A closing bracket inside the address cuts it short here; the scheme is what matters.
    if (!/^(https:\/\/|mailto:)/i.test(href) || !is_safe_link(href)) {
      problems.push(`링크 "${href}" 는 https:// 또는 mailto: 로 시작해야 합니다.`);
    } else if (is_misleading_link(label, href)) {
      problems.push(`링크의 글자 "${label}" 와 실제 주소 "${href}" 가 다릅니다. 같은 주소로 맞추거나 글자를 설명으로 바꿉니다.`);
    }
  }
  return problems;
}

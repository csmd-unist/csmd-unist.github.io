/**
 * Checks the built site: nothing loads from another domain, nothing is blocked
 * by the CSP, no video, animation or personal data slipped in, and every
 * internal link works.
 *
 * Usage: npm run check:dist   (after npm run build)
 *        node scripts/check_dist.ts <dist folder>
 *
 * No email address may be readable in the files. Published ones go through
 * src/components/common/ProtectedEmail.astro.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspect_image } from './checks/image_format.ts';
import { find_emails, find_private_numbers } from './checks/personal_data.ts';
import { escape_log_text } from './checks/safe_output.ts';

export interface DistProblem {
  file: string;
  message: string;
}

const REQUIRED_CSP = "default-src 'self'";
/** Every policy directive may name this site or nothing. */
const ALLOWED_CSP_SOURCES = ["'self'", "'none'"];
const FORBIDDEN_TAGS = [
  'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'video', 'audio', 'form', 'base',
  'marquee', 'animate', 'animatemotion', 'animatetransform', 'foreignobject',
];
/** Everything that a page of this site needs. Videos, GIF, SVG and source files are not in the list.
 * XML is left out as well: a browser runs scripts inside it, and no CSP applies there. */
const ALLOWED_EXTENSIONS = ['.html', '.css', '.js', '.woff2', '.webp', '.avif', '.png', '.jpg', '.jpeg', '.ico', '.txt'];
const ALLOWED_NAMES = ['.nojekyll', 'CNAME'];
const INSPECTED_IMAGES = ['.webp', '.png', '.jpg', '.jpeg'];
const TEXT_EXTENSIONS = ['.html', '.css', '.js', '.txt'];
const FORBIDDEN_CALLS: [name: string, pattern: RegExp][] = [
  ['fetch', /(?<![\w$.])(?:(?:window|globalThis|self)\.)?fetch\(/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['sendBeacon', /\bsendBeacon\b/],
  ['WebSocket', /\bWebSocket\b/],
  ['EventSource', /\bEventSource\b/],
  ['eval', /(?<![\w$.])eval\(|\bnew Function\(/],
  ['document.cookie', /\bdocument\.cookie\b/],
  ['innerHTML', /\.(?:innerHTML|outerHTML)\s*=(?!=)|\binsertAdjacentHTML\b/],
  ['외부 import', /\b(?:import|from)\s*\(?\s*["'`](?:https?:)?\/\//],
];
const TAG_PATTERN = /<([a-z][a-z0-9-]*)((?:\s+[^\s=>\/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?|\s*\/)*)\s*>/gi;
const ATTRIBUTE_PATTERN = /([^\s=>\/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;
const CSS_ADDRESS_PATTERN = /url\(\s*["']?([^"')]+)["']?\s*\)|@import\s+["']([^"']+)["']/g;

interface Tag {
  name: string;
  attributes: Map<string, string>;
}

function list_files(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .map((name) => join(folder, name))
    .filter((path) => statSync(path).isFile());
}

function decode_entities(value: string): string {
  return value
    .replace(/&#(\d{1,6});/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]{1,5});/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parse_tags(html: string): Tag[] {
  return [...html.matchAll(TAG_PATTERN)].map(([, name = '', source = '']) => ({
    name: name.toLowerCase(),
    attributes: new Map(
      [...source.matchAll(ATTRIBUTE_PATTERN)].map(([, key = '', double, single, bare]) => [
        key.toLowerCase(),
        decode_entities(double ?? single ?? bare ?? ''),
      ]),
    ),
  }));
}

/** Tags that TAG_PATTERN could not read, which would escape the other checks. */
function find_unread_tags(html: string): string[] {
  const rest = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<(script|style)\b[^>]*>)[\s\S]*?<\/\2>/gi, '$1')
    .replace(TAG_PATTERN, '');
  return [...rest.matchAll(/<[a-z][^\s>]{0,30}/gi)].map(([tag]) => `읽을 수 없는 태그가 있습니다: ${tag}`);
}

/** Addresses that the browser loads by itself, without a click. */
function list_loaded_addresses({ name, attributes }: Tag): string[] {
  const addresses = ['src', 'poster', 'data', 'background', 'ping'].map((key) => attributes.get(key));
  const is_canonical = attributes.get('rel') === 'canonical';
  if (name === 'link' && !is_canonical) addresses.push(attributes.get('href'));
  if (['image', 'use', 'feimage'].includes(name)) addresses.push(attributes.get('href'), attributes.get('xlink:href'));
  const candidates = ['srcset', 'imagesrcset']
    .flatMap((key) => (attributes.get(key) ?? '').split(','))
    .map((item) => item.trim().split(/\s+/)[0]);
  return [...addresses, ...candidates].filter((address): address is string => Boolean(address));
}

function is_local_address(address: string): boolean {
  return !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(address);
}

/** Only https and mailto links may leave the site. */
function find_target_problems({ name, attributes }: Tag): string[] {
  const address = attributes.get('href')?.trim() ?? '';
  if (!['a', 'area'].includes(name) || is_local_address(address) || /^(https:\/\/|mailto:)/i.test(address)) return [];
  return [`링크는 https:// 와 mailto: 만 쓸 수 있습니다: ${address}`];
}

function find_tag_problems(tag: Tag): string[] {
  const { name, attributes } = tag;
  const problems = find_target_problems(tag);
  if (name === 'meta' && attributes.get('http-equiv')?.toLowerCase() === 'refresh') {
    problems.push('다른 주소로 자동 이동하는 <meta http-equiv="refresh"> 는 쓰지 않습니다.');
  }
  if (FORBIDDEN_TAGS.includes(name)) problems.push(`<${name}> 태그는 쓰지 않습니다.`);
  if (name === 'style') problems.push('인라인 <style> 은 CSP 에 막힙니다. 컴포넌트의 <style> 이나 CSS 파일을 씁니다.');
  if (name === 'script' && !attributes.has('src')) {
    problems.push('인라인 <script> 는 CSP 에 막힙니다. is:inline 과 define:vars 를 쓰지 않습니다.');
  }
  for (const key of attributes.keys()) {
    if (key === 'style') problems.push(`<${name}> 의 style 속성은 CSP 에 막힙니다. class 를 씁니다.`);
    if (/^on[a-z]+$/.test(key)) problems.push(`<${name}> 의 ${key} 속성은 CSP 에 막힙니다.`);
  }
  for (const address of list_loaded_addresses(tag)) {
    if (!is_local_address(address)) problems.push(`외부 주소에서 파일을 불러옵니다: ${address}`);
  }
  return problems;
}

function find_csp_problems(tags: Tag[]): string[] {
  const policies = tags.filter(
    ({ name, attributes }) => name === 'meta' && /^content-security-policy$/i.test(attributes.get('http-equiv') ?? ''),
  );
  const policy = policies[0]?.attributes.get('content') ?? '';
  if (policies.length !== 1 || !policy.includes(REQUIRED_CSP)) return ['CSP 메타 태그가 없거나 둘 이상입니다.'];
  const sources = policy.split(';').flatMap((directive) => directive.trim().split(/\s+/).slice(1));
  return [...new Set(sources)]
    .filter((source) => !ALLOWED_CSP_SOURCES.includes(source))
    .map((source) => `CSP 에 ${source} 가 들어 있습니다. 'self' 와 'none' 만 씁니다.`);
}

/** What the link check needs to know about the whole site. */
interface SiteIndex {
  dist_dir: string;
  /** Exact file names, because GitHub Pages tells upper and lower case apart. */
  files: ReadonlySet<string>;
  ids_by_file: ReadonlyMap<string, ReadonlySet<string>>;
}

function decode_path(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** File in dist that answers a site path, or null. */
function resolve_site_path({ dist_dir, files }: SiteIndex, path: string): string | null {
  const file = join(dist_dir, ...decode_path(path).split('/'));
  const candidate = path.endsWith('/') ? join(file, 'index.html') : file;
  return files.has(candidate) ? candidate : null;
}

function get_page_path(dist_dir: string, file: string): string {
  return `/${relative(dist_dir, file).split(sep).join('/')}`.replace(/index\.html$/, '');
}

function get_site_origin(tags: Tag[]): string | null {
  const canonical = tags.find(({ name, attributes }) => name === 'link' && attributes.get('rel') === 'canonical');
  const address = canonical?.attributes.get('href') ?? '';
  return URL.canParse(address) ? new URL(address).origin : null;
}

/** A full address of this site counts as an internal link. */
function strip_origin(address: string, origin: string | null): string {
  return origin && (address === origin || address.startsWith(`${origin}/`)) ? address.slice(origin.length) || '/' : address;
}

function find_link_problems(site: SiteIndex, file: string, tags: Tag[]): string[] {
  const page_path = get_page_path(site.dist_dir, file);
  const origin = get_site_origin(tags);
  const addresses = tags.flatMap((tag) => [
    ...list_loaded_addresses(tag),
    ...(tag.name === 'a' ? [strip_origin(tag.attributes.get('href') ?? '', origin)] : []),
  ]);
  return [...new Set(addresses)].filter(is_local_address).flatMap((address) => {
    const [path_and_query = '', fragment = ''] = address.split('#');
    const path = path_and_query.split('?')[0] ?? '';
    const absolute_path = posix.resolve(posix.dirname(`${page_path}x`), path) + (path.endsWith('/') && path !== '/' ? '/' : '');
    const target = path === '' ? file : resolve_site_path(site, absolute_path);
    if (!target) return [`내부 링크가 깨졌습니다: ${address}`];
    if (fragment && !site.ids_by_file.get(target)?.has(decode_path(fragment))) {
      return [`링크가 가리키는 위치 (id) 가 없습니다: ${address}`];
    }
    return [];
  });
}

function find_css_problems(css: string): string[] {
  return [...css.matchAll(CSS_ADDRESS_PATTERN)]
    .map(([, url, imported]) => url ?? imported ?? '')
    .filter((address) => !is_local_address(address))
    .map((address) => `CSS 가 외부 주소나 data: 를 불러옵니다: ${address.slice(0, 80)}`);
}

function find_script_problems(script: string): string[] {
  return FORBIDDEN_CALLS.filter(([, pattern]) => pattern.test(script)).map(
    ([name]) => `브라우저 스크립트에서 ${name} 를 쓰지 않습니다.`,
  );
}

function find_image_file_problems(file: string): string[] {
  const report = inspect_image(readFileSync(file));
  if (!report) return ['확장자와 내용이 다른 그림 파일입니다.'];
  return [
    ...(report.is_animated ? ['움직이는 그림은 쓰지 않습니다.'] : []),
    ...(report.metadata.length > 0
      ? [`그림에 메타데이터가 남아 있습니다 (${report.metadata.join(', ')}). 원본을 그대로 게시하지 말고 <Image> 로 출력합니다.`]
      : []),
  ];
}

/** Text as a visitor reads it, plus the attribute values. Mail addresses may be written with entities. */
function find_personal_data(text: string): string[] {
  const plain_text = decode_entities(text);
  return [
    ...find_emails(plain_text).map((email) => `이메일이 그대로 보입니다: ${email}. ProtectedEmail 로 출력합니다.`),
    ...find_private_numbers(plain_text).map((kind) => `${kind}가 있습니다.`),
  ];
}

/** Problems of one file that do not depend on the other files. */
function find_file_problems(path: string, file: string): string[] {
  const extension = extname(file).toLowerCase();
  if (path.startsWith('local-private')) return ['로컬 전용 파일이 빌드 결과에 있습니다.'];
  if (!ALLOWED_EXTENSIONS.includes(extension) && !ALLOWED_NAMES.includes(path)) {
    return ['게시할 수 없는 파일 종류입니다. 영상, GIF, SVG, 데이터 원본은 게시하지 않습니다.'];
  }
  if (INSPECTED_IMAGES.includes(extension)) return find_image_file_problems(file);
  if (!TEXT_EXTENSIONS.includes(extension)) return [];
  const text = readFileSync(file, 'utf8');
  return [
    ...find_personal_data(text),
    ...(extension === '.css' ? find_css_problems(text) : []),
    ...(extension === '.js' ? find_script_problems(text) : []),
  ];
}

export function find_dist_problems(dist_dir: string): DistProblem[] {
  const files = list_files(dist_dir);
  const html_by_file = new Map(
    files.filter((file) => file.endsWith('.html')).map((file) => [file, readFileSync(file, 'utf8')]),
  );
  const tags_by_file = new Map([...html_by_file].map(([file, html]) => [file, parse_tags(html)]));
  const ids_by_file = new Map(
    [...tags_by_file].map(([file, tags]) => [file, new Set(tags.flatMap(({ attributes }) => attributes.get('id') ?? []))]),
  );
  const site: SiteIndex = { dist_dir, files: new Set(files), ids_by_file };
  const problems: DistProblem[] = [];
  const add = (file: string, messages: string[]) =>
    problems.push(...[...new Set(messages)].map((message) => ({ file: relative(dist_dir, file), message })));

  for (const [file, tags] of tags_by_file) {
    add(file, find_csp_problems(tags));
    add(file, tags.flatMap(find_tag_problems));
    add(file, find_unread_tags(html_by_file.get(file) ?? ''));
    add(file, find_link_problems(site, file, tags));
  }
  for (const file of files) add(file, find_file_problems(relative(dist_dir, file).split(sep).join('/'), file));
  return problems;
}

function main(): void {
  const dist_dir = resolve(process.argv[2] ?? 'dist');
  if (!existsSync(dist_dir)) {
    console.error(`${dist_dir} 이 없습니다. npm run build 를 먼저 실행합니다.`);
    process.exitCode = 1;
    return;
  }
  const problems = find_dist_problems(dist_dir);
  for (const { file, message } of problems) console.error(escape_log_text(`${file}: ${message}`));
  const page_count = list_files(dist_dir).filter((file) => file.endsWith('.html')).length;
  console.log(`페이지 ${page_count}개 검사, 문제 ${problems.length}건`);
  if (page_count === 0) console.error('페이지가 없습니다. npm run build 를 다시 실행합니다.');
  if (problems.length > 0 || page_count === 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

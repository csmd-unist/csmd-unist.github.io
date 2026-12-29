/** Links the authors of a publication to members, following the rules in chapter 5. */
import { contains_hangul, edit_distance, normalize_name } from './names.ts';

export interface MemberNames {
  id: string;
  name_en?: string | undefined;
  name_ko?: string | undefined;
  aliases: readonly string[];
  unlinked_names?: readonly string[] | undefined;
}

export interface AuthorSource {
  authors: readonly string[];
  not_member: readonly string[];
}

export interface DuplicateAlias {
  name: string;
  member_ids: string[];
}

export type SimilarityReason = 'spelling' | 'word_order' | 'initials';

export interface NameCandidate {
  member_id: string;
  name: string;
  reason: SimilarityReason;
}

export interface NameWarning {
  author: string;
  candidates: NameCandidate[];
}

export interface AuthorLink {
  name: string;
  member_id: string | null;
}

export interface LinkResult {
  authors: AuthorLink[];
  warnings: NameWarning[];
}

/** Normalized name to member id. Build it with build_member_index. */
export type MemberIndex = ReadonlyMap<string, { member_id: string; name: string }>;

export class DuplicateAliasError extends Error {
  readonly duplicates: DuplicateAlias[];

  constructor(duplicates: DuplicateAlias[]) {
    const lines = duplicates.map(({ name, member_ids }) => `  "${name}": ${member_ids.join(', ')}`);
    super(`두 구성원이 같은 이름이나 별칭을 씁니다. content/members 에서 한쪽 aliases 를 고치거나, 동명이인이면 한쪽에 unlinked_names 를 적습니다.\n${lines.join('\n')}`);
    this.name = 'DuplicateAliasError';
    this.duplicates = duplicates;
  }
}

/** Names that link papers to the member. */
function list_names(member: MemberNames): string[] {
  const unlinked = new Set((member.unlinked_names ?? []).map(normalize_name));
  return [member.name_en, member.name_ko, ...member.aliases].filter(
    (name): name is string => name !== undefined && !unlinked.has(normalize_name(name)),
  );
}

/** Names that two or more different members claim. */
export function find_duplicate_aliases(members: readonly MemberNames[]): DuplicateAlias[] {
  const owners = new Map<string, { name: string; member_ids: Set<string> }>();
  for (const member of members) {
    for (const name of list_names(member)) {
      const key = normalize_name(name);
      const owner = owners.get(key) ?? { name, member_ids: new Set<string>() };
      owner.member_ids.add(member.id);
      owners.set(key, owner);
    }
  }
  return [...owners.values()]
    .filter(({ member_ids }) => member_ids.size > 1)
    .map(({ name, member_ids }) => ({ name, member_ids: [...member_ids].sort() }));
}

/** Throws DuplicateAliasError, which fails the build. */
export function build_member_index(members: readonly MemberNames[]): MemberIndex {
  const duplicates = find_duplicate_aliases(members);
  if (duplicates.length > 0) throw new DuplicateAliasError(duplicates);
  const index = new Map<string, { member_id: string; name: string }>();
  for (const member of members) {
    for (const name of list_names(member)) {
      const key = normalize_name(name);
      if (!index.has(key)) index.set(key, { member_id: member.id, name });
    }
  }
  return index;
}

function sort_words(name: string): string {
  return name.toLowerCase().split(/[\s-]+/).filter(Boolean).sort().join('');
}

function has_same_words(author: string, member_name: string): boolean {
  return sort_words(author) === sort_words(member_name) || is_family_first(author, member_name);
}

/** "Kim Ju Heon" against "Juheon Kim". */
function is_family_first(author: string, member_name: string): boolean {
  const words = author.trim().split(/\s+/);
  if (words.length < 2) return false;
  const reordered = [...words.slice(1), words[0]].join(' ');
  return normalize_name(reordered) === normalize_name(member_name);
}

function has_matching_initials(author: string, member_name: string): boolean {
  const author_words = author.trim().split(/[\s.-]+/).filter(Boolean);
  const member_words = member_name.trim().split(/[\s-]+/).filter(Boolean);
  const author_family = author_words.pop()?.toLowerCase();
  const member_family = member_words.pop()?.toLowerCase();
  if (!author_family || author_family !== member_family || author_words.length === 0) return false;
  if (!author_words.every((word) => word.length === 1)) return false;
  return author_words[0]?.toLowerCase() === member_words[0]?.[0]?.toLowerCase();
}

/** Longer names tolerate one more differing letter. */
function get_allowed_distance(left: string, right: string): number {
  const length = Math.max(left.length, right.length);
  if (contains_hangul(left)) return length >= 3 ? 1 : 0;
  return length >= 10 ? 2 : 1;
}

function find_similarity(author: string, member_name: string): SimilarityReason | null {
  if (contains_hangul(author) !== contains_hangul(member_name)) return null;
  if (has_same_words(author, member_name)) return 'word_order';
  if (has_matching_initials(author, member_name)) return 'initials';
  const author_key = normalize_name(author);
  const member_key = normalize_name(member_name);
  return edit_distance(author_key, member_key) <= get_allowed_distance(author_key, member_key) ? 'spelling' : null;
}

/** Members whose name resembles the author. Used for warnings, never for linking. */
export function find_similar_members(author: string, index: MemberIndex): NameCandidate[] {
  const candidates = new Map<string, NameCandidate>();
  for (const { member_id, name } of index.values()) {
    const reason = find_similarity(author, name);
    if (reason && !candidates.has(member_id)) candidates.set(member_id, { member_id, name, reason });
  }
  return [...candidates.values()];
}

export function link_authors(source: AuthorSource, index: MemberIndex): LinkResult {
  const excluded = new Set(source.not_member.map(normalize_name));
  const warnings: NameWarning[] = [];
  const authors = source.authors.map((name): AuthorLink => {
    const key = normalize_name(name);
    if (excluded.has(key)) return { name, member_id: null };
    const member = index.get(key);
    if (member) return { name, member_id: member.member_id };
    const candidates = find_similar_members(name, index);
    if (candidates.length > 0) warnings.push({ author: name, candidates });
    return { name, member_id: null };
  });
  return { authors, warnings };
}

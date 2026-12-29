/** How to write each field, shown next to an error. */
import type { CollectionName } from '../../src/schemas/index.ts';

const PUBLICATION_FIELDS: Record<string, string> = {
  type: '저널 논문은 "type: journal", 학회 발표는 "type: conference" 로 적습니다.',
  scope: '국제는 "scope: international", 국내는 "scope: domestic" 으로 적습니다.',
  number: '새 논문은 "number:" 뒤를 비워 둡니다. 번호는 자동으로 매겨집니다.',
  number_set: '새 논문은 이 줄을 지웁니다. 원본 홈페이지의 옛 목록에만 쓰는 항목입니다.',
  title: '"title:" 뒤에 한 칸 띄고 논문 제목을 적습니다. 제목에 콜론 (:) 이나 # 이 있으면 제목 전체를 큰따옴표로 감쌉니다. 예: title: "Part 1: Example"',
  authors: '논문에 적힌 순서대로 전체 이름을 대괄호 안에 적습니다. 예: authors: [Gildong Hong, Jane Doe]',
  family_names: '성이 두 낱말 이상인 저자의 성만 authors 와 같은 철자로 적습니다. 예: Seyyed Ali Latifi Rostami 이면 family_names: [Latifi Rostami]. 없으면 이 줄을 지웁니다.',
  corresponding: '교신저자를 authors 와 같은 철자로 대괄호 안에 적습니다. 예: corresponding: [Hayoung Chung]. 없으면 [] 로 둡니다.',
  equal: '공동 제1저자를 authors 와 같은 철자로 대괄호 안에 적습니다. 예: equal: [Gildong Hong, Jane Doe]. 없으면 [] 로 둡니다.',
  not_member: '구성원과 이름이 같은 외부 저자를 authors 와 같은 철자로 적습니다. 예: not_member: [Jane Doe]. 없으면 이 줄을 지웁니다.',
  venue: '"venue:" 뒤에 저널이나 학회의 전체 이름을 적습니다.',
  venue_abbr: '"venue_abbr:" 뒤에 저널 약어를 적습니다. 모르면 비워 둡니다.',
  year: '연도를 따옴표 없이 숫자 네 자리로 적습니다. 예: year: 2026',
  volume: '권 번호를 적습니다. 예: volume: 450. 없으면 비워 둡니다.',
  pages: '쪽 범위나 논문 번호를 적습니다. 예: pages: 118000 또는 pages: 12-34. 0 으로 시작하면 큰따옴표로 감쌉니다.',
  doi: '10. 으로 시작하는 값만 적습니다. 예: doi: 10.1016/j.cma.2026.118000. DOI 가 없으면 비워 둡니다.',
  links: '이름과 주소를 두 줄로 적습니다. 예: "links:" 아래 줄에 "  - label: Paper", 그 아래 줄에 "    url: https://example.org". 없으면 이 줄을 지웁니다.',
  summary: '직접 쓴 두세 문장을 적습니다. 콜론 (:) 이나 # 이 있으면 전체를 큰따옴표로 감쌉니다. 없으면 비워 둡니다.',
  abstract: 'Crossref, OpenAlex, 출판사 페이지에 공개된 초록만 그대로 옮깁니다. 콜론 (:) 이나 # 이 있으면 전체를 큰따옴표로 감쌉니다. 없으면 비워 둡니다.',
  abstract_source: '확인용 메모이며 홈페이지에 나오지 않습니다. 비워 두어도 됩니다.',
  figure_alt: '그림에 무엇이 보이는지 한 문장으로 적습니다. 예: figure_alt: Optimized beam under a point load',
  figure_source: '직접 만든 그림은 self, CC BY 논문의 그림은 "CC BY", 허가받은 그림은 permission 으로 적습니다.',
  figure_credit: '그림의 출처를 적습니다. 예: figure_credit: J. Doe et al. (2026), CC BY 4.0',
  topics: '연구 주제 id 를 대괄호 안에 적습니다. 예: topics: [design-optimization]. 모르면 [] 로 둡니다.',
  location: '학회일 때만 도시와 나라를 적습니다. 예: location: Vancouver, Canada',
  date: '학회일 때만 적습니다. 하루면 date: 2026-07-19, 여러 날이면 date: 2026-07-19/2026-07-24',
  presentation: '학회일 때만 oral, poster, invited 중 하나를 적습니다. 모르면 비워 둡니다.',
  award: '받은 상의 이름을 적습니다. 없으면 비워 둡니다.',
};

const SHARED_FIELDS: Record<string, string> = {
  id: '파일 이름에서 .yaml 을 뺀 값을 적습니다. 영문 소문자, 숫자, 하이픈만 씁니다. 예: id: gildong-hong',
  name_en: '이름, 성 순서의 영문 이름을 적습니다. 예: name_en: Gildong Hong',
  name_ko: '국문 이름을 적습니다. 예: name_ko: 홍길동',
  aliases: '논문에 쓰인 다른 철자를 대괄호 안에 적습니다. 예: aliases: [Kildong Hong]. 없으면 [] 로 둡니다.',
  role: 'professor, postdoc, student, intern, alumni 중 하나를 적습니다.',
  program: 'postdoc, phd, combined, ms, undergraduate 중 하나를 적습니다. 모르면 비워 둡니다.',
  status: '진행 중이면 "status: ongoing", 끝났으면 "status: finished" 로 적습니다.',
  title: PUBLICATION_FIELDS.title ?? '',
  start: '2026, 2026-07, 2026-07-19 중 한 형식으로 적습니다. 예: start: 2026-03',
  end: '2026, 2026-07, 2026-07-19 중 한 형식으로 적습니다. 끝나지 않았으면 비워 둡니다.',
  date: '2026, 2026-07, 2026-07-19 중 한 형식으로 적습니다. 예: date: 2026-07-19',
  email: '이메일 주소 하나를 @ 대신 [at] 으로 적습니다. 예: email: gildong [at] example.org. 공개에 동의하지 않았으면 비워 둡니다.',
  categories: 'conference, award, seminar, people, lab-life 중에서 하나 이상을 대괄호 안에 적습니다. 예: categories: [conference, award]',
  members: '관련된 구성원의 id 를 대괄호 안에 적습니다. 예: members: [semin-lee]. 없으면 [] 로 둡니다.',
  photo: '같은 폴더에 있는 그림 파일의 이름을 적습니다. 없으면 비워 둡니다.',
  links: PUBLICATION_FIELDS.links ?? '',
  images: '같은 폴더의 그림 파일 이름과 설명을 적습니다. 예: "images:" 아래 줄에 "  - file: example.webp", 그 아래 줄에 "    alt: 설명"',
  image: '같은 폴더의 그림 파일 이름과 설명을 적습니다. 예: "image:" 아래 줄에 "  file: example.webp", 그 아래 줄에 "  alt: 설명"',
  body: '빈 줄로 문단을 나누고, 링크는 [글자](https://...) 로 적습니다. HTML 태그는 쓰지 않습니다.',
  order: '정수를 적습니다. 작은 수가 먼저 나옵니다. 예: order: 1',
  kind: 'home, research, opening, contact 중 하나를 적습니다. 파일 이름과 같아야 합니다.',
};

export const PUBLICATION_FIELD_NAMES = Object.keys(PUBLICATION_FIELDS);

/** Advice for a field path such as "authors.1". */
export function describe_field(collection: CollectionName, field: string): string {
  const name = field.split('.')[0] ?? '';
  const guide = collection === 'publications' ? PUBLICATION_FIELDS : SHARED_FIELDS;
  return guide[name] ?? `docs/ARCHITECTURE.md 4장에서 ${collection} 의 적는 방법을 확인하고 고칩니다.`;
}

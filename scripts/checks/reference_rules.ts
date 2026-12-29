/** Pictures and data files must point to each other. */
import { edit_distance } from '../../src/lib/names.ts';
import type { ContentFileList } from './file_rules.ts';
import { make_error, type Problem } from './problem.ts';
import { select_files, type SourceFile } from './source_files.ts';

const MAX_NAME_DISTANCE = 3;

interface ImageReference {
  field: string;
  name: string;
}

/** Every "file" and "photo" value that names a picture. */
function list_image_references(value: unknown, path: string[] = []): ImageReference[] {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => {
    const own_path = [...path, key];
    const is_reference = typeof item === 'string' && (key === 'photo' || (key === 'file' && path.some((part) => /^images?$/.test(part))));
    return is_reference ? [{ field: own_path.join('.'), name: item }] : list_image_references(item, own_path);
  });
}

function find_closest_name(name: string, candidates: readonly string[]): string | undefined {
  return candidates
    .map((candidate) => ({ candidate, distance: edit_distance(name, candidate) }))
    .filter(({ distance }) => distance <= MAX_NAME_DISTANCE)
    .sort((left, right) => left.distance - right.distance)[0]?.candidate;
}

function find_unpaired_figures(files: readonly SourceFile[], images: ContentFileList['images']): Problem[] {
  const ids = select_files(files, 'publications').map(({ id }) => id);
  return images
    .filter(({ collection, name }) => collection === 'publications' && !ids.includes(name.replace(/\.[a-z]+$/, '')))
    .map(({ file, name }) => {
      const stem = name.replace(/\.[a-z]+$/, '');
      const closest = find_closest_name(stem, ids);
      const hint = closest ? ` 이름이 비슷한 파일: ${closest}.yaml` : '';
      return make_error({
        file,
        message: `그림과 짝이 되는 ${stem}.yaml 이 없습니다.${hint}`,
        fix: '그림의 이름을 논문 파일과 똑같이 맞춥니다 (확장자만 다르게). 논문 파일을 아직 올리지 않았으면 함께 올립니다.',
      });
    });
}

function find_unused_images(files: readonly SourceFile[], images: ContentFileList['images']): Problem[] {
  const used = new Set(
    files.flatMap(({ collection, raw }) => list_image_references(raw).map(({ name }) => `content/${collection}/${name}`)),
  );
  return images
    .filter(({ collection, file }) => collection !== 'publications' && !used.has(file))
    .map(({ file, name }) =>
      make_error({
        file,
        message: '이 그림을 쓰는 yaml 파일이 없습니다.',
        fix: `같은 폴더의 yaml 파일 images 에 "file: ${name}" 을 적습니다. 쓰지 않는 그림이면 지웁니다.`,
      }),
    );
}

function find_missing_images(files: readonly SourceFile[], images: ContentFileList['images']): Problem[] {
  const existing = new Set(images.map(({ file }) => file));
  return files.flatMap(({ collection, file, raw, find_line }) =>
    list_image_references(raw)
      .filter(({ name }) => !existing.has(`content/${collection}/${name}`))
      .map(({ field, name }) =>
        make_error({
          file,
          line: find_line(field),
          field,
          message: `그림 파일이 없습니다: content/${collection}/${name}`,
          fix: '그림을 같은 폴더에 올리거나 파일 이름을 고칩니다. 대문자와 소문자도 같아야 합니다.',
        }),
      ),
  );
}

function find_page_problems(files: readonly SourceFile[]): Problem[] {
  return select_files(files, 'pages')
    .filter(({ id, data }) => data && !id.includes('example') && id !== data.kind)
    .map(({ file, data, find_line }) =>
      make_error({
        file,
        line: find_line('kind'),
        field: 'kind',
        message: `파일 이름과 kind 가 다릅니다: ${data?.kind}`,
        fix: `파일 이름을 ${data?.kind}.yaml 로 바꾸거나 kind 를 고칩니다.`,
      }),
    );
}

export function find_reference_problems(files: readonly SourceFile[], images: ContentFileList['images']): Problem[] {
  return [
    ...find_unpaired_figures(files, images),
    ...find_unused_images(files, images),
    ...find_missing_images(files, images),
    ...find_page_problems(files),
  ];
}

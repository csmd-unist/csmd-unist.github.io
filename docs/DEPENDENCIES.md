# 의존성

버전은 `package.json` 에 고정함. 추가할 때 아래 표에 이유를 한 줄로 적음.

| 패키지 | 버전 | 쓰는 곳 | 이유 |
|---|---|---|---|
| astro | 7.5.3 | 빌드 | 정적 사이트 생성 |
| sharp | 0.35.6 | 빌드, `clean-images`, 시험 | 그림 축소와 메타데이터 제거. Astro 의 선택 의존성이라 버전 고정을 위해 직접 적음 |
| yaml | 2.9.1 | 검사 스크립트, 시험 | Astro 밖의 node 에서 데이터 파일을 읽음. Astro 가 쓰는 것과 같은 패키지 |
| zod | 4.6.7 | 빌드, 검사 스크립트, `add-paper` | 데이터와 Crossref 응답의 형식 검사. Astro 가 쓰는 것과 같은 패키지 |
| typescript | 6.0.3 | 개발 | 타입 검사. `@astrojs/check` 0.9.12 가 5 또는 6 만 지원하여 7 을 쓰지 않음 |
| @astrojs/check | 0.9.12 | 개발 | `.astro` 파일의 타입 검사 |
| @types/node | 24.19.5 | 개발 | node 내장 모듈의 타입 |

## 저장소에 포함한 글꼴

| 글꼴 | 출처 | 위치 | 라이선스 |
|---|---|---|---|
| Pretendard 1.3.9 (가변, 92개로 나눈 파일) | npm `pretendard` | `src/assets/fonts/pretendard/` | SIL OFL 1.1, 같은 폴더의 `LICENSE.txt` |
| Inter (가변, latin / latin-ext / greek) | npm `@fontsource-variable/inter` 5.3.2 | `src/assets/fonts/inter/` | SIL OFL 1.1, 같은 폴더의 `LICENSE.txt` |

- 두 패키지는 파일만 복사했고 의존성에는 넣지 않음

## 알려진 취약점 알림

- `npm audit` 결과 5건 (high 2, moderate 3), 2026-12-24 확인
- 경로: `astro` > `svgo` > `css-select` > `css-what`, `domutils`
- 내용: 깊이 중첩된 문서를 처리할 때 CPU 시간이 늘어남
- 영향: `svgo` 는 SVG 최적화에만 쓰이고 이 사이트는 SVG 를 받지 않음. 게시되는 파일에도 들어가지 않음
- 조치: `npm audit fix --force` 는 astro 를 5.15.9 로 내리므로 쓰지 않음. Astro 새 버전에서 해결되면 올림

## 설치 설정

- `.npmrc` 의 `ignore-scripts=true`: 설치할 때 패키지의 스크립트를 실행하지 않음. `pre` 와 `post` 로 시작하는 npm 스크립트도 실행되지 않으므로 쓰지 않음
- Astro telemetry: `config/public.env` 의 `ASTRO_TELEMETRY_DISABLED=1` 로 끔. `npx astro` 를 직접 부르면 적용되지 않으므로 npm 스크립트를 씀

# 관리자 안내

- 구성원이 따르는 규칙과 올리는 절차 (설치, 실적, 소식, 사진, 과제, PR): [MANUAL_KO.md](MANUAL_KO.md)
- 데이터 항목 전체: [ARCHITECTURE.md](ARCHITECTURE.md) 4장
- **이름** (실제로 만든 이름이 다르면 모두 바꿈)

| 항목 | 값 | 바꿀 곳 |
|---|---|---|
| Organization | `csmd-unist` | `.github/CODEOWNERS`, `astro.config.ts` 의 `site`, 매뉴얼과 이 안내서 |
| 저장소 | `csmd-unist.github.io` | 매뉴얼과 이 안내서 |
| 관리자 겸 승인자 | 지도교수의 GitHub 계정 1개 | `.github/CODEOWNERS` |
| 학생 팀 | `students` | 없음 (저장소 권한을 주지 않음) |

## 최초 설정 (한 번, 순서대로)

요금제: GitHub Free 의 Organization 은 public 저장소에서 [보호 브랜치](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners), [Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) 를 쓸 수 있고 [secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning) 은 public 저장소에서 무료임 (2026-12-24 문서 확인).

- 시작 전: **자기 GitHub 계정에 2단계 인증을 먼저 켬.** 그 뒤에 Organization 의 2단계 인증 요구를 설정

1. **Organization 생성과 2단계 인증**
   - 개인 Settings > Organizations > **New organization** (Free 요금제)
   - Organization Settings > Authentication security > **Require two-factor authentication for everyone in your organization** > Save. SMS 를 제외하는 선택 (secure methods) 도 함께 켬
   - **초대하기 전에** Organization Settings > Member privileges 에서 [Repository creation](https://docs.github.com/en/organizations/managing-organization-settings/restricting-repository-creation-in-your-organization) 의 선택을 모두 끄고 Base permissions 를 **Read** 로 둠. 구성원이 새 저장소를 만들어 연구실 주소 아래에 게시하는 것을 막음
   - People > **Invite member** 로 초대. Teams > **New team** 으로 `students` 생성 (공개 상태는 Visible)
2. **게시 전 확인** (내 컴퓨터, `main` 에서)
   - `npm ci`, `npm run check`, `npm run build`, `npm run check:dist` 통과
   - `find content -name "*example*"` 결과가 없어야 함
   - `git ls-files _private _backup` 결과가 없어야 함
3. **저장소 생성과 올리기** (작업 폴더의 옛 기록이 공개되지 않도록 새 폴더에서 커밋 1개로 시작)
   - New repository: 이름 `csmd-unist.github.io`, **Public**, README 등 파일은 추가하지 않음
   - 작업 폴더의 `main` 에서 새 폴더를 만듦. `noreply 주소` 는 GitHub 의 Settings > Emails 에 있음

```sh
mkdir ../csmd-unist.github.io
git archive main | tar -x -C ../csmd-unist.github.io
cd ../csmd-unist.github.io
git init -b main
git config user.name "공개할 이름"
git config user.email "noreply 주소"
git add -A
git commit -m "Publish the CSMD Lab homepage"
```

   - 확인: `git rev-list --count main` 이 1, `git log --format='%an %ae %ce'` 에 공개해도 되는 이름과 주소만 나옴
   - 올리기 (로그인은 `gh auth login`)

```sh
git remote add origin https://github.com/csmd-unist/csmd-unist.github.io.git
git push -u origin main
git ls-remote --heads origin
```

   - 마지막 명령의 결과에 `refs/heads/main` 한 줄만 있어야 함. `--all`, `--mirror` 는 쓰지 않음
   - **이후 작업은 모두 새 폴더에서 함. 옛 작업 폴더에는 remote 를 등록하지 않음**
4. **저장소 권한**: Organization 을 만든 계정 (Owner) 은 이미 Admin 권한이 있어 할 일이 없음. 저장소 Settings > Collaborators and teams 에 **`students` 를 추가하지 않음.** Write 권한이 있으면 승인 없이 사이트를 게시할 수 있음 (아래 "Write 권한의 범위")
5. **CODEOWNERS 의 자리표시 바꾸기**
   - `.github/CODEOWNERS` 의 `@CHANGE-ME-approver` 를 모두 승인자의 실제 계정 (`@계정`) 으로 바꿈
   - **바꾸기 전에는 보호가 동작하지 않음.** 없는 계정에는 승인자가 지정되지 않음
   - 나중에 승인자를 늘릴 때: `@계정1 @계정2` 로 적고 그 계정에 Write 권한을 줌. 팀으로 적으면 팀이 공개 상태 (Visible) 이고 팀 자체에 Write 권한이 있어야 함
   - 바꾼 뒤 GitHub 에서 `.github/CODEOWNERS` 를 열어 **오류 표시가 0개** 인지 확인
   - `grep -v '^#' .github/CODEOWNERS | grep CHANGE-ME` 결과가 없어야 함
   - `CHANGE-ME` 가 남아 있으면 게시가 실패하며 `npm run check:release` 로 미리 확인할 수 있음. 파일이 없거나 비었을 때, `*` 규칙이 없을 때, 승인자가 없거나 잘못 적힌 규칙이 있을 때도 실패
   - 브랜치 보호를 켜기 전에 `main` 에 반영
6. **브랜치 보호**: Settings > Branches > **Add classic branch protection rule**, Branch name pattern `main`
   - **Require a pull request before merging**, **Require approvals** (1)
   - **Dismiss stale pull request approvals when new commits are pushed**
   - **Require review from Code Owners**
   - **Require approval of the most recent reviewable push**
   - **Require status checks to pass before merging** 에서 `check` 선택. 목록에 없으면 시험 PR 을 하나 올려 검사가 한 번 돈 뒤 선택
   - **Do not allow bypassing the above settings** 는 **끔.** 승인자가 1명이면 자기 PR 을 승인할 사람이 없어, 켜면 관리자의 PR 을 병합할 수 없음. [끄면 Admin 권한자에게는 위 제한이 적용되지 않음](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
   - **Allow force pushes**, **Allow deletions** 는 끔
7. **병합 방식은 squash 만**: Settings > General > Pull Requests 에서 **Allow squash merging** 만 켜고 **Allow merge commits**, **Allow rebase merging** 은 끔
8. **secret scanning**: Settings > Advanced Security 에서 Secret Protection 과 **Push protection** 이 켜져 있는지 확인. 같은 화면의 Dependabot security updates 도 켬
9. **Actions 권한**: Settings > Actions > General
   - Actions permissions: **Allow OWNER, and select non-OWNER, actions and reusable workflows** (OWNER 자리는 Organization 이름) 를 고르고 **Allow actions created by GitHub** 와 **Require actions to be pinned to a full-length commit SHA** 를 켬
   - Fork pull request workflows approval: **Require approval for all external contributors**. Organization 구성원의 PR 은 `check` 가 바로 돌고, 외부인의 PR 은 Write 권한자가 실행을 승인해야 함
   - Workflow permissions: 기본 토큰 (`GITHUB_TOKEN`, 자동 작업이 쓰는 권한 증표) 을 읽기 전용 (contents 와 packages 읽기) 으로. **Allow GitHub Actions to create and approve pull requests** 는 끔
10. **Pages**: Settings > Pages > Build and deployment 의 Source 를 **GitHub Actions** 로
11. **게시 환경을 `main` 으로 제한**: Settings > [Environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) > `github-pages` (목록에 없으면 **New environment** 로 같은 이름 생성)
    - Deployment branches 에서 **Selected branches and tags** > **Add deployment branch or tag rule**, Ref type **Branch**, 이름 `main` > **Add rule**
    - 규칙 목록에 `main` 만 있어야 함. 다른 브랜치가 이 환경 이름으로 게시하는 것을 막음. **다른 이름의 환경까지 막지는 못함**
12. **학생 초대** (6번, 9번, 11번을 끝낸 뒤): 학생을 `students` 팀의 구성원으로만 초대. 학생은 자기 계정의 사본 (fork) 에서 PR 을 올림
13. **설정 시험**
    - 학생 계정으로 저장소에 직접 올리기 (`git push`) 와 Organization 에 새 저장소 만들기가 거부되는지 확인
    - 학생의 fork 에서 올린 PR 에서 `check` 가 도는지 확인
    - `content/publications` 밖을 고친 PR 이 관리자 승인을 요구하는지 확인
    - 승인한 PR 에 커밋을 더 올리면 승인이 취소되는지 확인
14. **PAGES_ENABLED 변수** (1번부터 13번까지 끝낸 뒤 마지막에)
    - Settings > Secrets and variables > Actions > **Variables** 탭 > **New repository variable**, 이름 `PAGES_ENABLED`, 값 `true`
    - 그 뒤 **Actions** > **Deploy** > **Run workflow**. 이후에는 `main` 에 병합될 때마다 자동 게시
    - 게시를 멈추려면 값을 `false` 로 바꿈 (이미 게시된 화면은 남음)

### Write 권한의 범위

- **Write 권한자는 승인 없이 사이트를 게시할 수 있다고 보고 관리함.** 자기 브랜치에 workflow (자동 작업 설정 파일) 를 올려 다른 이름의 환경으로 게시하면 브랜치 보호와 11번 제한이 적용되지 않음. [없는 환경은 보호 규칙 없이 새로 생김](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) (문서로 확인, 실제 시험은 하지 않음)
- 그래서 저장소 권한은 관리자 1명에게만 두고, 저장소에 비밀 값 (Secrets) 을 넣지 않음
- `PAGES_ENABLED` 변수도 Write 권한자가 바꿀 수 있음. `false` 만으로는 게시가 멈춘 상태를 보장하지 못함
  - 확실히 멈추기: **Actions** > **Deploy** > 메뉴 (...) > [**Disable workflow**](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows), 의심되는 계정의 권한 해제
  - 이미 게시된 사이트 내리기 (Admin 또는 Maintain 권한): Settings > Pages 의 **Your site is live at** 옆 메뉴 > [**Unpublish site**](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site). 그 뒤 Deploy 가 성공하면 다시 게시됨

## 주소 바꾸기

기본 주소는 `https://csmd-unist.github.io`. 소유자인 개인 계정의 이름은 주소에 나오지 않음

| 바꾸려는 것 | 방법 | 옛 주소 |
|---|---|---|
| 학교 주소로 보이게 (`csmd.unist.ac.kr`) | 1. Settings > Pages > **Custom domain** 에 주소 입력, Save. 2. 학교에 DNS 의 `CNAME` 값을 `csmd-unist.github.io` 로 바꿔 달라고 요청. 3. `astro.config.ts` 의 `site` 변경 | GitHub 이름을 바꿔도 방문자 주소는 그대로. 이때 `CNAME` 값은 새 이름으로 고침 |
| `github.io` 앞의 이름 | 1. Organization Settings 에서 [이름 변경](https://docs.github.com/en/organizations/managing-organization-settings/renaming-an-organization). 2. 저장소 이름을 `<새 이름>.github.io` 로 변경. 3. `astro.config.ts` 의 `site` 와 안내서의 이름 변경 | 게시된 주소는 자동으로 연결된다는 안내가 없으므로 끊긴다고 봄. 옛 이름은 다른 사람이 가져갈 수 있음 |

- 1번 (GitHub 설정) 을 2번 (DNS) 보다 먼저 함. [순서를 바꾸면 다른 사람이 그 주소로 게시할 수 있음](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
- 이 저장소는 Actions 로 게시하므로 `CNAME` 파일은 필요 없음 (같은 문서)

## PR 승인

1. **Pull requests** 에서 PR 을 열고 `check` 통과 확인
   - **`content/` 밖의 파일을 바꾼 PR 은 통과 표시를 믿지 않음.** 검사 자체가 바뀐 상태로 돌기 때문. `.npmrc` 한 줄로 모든 검사가 통과로 바뀔 수도 있음. 관리자가 **Files changed** 를 모두 읽고 승인
   - 그런 PR 은 다 읽기 전에 **내 컴퓨터에서 `npm ci`, `npm run` 을 실행하지 않음.** PR 안의 코드가 내 컴퓨터에서 실행됨
   - `package-lock.json` 이 바뀌었으면 `package.json` 의 변경과 맞는지 확인. 학생 PR 에서는 바뀔 일이 없음
2. 검사의 Summary 화면에서 경고와 **저자 연결 결과** 확인
3. **Files changed** 에서 확인
   - 바뀐 파일이 `content/` 안에만 있는지. 학생 PR 은 보통 `publications`, `news`, `projects`, 자기 프로필 사진
   - 게재, 발표, 행사가 끝난 일인지
   - 비공개 과제의 원래 제목이 파일, 브랜치 이름, PR 글에 없는지
   - 초록이 공개된 것인지
   - 그림이 직접 만든 것, CC BY, 허가받은 것인지
   - 전화번호, 이메일이 없는지. 사진 속 사람, 화면, 명찰, 문서에 공개하면 안 되는 것이 없는지
4. **Review changes** > **Approve** > **Submit review**
5. 병합은 **Squash and merge** (중간 커밋을 하나로 합침). PR 중에 고친 문제 파일이 `main` 기록에 남지 않음. 학생은 병합 뒤 자기 fork 의 브랜치를 지움

- 자기 PR 은 자기가 승인할 수 없음. 관리자의 PR 은 `check` 통과를 확인한 뒤 관리자 권한으로 보호 규칙을 넘겨 병합함. 게시 작업이 `check` 를 다시 돌리므로 검사에 걸린 내용은 게시되지 않음
- 관리자도 `main` 에 직접 올리지 않고 PR 을 거침. 설정상 막히지 않으므로 스스로 지켜야 함
- Dependabot (의존성 갱신을 제안하는 GitHub 기능) 의 PR 도 `check` 통과 뒤 같은 방법으로 승인

## 구성원 관리

- 아래 작업은 모두 브랜치와 PR 로 올림. 올리기 전 `npm run check`
- 파일: `content/members/<id>.yaml`. 파일 이름과 `id` 가 같아야 함

### 구성원 추가

```yaml
id: gildong-hong
name_en: Gildong Hong
name_ko: 홍길동
aliases: []
role: student
program: ms
start: 2027-03
topics:
  - Topology optimization
education:
  - degree: BSc
    year: 2027
    title: School of Mechanical Engineering
    institution: UNIST
```

| 항목 | 값 |
|---|---|
| `role` | `professor`, `postdoc`, `student`, `intern`, `alumni` |
| `program` | `postdoc`, `phd`, `combined`, `ms`, `undergraduate` |
| `aliases` | 논문에 쓰인 다른 철자 |
| `topics` | 연구 주제를 적은 글. 카드에는 첫 줄이 나옴 |
| `education` | 최근 학위부터. 화면에는 `BSc (2027) - School of Mechanical Engineering, UNIST` 로 나옴 |

- 파일을 넣으면 기존 논문과 자동 연결되고, 논문을 추가하면 그 사람의 페이지에도 자동으로 나옴
- 소식은 소식 파일의 `members` 에 id 를 적은 사람의 페이지에 나옴
- 학부 인턴 (`program: undergraduate`) 은 국문 이름으로 나오므로 `name_ko` 를 채움
- 전화번호, 생년월일은 적지 않음

### 졸업 처리

- `role` 을 `alumni` 로 바꿈. 논문 연결은 유지됨
- `email:` 값이 있으면 함께 비움 (졸업생 이메일이 있으면 검사 실패)
- `education` 맨 위에 새 학위를 더함
- 있으면 채움: `end` (졸업 연도 표시), `current` (현 소속), `thesis` (학위논문 제목)
- 인턴을 거쳐 대학원생이 된 사람은 파일을 새로 만들지 않고 `internship` 목록에 인턴 기간을 적음

### 이름 경고 처리

| 상황 | 할 일 |
|---|---|
| 같은 사람의 다른 철자 | 구성원 파일의 `aliases` 에 추가 |
| 외부의 다른 사람 | 실적 파일에 `not_member: [이름]` |
| 두 구성원의 이름이나 별칭이 같음 (검사 실패) | 잘못 적은 별칭 삭제. 실제 동명이인이면 한쪽에 `unlinked_names: [이름]`, 그 사람의 논문은 구분되는 별칭으로 연결 |

- 바꾸지 않은 파일의 경고까지 보기: `npm run check -- --all`

## 모집 글 추가

- 소식과 과제 파일을 쓰는 법은 [MANUAL_KO.md](MANUAL_KO.md) 4장과 6장

**모집 글**: `content/pages/opening.yaml` 의 `positions:` 아래에 추가

```yaml
  - title: New position
    title_ko: 모집 제목
    date: 2027-03-01
    is_open: true
    body: |
      Details.
```

- 마감하면 `is_open: false`
- 연락처 이메일은 `content/pages/contact.yaml` 의 `email` 에만 `이름 [at] example.org` 꼴로 적음
- 글 항목에는 HTML 태그를 쓰지 않음. 링크는 `[글자](https://...)`

## 사진 올리기

- 순서: 사진을 데이터 파일과 **같은 폴더**에 넣고, 데이터 파일에 사진 이름을 적은 뒤, PR 로 올림
- 사람 얼굴이 나온 사진은 먼저 아래 "사진과 이메일 공개" 의 동의를 확인

| 나올 곳 | 폴더 | 이름을 적을 파일 | 항목 |
|---|---|---|---|
| 소식 | `content/news/` | `<소식 id>.yaml` | `images` |
| 연구 분야 (Topics) | `content/research/` | `<분야 id>.yaml` | `images` |
| 연구 소개 (Overview) | `content/pages/` | `research.yaml` | `images` |
| 홈 첫 화면 | `content/pages/` | `home.yaml` | `image` (1장) |
| 장비 | `content/equipments/` | `<장비 id>.yaml` | `images` |
| 구성원 | `content/members/` | `<구성원 id>.yaml` | `photo: <파일 이름>` |

`images` (여러 장이면 `- file:` 묶음을 반복):

```yaml
images:
  - file: 2027-03-welcome.jpg
    alt: Poster at a conference
    source: self
```

홈의 `image`:

```yaml
image:
  file: home-research.jpg
  alt: Topology optimization result
  source: self
```

- `alt`: 사진을 볼 수 없는 사람에게 읽어 주는 설명. 필수
- `source`: `self` (직접 만듦), `CC BY`, `permission` (허가받음). 출처 표시는 `credit: 글`
- 파일 이름: 영문 소문자, 숫자, 하이픈. 형식은 jpg, png, webp. 휴대전화의 HEIC 는 JPG 로 내보내고, 움직이는 GIF 는 쓸 수 없음
- 파일에 이미 `images: []` 처럼 빈 항목이 있으면 그 줄을 바꿈. 같은 항목을 두 번 적으면 검사 실패
- 홈의 연구 분야 그림은 홈에 나오는 분야 모두에 사진이 있을 때만 나옴. 각 분야의 첫 사진을 씀
- 강의와 과제에는 사진 항목이 없음

내 컴퓨터에서: `npm run clean-images` (촬영 위치 제거, 용량 줄이기), `npm run check`, `npm run dev` 로 화면 확인 뒤 PR

GitHub 웹 화면에서:

1. 해당 폴더에서 **Add file** > **Upload files** 로 사진을 올리고 새 브랜치에 커밋. **휴대전화 사진은 위치 정보가 들어 있을 수 있으므로 먼저 내 컴퓨터에서 정리**
2. 같은 브랜치에서 데이터 파일을 열고 연필 단추 (Edit file) 로 위 항목을 적어 커밋
3. PR 에서 `check` 통과 확인 뒤 승인과 병합

## 사진과 이메일 공개

- **본인 동의를 받기 전에는 커밋하지 않음.** 커밋 기록에 남으면 지우기 어려움

동의 전 (내 컴퓨터에만 보관, git 에서 제외되는 `_private/` 폴더):

| 파일 | 내용 |
|---|---|
| `_private/members/<id>.jpg` (png, webp 가능) | 구성원 사진 |
| `_private/members/<id>.yaml` | `email: 주소` 한 줄 |
| `_private/news/<소식 id>.jpg`, `<소식 id>-2.jpg` | 사람이 나온 소식 사진 |
| `_private/pages/contact.yaml` | 연락처 이메일 |

- 로컬에서 보기: `npm run dev:private`. 다른 작업 폴더에서는 `CSMD_PRIVATE_DIR=<원래 폴더의 절대 경로>/_private npm run dev:private`
- `npm run build` 결과에는 들어가지 않음. `npm run build:private` 의 `dist-private/` 는 게시하지 않음

동의 후:

1. 사진을 `content/members/<id>.jpg` 로 복사
2. 구성원 파일에 `photo: <id>.jpg`, `email: 이름 [at] example.org` 추가. `@` 로 적으면 검사 실패. 소식 사진은 `content/news/` 에 복사하고 `images` 에 `file`, `alt`, `source` 를 적음
3. `npm run clean-images` 로 촬영 위치 등 제거, 사진을 눈으로 확인
4. `npm run check` 통과 뒤 PR

- 화면의 이메일은 `Show email` 단추를 눌러야 나옴. 단순 수집 프로그램만 막으며, 완전한 차단은 아님
- 동의를 철회하면 파일과 값을 지워 다시 게시. 과거 커밋에는 남으므로 동의를 받을 때 이 점을 알림

## 위치 정보가 든 그림이 올라온 경우

- 검사는 게시를 막지만 **이미 올린 파일은 PR 기록에 남음.** 새 커밋으로 지우거나 PR 을 닫아도 [커밋 주소와 PR 에서 접근 가능](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)

| 순서 | 할 일 |
|---|---|
| 1 | 병합하지 않음. 올린 학생과 사진 속 당사자에게 알림 |
| 2 | 정리한 그림으로 다시 올림. 병합은 **Squash and merge** 로 해 `main` 에 원본이 들어가지 않게 함 |
| 3 | 기록에서도 지워야 하면 GitHub Support 에 PR 번호와 커밋을 알려 캐시와 PR 참조 삭제 요청. 지원 문의에 위치 값 자체는 적지 않음 |
| 4 | 이미 `main` 에 병합됐으면 위 문서의 `git filter-repo` 절차로 기록을 다시 쓴 뒤 3번. 브랜치 보호를 잠시 풀어야 하며 모든 사람이 저장소를 새로 받아야 함 |

- 다른 사람이 만든 fork 나 복제본의 사본은 지울 수 없음. GitHub Support 가 요청을 받아 주지 않을 수도 있음

## 게시 되돌리기

1. **Pull requests** 에서 문제가 된 병합된 PR 을 열고 **Revert** (Write 권한 필요)
2. 생긴 PR 의 `check` 통과 확인
3. 병합 (자기 PR 이므로 위 "PR 승인" 의 관리자 PR 과 같은 방법). 병합되면 자동으로 다시 게시

- 급히 게시만 다시 해야 하면 **Actions** > **Deploy** > **Run workflow** (현재 `main` 을 게시). 옛 실행의 **Re-run** 은 최신 `main` 이 아니면 실패함 (내린 사진이 다시 나오는 것을 막음)
- 되돌리기는 화면에서 내용을 없앨 뿐 기록은 남음. 개인정보는 위의 절차를 따름
- **Revert** 가 충돌하면 브랜치에서 `git revert <커밋>` 뒤 PR

## 합류, 졸업, 관리자 교체

| 때 | 할 일 |
|---|---|
| 합류 | `students` 팀으로 초대, 구성원 파일 추가, 매뉴얼 1장 안내 |
| 졸업, 퇴직 | Organization 에서 제거, 구성원 파일을 `alumni` 로 바꾸고 이메일 삭제, 사진을 남길지 본인에게 확인 |
| 관리자 교체 | 새 관리자를 먼저 추가하고 설정을 함께 확인한 뒤 이전 관리자 제거. `.github/CODEOWNERS` 의 계정도 바꿈 |

- 관리자가 1명이므로 그 계정에 들어가지 못하면 홈페이지를 고칠 수 없음. 2단계 인증은 SMS 대신 인증 앱이나 패스키를 쓰고 복구 코드를 따로 보관함

## 정기 점검

| 주기 | 할 일 |
|---|---|
| 매달 | Dependabot PR 처리, **Actions** 에 낯선 실행이 없는지 확인 |
| 학기마다 (3월, 9월) | 구성원 목록 확인, 졸업자 제거, 빠진 논문과 학회 확인, 마감된 모집 글 닫기, 저장소와 사이트 용량 확인 |
| 해마다 (1월) | 2단계 인증 방식과 복구 코드 확인, 저장소 백업 (`git clone --mirror`) 을 연구실 저장 장치에 보관, 매뉴얼 고치기 |

- 용량 기준: 게시 파일 9.2 MB (2026-12-27). GitHub Pages 의 [한도](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) 는 게시 파일 1 GB, 전송량 월 100 GB. 게시 파일이 500 MB 를 넘으면 사진을 줄이거나 다른 방법을 검토. 재는 법: `npm run build` 뒤 `du -sh dist`
- 영상과 PDF 는 저장소에 넣지 않음

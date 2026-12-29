# 연구실 홈페이지 매뉴얼

- 읽을 사람: 연구실 구성원 전원. 처음이면 1장부터 순서대로, 그다음부터는 올릴 것에 맞는 장 (3 ~ 6장) 과 7장만 봄
- 하는 일: 내 GitHub 계정의 사본 (fork) 에서 파일을 고쳐 PR (반영 요청) 을 올리면, 지도교수가 승인하고 홈페이지에 자동으로 게시됨
- 저장소 주소: `https://github.com/csmd-unist/csmd-unist.github.io`
- 설정, 승인, 구성원과 모집 글 관리: [ADMIN_KO.md](ADMIN_KO.md) (관리자용)

## 목차

| 장 | 내용 |
|---|---|
| [0](#0-규칙) | 규칙: 누가 언제 무엇을 올리는가, 올리면 안 되는 것 |
| [1](#1-준비-처음-한-번) | 준비: GitHub 가입, 프로그램 설치, fork 와 내려받기 |
| [2](#2-기본-흐름과-용어) | 기본 흐름과 용어 |
| [3](#3-실적-논문과-학회-발표) | 실적 (논문과 학회 발표) |
| [4](#4-소식-news) | 소식 (News) |
| [5](#5-사진) | 사진 |
| [6](#6-과제-projects) | 과제 (Projects) |
| [7](#7-pr-올리기와-그-뒤) | PR 올리기와 그 뒤 |
| [8](#8-설치-없이-웹-화면으로-하기) | 설치 없이 웹 화면으로 하기 |
| [9](#9-막혔을-때) | 막혔을 때: 명령, 자주 나는 오류 |
| [10](#10-llm-을-쓸-때) | LLM 을 쓸 때 |
| [11](#11-문제가-생기면) | 문제가 생기면 |
| [부록](#부록-a-실적-파일의-항목) | 실적 파일의 항목, 이름 적는 법 |

## 0. 규칙

### 꼭 지킬 것

1. **저장소에 올린 것은 모두 공개됨.** 병합 전의 PR, 내 fork, 파일 안의 주석 (`#` 뒤의 글), 지운 파일의 옛 기록까지 누구나 볼 수 있음
2. **올리지 않는 것**: 투고 전이거나 심사 중인 원고와 결과, 비공개 과제의 제목과 내용, 전화번호, 생년월일, 학번, 논문 PDF, 비밀번호와 인증 키
3. **사람이 나온 사진은 사진 속 사람에게 물어본 뒤 올림.** 한 번 올리면 기록에서 지우기 어렵다는 점도 함께 알림
4. **출판사 페이지의 그림을 내려받아 올리지 않음.** 직접 만든 그림, CC BY, 허가받은 그림만
5. **`main` 은 직접 고치지 않음.** 학생이 PR 을 올리고 지도교수가 승인함
6. **잘못 올렸으면 지우기 전에 관리자에게 바로 알림.** 지워도 기록은 남으므로 빨리 알리는 것이 중요함

### 누가 언제 무엇을 올리는가

| 일 | 올리는 사람 | 시점 | 볼 곳 |
|---|---|---|---|
| 논문 | 제1저자인 학생 | 온라인 게재 뒤. DOI 가 나온 다음 | 3장 |
| 학회 발표 | 발표자 | 발표를 마친 뒤. 참석하지 않은 발표는 싣지 않음 | 3장 |
| 학회 참석, 수상, 세미나, 합류 소식과 사진 | 당사자. 여러 명이면 그중 1명 | 일이 있은 뒤 | 4장, 5장 |
| 과제의 시작과 종료 | 그 과제의 담당 학생 | 협약 뒤, 종료 뒤 | 6장 |
| 구성원 합류와 졸업, 모집 글, 설정 | 관리자 (지도교수) | 그 달 안에 | [ADMIN_KO.md](ADMIN_KO.md) |

- 실적이 생기면 할 일은 셋: 연구실 실적 시트 입력, 자료를 NAS 에 올리기, 홈페이지 PR. 이 매뉴얼은 셋째만 다룸
- 논문 파일 하나를 올리면 논문 목록, 홈의 최근 논문, 저자인 구성원의 개인 페이지가 함께 바뀜. 자기 페이지는 따로 고치지 않음
- 학생에게는 저장소를 직접 고칠 권한이 없음. 그 권한이 있으면 승인 없이 홈페이지 전체를 바꿔 게시할 수 있기 때문임

## 1. 준비 (처음 한 번)

### 1.1 GitHub 계정

1. [github.com](https://github.com) 에서 가입
2. Settings > Password and authentication 에서 **2단계 인증** 을 켬. 복구 코드를 따로 보관
3. Settings > Emails 에서 **Keep my email addresses private** 를 켬. 커밋에 적는 이메일도 공개되기 때문임. 같은 화면에 나오는 `noreply` 주소를 1.3에서 씀
4. 관리자에게 GitHub 아이디를 알려 Organization 초대를 받고 수락

### 1.2 프로그램 설치

| 프로그램 | 쓰임 | 받는 곳 | 설치 확인 |
|---|---|---|---|
| Git | 변경 기록 관리 | [git-scm.com/downloads](https://git-scm.com/downloads). macOS 는 터미널에서 `xcode-select --install`, Windows 는 `winget install --id Git.Git -e --source winget` 도 가능 | `git --version` |
| Node.js 24 | 검사와 미리보기 실행 | [nodejs.org](https://nodejs.org/en/download). 첫 화면의 판이 24가 아니면 24를 골라 받음 (자동 검사가 쓰는 판) | `node --version` |
| GitHub CLI | 로그인, fork, PR 을 명령으로 실행 | [cli.github.com](https://cli.github.com/) | `gh --version` |

- 터미널: macOS 는 Terminal, Windows 는 Git 과 함께 설치되는 Git Bash
- 글 편집기는 무엇이든 가능. 없으면 [VS Code](https://code.visualstudio.com/)
- 설치하지 않고 웹 화면만 쓰는 방법은 8장. 사진을 올릴 때는 설치하는 쪽을 권함 (5장)

### 1.3 fork 와 내려받기

```sh
gh auth login
gh repo fork csmd-unist/csmd-unist.github.io --clone
cd csmd-unist.github.io
git config user.name "이름"
git config user.email "noreply 주소"
npm ci
```

| 명령 | 하는 일 |
|---|---|
| `gh auth login` | 이 컴퓨터에서 GitHub 에 로그인. 물음에는 GitHub.com, HTTPS, 브라우저 로그인을 고름 |
| `gh repo fork ... --clone` | 내 계정에 fork 를 만들고 내 컴퓨터로 내려받음. `origin` (내 fork) 과 `upstream` (연구실 저장소) 이 함께 등록됨 |
| `git config ...` | 커밋에 적힐 이름과 이메일. 이메일은 1.1의 `noreply` 주소 |
| `npm ci` | 검사와 미리보기에 필요한 패키지 설치 |

- 확인: `git remote -v` 에 `origin` 과 `upstream` 이 나오고, `npm run check` 의 끝에 `결과: 통과` 가 나옴

## 2. 기본 흐름과 용어

올릴 때마다 같은 순서를 따름. 3 ~ 6장은 3번에서 고칠 파일만 다름

| 순서 | 하는 일 | 명령 |
|---|---|---|
| 1 | 최신으로 맞추기 | `git switch main`, `git pull upstream main`, `npm ci` |
| 2 | 작업용 브랜치 만들기 | `git switch -c add-paper-hong` |
| 3 | 파일 만들기, 고치기 | 3 ~ 6장 |
| 4 | 검사 | `npm run clean-images` (사진이 있을 때), `npm run check` |
| 5 | 화면 확인 | `npm run dev` 뒤 터미널에 나오는 주소를 브라우저로 엶. 끝낼 때는 Ctrl+C |
| 6 | 커밋, 올리기, PR | 7장 |

| 용어 | 뜻 |
|---|---|
| 저장소 (repository) | 홈페이지의 파일과 변경 기록을 모아 둔 곳 |
| 포크 (fork) | 연구실 저장소를 내 GitHub 계정에 복사한 것. 여기서는 마음대로 고쳐도 홈페이지가 바뀌지 않음 |
| 클론 (clone) | GitHub 의 저장소를 내 컴퓨터로 내려받는 것 |
| 브랜치 (branch) | 원본을 건드리지 않고 고치는 작업용 사본. 원본 브랜치 이름은 `main` |
| 커밋 (commit) | 바꾼 내용을 설명과 함께 저장한 기록 1건 |
| 푸시 (push) | 내 컴퓨터의 커밋을 GitHub 에 올리는 것 |
| 풀 (pull) | GitHub 의 새 커밋을 내 컴퓨터로 가져오는 것 |
| `origin`, `upstream` | 내 컴퓨터에서 부르는 저장소의 별명. `origin` 은 내 fork, `upstream` 은 연구실 저장소 |
| PR (pull request) | 내 fork 의 변경을 연구실 저장소의 `main` 에 넣어 달라는 요청 |
| 리뷰 (review) | 관리자가 PR 의 바뀐 줄을 읽고 의견을 달거나 승인하는 것 |
| 충돌 (conflict) | 같은 줄을 두 사람이 다르게 고쳐 자동으로 합칠 수 없는 상태 |
| 병합 (merge) | 승인된 PR 을 `main` 에 넣는 것. 병합되면 홈페이지에 게시됨 |
| YAML | 이 저장소의 데이터 파일 형식. `항목: 값` 을 한 줄에 하나씩 적음. 들여쓰기는 빈칸 2개 |

- 파일 이름 공통 규칙: 영문 소문자, 숫자, 하이픈만. 대문자, 빈칸, 밑줄, 한글은 쓸 수 없음
- 글 항목에는 HTML 태그를 쓰지 않음. 링크는 `[글자](https://...)`

## 3. 실적 (논문과 학회 발표)

- 올릴 것: `content/publications/` 에 실적 파일 1개, 있으면 그림 1개
- 파일 이름: 저널 `j-연도-제1저자 성-낱말.yaml`, 학회 `c-연도-제1저자 성-낱말.yaml`. 예: `j-2026-hong-paper.yaml`. 그림은 확장자만 다른 같은 이름 (`j-2026-hong-paper.webp`)

1. **초안 만들기**: DOI 가 있으면 아래 명령. 없으면 `scripts/templates/` 의 `journal.yaml` 이나 `conference.yaml` 을 `content/publications/` 로 복사해 이름을 바꿈

```sh
npm run add-paper -- 10.1016/j.cma.2026.118000
```

2. **채우기**: 빈 항목을 채움. 항목의 뜻은 부록 A
3. **그림 넣기** (있을 때만): 같은 이름으로 같은 폴더에 넣고 `figure_alt`, `figure_source` 를 적음. 규칙은 5.1
4. **검사**: `npm run clean-images`, `npm run check`. 검사 끝의 **저자 연결 결과** 에서 구성원이 모두 연결됐는지 확인 (부록 B)
5. **PR**: 7장. `git add content/publications`

- `add-paper` 는 Crossref (DOI 서지 데이터베이스) 에서 값을 받아 옴. `scope`, `corresponding`, `venue_abbr`, `summary` 와 제목의 수식은 논문과 비교해 직접 확인. `family_names` 줄이 생겼으면 그것도 확인 (Crossref 가 가운데 이름을 성으로 잘못 적은 경우가 있음)
- `summary` 는 직접 쓴 영어 2 ~ 3문장, `abstract` 는 공개된 초록만 (Crossref, OpenAlex, 출판사 페이지)

완성된 예시 `content/publications/j-2026-hong-paper.yaml` (내용은 가상)

```yaml
type: journal
scope: international
title: "Topology optimization of beams: an example"
authors: [Gildong Hong, Jane Doe, Hayoung Chung]
corresponding: [Hayoung Chung]
equal: []
venue: Computer Methods in Applied Mechanics and Engineering
venue_abbr: Comput. Methods Appl. Mech. Engrg.
year: 2026
volume: 450
pages: 118000
doi: 10.1016/j.cma.2026.118000
summary: We study how to stiffen a beam with less material. The method is checked on two load cases.
abstract: Public abstract text copied from the database.
figure_alt: Optimized beam under a point load
figure_source: self
figure_credit:
topics: [design-optimization]
award:
```

## 4. 소식 (News)

- 올릴 것: `content/news/` 에 소식 파일 1개, 있으면 사진
- 파일 이름: `<연도>-<월>-<낱말>.yaml`. 예: `2027-03-ksme-spring.yaml`
- 쉬운 방법: 비슷한 기존 소식 파일을 복사해 이름과 값을 바꿈

```yaml
title: 소식 제목
date: 2027-03-02
categories: [conference, award]
members: [gildong-hong]
body: |
  첫 문단.

  - 목록은 하이픈으로 적음
images:
  - file: 2027-03-ksme-spring.jpg
    alt: Five people in front of the conference sign
    source: self
```

| 항목 | 적는 것 |
|---|---|
| `title` | 제목. `:` 이나 `#` 이 있으면 전체를 큰따옴표로 감쌈. 필수 |
| `date` | 일이 있은 날. `2027-03-02`. 필수 |
| `categories` | 하나 이상: `conference` (학회), `award` (수상), `seminar` (세미나), `people` (합류와 방문), `lab-life` (연구실 생활). 필수 |
| `members` | 관련된 구성원의 id. `content/members/` 의 파일 이름에서 `.yaml` 을 뺀 값. 적힌 사람의 개인 페이지에도 이 소식이 나옴. 없으면 `[]` |
| `body` | 본문. `body: \|` 다음 줄부터 빈칸 2개를 들여 씀. 문단 사이는 빈 줄 |
| `images` | 사진. 없으면 `images` 부터 아래를 지움. 규칙은 5.2 |
| `links` | 관련 주소. 아래 줄에 `- label: 글자`, 그다음 줄에 `url: https://...` 를 들여 씀 |

- 학회 소식에는 발표 제목과 발표자를 본문에 적고, 발표 자체는 3장대로 실적에도 올림
- 수상 소식은 상 이름, 주는 곳, 받은 사람을 적음. 해당 실적 파일의 `award` 에도 상 이름을 적음
- 검사와 PR: `npm run clean-images`, `npm run check`, 7장. `git add content/news`

## 5. 사진

### 5.1 공통 규칙

| 구분 | 기준 |
|---|---|
| 형식 | jpg, jpeg, png, webp. SVG, GIF, PDF, HEIC 는 불가. 휴대전화의 HEIC 는 JPG 로 내보냄 |
| 용량 | 2 MB 이하 |
| 크기 | 긴 쪽 4000 화소 이하 |
| 숨은 정보 | 촬영 위치 (GPS), 촬영 정보, 작성자 정보가 없어야 함 |
| 권리 | 직접 만들거나 찍은 것 (`self`), CC BY 논문의 것 (`CC BY`), 허가받은 것 (`permission`) 만 |
| 설명 | `alt` 에 사진에 보이는 것을 영어 한 문장으로. 사진을 볼 수 없는 사람에게 읽어 주는 글 |

- **올리기 전에 `npm run clean-images` 를 실행함.** 숨은 정보를 지우고 큰 사진을 줄임. 휴대전화 사진에는 촬영 위치가 들어 있는 경우가 많음
- 위치 정보가 든 사진을 이미 올렸다면 지우지 말고 관리자에게 바로 알림. 올린 순간 기록에 남기 때문임
- 사진을 넣는 순서: 사진을 데이터 파일과 같은 폴더에 넣고, 데이터 파일에 사진 이름을 적음

### 5.2 소식 사진

- 넣을 곳: `content/news/`. 이름은 `<소식 파일 이름>.jpg`, 여러 장이면 `-2`, `-3` 을 붙임
- 소식 파일의 `images` 에 적음. 여러 장이면 `- file:` 묶음을 반복

```yaml
images:
  - file: 2027-03-ksme-spring.jpg
    alt: Five people in front of the conference sign
    source: self
  - file: 2027-03-ksme-spring-2.jpg
    alt: A student presenting a poster
    source: self
```

- 사람이 나온 사진: 사진 속 사람 모두에게 홈페이지에 올려도 되는지 묻고 올림. 연구실 밖 사람이 크게 나온 사진은 피함
- 사진 속 화면, 명찰, 문서에 공개하면 안 되는 내용이 보이는지 확인. 자동 검사는 사진 속 글자를 읽지 못함
- 사진은 소식의 `Photos` 를 눌러야 보임

### 5.3 실적 그림

- 실적 1건에 1개. 이름은 실적 파일과 같게 (3장)
- **자기 논문이라도 출판사 페이지에서 내려받은 그림은 올리지 않음.** 저작권이 출판사에 있을 수 있음. 직접 만든 원본 그림을 씀
- 실적 파일에 `figure_alt`, `figure_source` 를 적고, `CC BY` 와 `permission` 이면 `figure_credit` 에 출처를 적음

### 5.4 내 프로필 사진

- `content/members/<내 id>.jpg` 로 넣고 `content/members/<내 id>.yaml` 에 `photo: <내 id>.jpg` 한 줄을 적음
- 바꿀 때는 같은 이름으로 덮어씀

- 연구 분야, 홈 첫 화면, 장비 사진은 관리자가 올림 ([ADMIN_KO.md](ADMIN_KO.md) 의 "사진 올리기")

## 6. 과제 (Projects)

- 올릴 것: `content/projects/` 에 과제 파일 1개. 사진 항목은 없음
- 파일 이름: `<시작 연도>-<낱말>.yaml`. 예: `2027-soft-robot-design.yaml`

```yaml
title: Design framework for soft robots
title_ko: 소프트 로봇 설계 프레임워크
status: ongoing
sponsor: 지원 기관
program: 사업 이름
host: UNIST
role: PI
start: 2027-03
end: 2029-02
order: 1
```

| 항목 | 적는 것 |
|---|---|
| `title` | 과제 이름. 필수 |
| `title_ko` | 국문 이름 |
| `status` | `ongoing` (수행 중) 또는 `finished` (종료). 필수 |
| `sponsor`, `program` | 지원 기관, 사업 이름 |
| `host` | 주관 기관 |
| `role` | 연구실의 역할. `PI`, `Participant` 등 |
| `start`, `end` | `2027-03` 처럼 연도와 월 |
| `order` | 목록에서의 순서. 작을수록 앞. 기존 파일의 값을 보고 정함 |
| `body`, `links` | 설명 글과 관련 주소. 없으면 줄을 지움 |

- **비공개 과제**: `title` 을 `Non-disclosure project` 로 적고 `title_ko`, `body` 를 적지 않음. 파일 이름은 `<시작 연도>-non-disclosure.yaml`. **원래 제목은 파일, 커밋 설명, 브랜치 이름, PR 글 어디에도 적지 않음.** 기관 이름을 적어도 되는지 모르면 올리기 전에 관리자에게 물음
- 공개 과제도 협약서와 제안서의 내용 (예산, 참여 인력, 세부 목표) 은 적지 않음
- 과제가 끝나면 새 파일을 만들지 않고 그 파일의 `status` 를 `finished` 로 바꾸고 `end` 를 맞춤
- 검사와 PR: `npm run check`, 7장. `git add content/projects`

## 7. PR 올리기와 그 뒤

1. **바뀐 것 읽기**: `git status` 로 바뀐 파일을, `git diff` 로 바뀐 줄을 확인. `content/` 밖의 파일이 바뀌었으면 되돌림 (`git restore 파일이름`)
2. **커밋과 올리기** (폴더와 브랜치 이름은 올리는 것에 맞춤)

```sh
git add content/publications
git commit -m "Add paper: hong 2026"
git push -u origin add-paper-hong
gh pr create --web
```

3. **PR 쓰기**: 마지막 명령이 여는 화면에서 제목과 설명을 적고 **Create pull request**. base 가 `csmd-unist/csmd-unist.github.io` 의 `main` 인지 확인

| 올리는 것 | 브랜치 이름 예 | 커밋 설명 예 |
|---|---|---|
| 논문, 학회 발표 | `add-paper-hong` | `Add paper: hong 2026` |
| 소식 | `add-news-ksme-spring` | `Add news: KSME spring 2027` |
| 과제 | `add-project-soft-robot` | `Add project: soft robot design` |

올린 뒤

| 단계 | 일어나는 일 | 내가 할 일 |
|---|---|---|
| 자동 검사 (`check`) | 1 ~ 2분 안에 PR 화면에 통과 또는 실패 표시 | 실패하면 **Details** 를 눌러 파일, 항목, 고치는 방법을 읽고 수정 (9장) |
| 리뷰 | 관리자가 읽고 승인하거나 의견을 남김 | 의견이 있으면 같은 브랜치에서 고쳐 다시 `git add`, `git commit`, `git push`. PR 에 자동으로 더해지므로 새로 만들지 않음 |
| 병합과 게시 | 관리자가 병합하면 몇 분 안에 홈페이지에 반영 | 홈페이지에서 확인 |
| 정리 | | `git switch main`, `git pull upstream main`, `git branch -D add-paper-hong` |

올리기 전 확인

- [ ] 게재, 발표, 행사가 끝난 일인가
- [ ] 저자 이름과 순서, 연도, DOI 를 논문과 비교했는가 (LLM 이나 `add-paper` 가 채운 값도)
- [ ] 초록은 공개된 것인가
- [ ] 사진과 그림은 직접 만든 것인가. `npm run clean-images` 를 실행했는가. 사진 속 사람에게 물어봤는가
- [ ] 비공개 과제의 제목이나 내용이 어디에도 없는가
- [ ] 바뀐 파일이 `content/` 안에만 있는가
- [ ] 커밋 이메일이 GitHub 의 `noreply` 주소인가 (`git log -1 --format=%ae`)

| 구분 | 내용 |
|---|---|
| 자동 검사가 막는 것 | 형식 오류, 없는 구성원과 연구 주제, 같은 DOI, 이메일과 휴대전화 번호와 주민등록번호 모양, 사진의 위치 정보, 2 MB 를 넘는 그림, HTML 과 스크립트, 글자와 실제 주소가 다른 링크 |
| 사람이 확인할 것 | 말로 풀어 쓴 연락처, 생년월일과 학번, 공개 전 연구 내용, 비공개 과제의 제목, 사진 속 글자와 얼굴, 저작권, 사실 여부 |

## 8. 설치 없이 웹 화면으로 하기

- 글만 올릴 때 쓸 수 있음. **사진은 내 컴퓨터에서 정리한 뒤 올려야 하므로 1장의 설치를 권함**
- 처음 한 번만: 연구실 저장소 화면 오른쪽 위의 **Fork** > **Create fork**

1. **최신으로 맞추기**: 내 fork 의 첫 화면에서 **Sync fork** > **Update branch**
2. **예시 복사**: 실적은 `scripts/templates/journal.yaml` (학회는 `conference.yaml`), 소식과 과제는 같은 폴더의 기존 파일을 열고 **Copy raw content** 단추를 누름
3. **파일 만들기**: 내 fork 의 해당 폴더 (`content/publications`, `content/news`, `content/projects`) 에서 **Add file** > **Create new file**, 파일 이름을 적고 붙여 넣은 뒤 값을 고침
4. **커밋**: **Commit changes...** > **Create a new branch** 를 고르고 브랜치 이름을 적음
5. **그림 넣기** (있을 때만): 브랜치 선택 단추에서 방금 만든 브랜치를 고르고, 같은 폴더에서 **Add file** > **Upload files**, 같은 브랜치에 커밋
6. **PR 만들기**: 연구실 저장소 화면의 **Compare & pull request**. 없으면 **Pull requests** > **New pull request** > **compare across forks**. 왼쪽 (base) 은 `csmd-unist/csmd-unist.github.io` 의 `main`, 오른쪽 (head) 은 내 fork 의 브랜치
7. **확인**: 7장의 "올린 뒤" 와 같음

- 고칠 것이 생기면: 내 fork 의 브랜치를 고르고 파일을 연 뒤 연필 단추 (Edit file), 같은 브랜치에 커밋
- 검사가 그림 때문에 실패하면: **Actions** 탭 > **Check** > 해당 실행 > **Artifacts** 의 `cleaned-images` 를 내려받아 압축을 풀고, 같은 이름으로 다시 올림

## 9. 막혔을 때

| 상황 | 명령 |
|---|---|
| 지금 상태를 모르겠음 | `git status` |
| 아직 커밋하지 않은 변경 보기 | `git diff` |
| 최근 커밋 보기 | `git log --oneline -5` |
| 고친 파일을 마지막 커밋 상태로 되돌림 | `git restore 파일이름` |
| `git add` 를 취소 (파일 내용은 그대로) | `git restore --staged 파일이름` |
| 이미 올린 커밋을 되돌리는 새 커밋 만들기 | `git revert 커밋번호` |
| 내 브랜치에 연구실 저장소의 최신 내용 넣기 | `git pull --no-rebase upstream main` |

검사 결과에는 파일, 항목, 고치는 방법이 함께 나옴. 웹에서는 **Actions** 탭의 해당 실행 화면에서 확인

| 메시지 | 고치는 방법 |
|---|---|
| 필수 항목이 비어 있습니다. | 그 항목의 값을 적음 |
| 한 줄에 콜론 (:) 이 두 번 있어 읽을 수 없습니다. | 값 전체를 큰따옴표로 감쌈 |
| 숫자로 적어야 합니다. | `year: 2026` 처럼 따옴표 제거 |
| 쓸 수 없는 항목입니다: volum | 항목 이름의 철자 수정 |
| 쓸 수 없는 값입니다: jurnal. | 안내된 값 중 하나로 수정 |
| "H. Chung" 이 authors 에 없습니다. | `corresponding`, `equal` 을 `authors` 와 같은 철자로 |
| 없는 연구 주제입니다 | 안내된 id 중에서 고르거나 `topics: []` |
| 파일 이름에 쓸 수 없는 글자가 있습니다. | 대문자, 빈칸, 밑줄, 한글 제거. 웹에서는 지우고 다시 올림 |
| 파일 이름은 c- 로 시작하지만 type 은 journal 입니다. | 파일 이름이나 `type` 수정 |
| 같은 DOI 가 다른 파일에도 있습니다 | 이미 올라간 논문이면 새 파일 삭제 |
| 그림과 짝이 되는 ... .yaml 이 없습니다. | 그림 이름을 yaml 이름과 똑같이 |
| 그림에 촬영 위치 (GPS) 가 들어 있습니다. | 그림 정리 후 다시 올리고 관리자에게 알림 |
| 그림 용량이 ... / 그림 크기가 ... | `npm run clean-images` |
| 그림이 있는데 그림 설명이 없습니다. | `figure_alt` 또는 `alt` 작성 |
| 받지 않는 파일 종류입니다: .svg | PNG 로 저장해 다시 올림 |
| (경고) 구성원과 이름이 비슷하지만 연결되지 않은 저자입니다 | 부록 B |
| 이미 등록된 DOI 입니다 (`add-paper`) | 새로 만들지 않고 안내된 파일을 고침 |
| Crossref 에 연결하지 못했습니다 (`add-paper`) | 인터넷 확인 후 재실행. 안 되면 예시 파일 복사 |

- 그래도 안 되면 `git status` 의 결과와 오류 글을 그대로 복사해 관리자나 선배에게 보냄

## 10. LLM 을 쓸 때

- 투고 전 원고, 심사 자료, 비공개 과제의 내용을 붙여 넣지 않음. 공개된 서지 정보와 이 저장소의 파일로 충분함
- 알려 준 명령의 뜻을 물어본 뒤 실행함. `git push --force`, `git reset --hard`, `git clean`, `rm -rf` 가 있으면 멈추고 관리자에게 물음. 작업한 내용이 사라질 수 있음
- 저자, 연도, DOI, 초록은 사실과 다르게 만들어 낼 수 있으므로 논문과 비교함
- LLM 이 `content/` 밖의 파일을 고쳤으면 되돌림
- PR 에 올린 내용의 책임은 올린 사람에게 있음

## 11. 문제가 생기면

| 상황 | 먼저 할 일 | 그다음 |
|---|---|---|
| 개인정보나 공개 전 자료를 올림 | 지우기 전에 관리자에게 알림 | 관리자가 [ADMIN_KO.md](ADMIN_KO.md) 의 절차로 처리. 당사자에게 알림 |
| 비밀번호나 토큰을 올림 | **그 비밀번호나 토큰을 바로 폐기** | 관리자에게 알림. 지우는 것만으로는 부족함 |
| 홈페이지 내용이 이상함 | 관리자에게 알림 | 관리자가 게시를 멈추고 최근 PR 을 되돌림 |
| 사진을 내려 달라는 요청을 받음 | 관리자에게 전달 | 파일과 값을 지운 PR 을 올림. 옛 기록까지 지울지는 관리자가 본인과 확인 |
| 내 GitHub 계정이 도난당했거나 의심됨 | 비밀번호를 바꾸고 관리자에게 알림 | 관리자가 Organization 에서 계정을 먼저 뺌 |

- 저장소에 비밀번호, 토큰, 인증 키를 두지 않음
- 졸업하면 Organization 에서 빠지고, 구성원 파일은 관리자가 졸업생으로 바꿈

## 부록 A. 실적 파일의 항목

꼭 채울 것

| 항목 | 적는 것 |
|---|---|
| `type` | `journal` 또는 `conference`. 파일 이름의 `j-`, `c-` 와 맞춤 |
| `scope` | `international` 또는 `domestic` |
| `title` | 제목. `:` 이나 `#` 이 있으면 전체를 큰따옴표로 감쌈 |
| `authors` | 전체 이름, 논문에 적힌 순서. `*`, `†`, 숫자 없이 |
| `venue` | 저널 또는 학회의 전체 이름 |
| `year` | 숫자 네 자리, 따옴표 없이 |

있으면 채울 것 (없으면 값을 비워 둠)

| 항목 | 적는 것 |
|---|---|
| `family_names` | 성이 두 낱말 이상인 저자가 있을 때만 줄을 더해 성만 적음. 예: `[Latifi Rostami]` |
| `corresponding` | 교신저자. `authors` 와 같은 철자. 없으면 `[]` |
| `equal` | 공동 제1저자. 없으면 `[]` |
| `venue_abbr` | 저널 약어 |
| `volume`, `pages` | 권, 쪽 범위 또는 논문 번호 |
| `doi` | `10.` 으로 시작하는 값 |
| `links` | DOI 가 없을 때의 주소. 아래 줄에 `- label: Paper`, 그다음 줄에 `url: https://...` 를 들여 씀 |
| `summary` | **직접 쓴** 영어 2 ~ 3문장. 초록을 잘라 붙이지 않음 |
| `abstract` | **공개된 초록만**. 찾지 못하면 비움 |
| `figure_alt` | 그림에 보이는 것을 한 문장으로. 그림이 있으면 필수 |
| `figure_source` | `self`, `CC BY`, `permission` 중 하나. 그림이 있으면 필수 |
| `figure_credit` | 그림 출처. `CC BY` 와 `permission` 이면 필수 |
| `topics` | `design-optimization`, `multiscale-multiphysics-analysis`, `scientific-machine-learning` 중에서. 모르면 `[]` |
| `award` | 상 이름 |
| `location` | 학회만. 도시와 나라 |
| `date` | 학회만. `2026-07-19` 또는 `2026-07-19/2026-07-24` |
| `presentation` | 학회만. `oral`, `poster`, `invited` |

- `number` (목록 번호) 는 적지 않음. 자동으로 매겨짐

## 부록 B. 이름 적는 법

- `authors` 의 이름이 구성원의 영문 이름, 국문 이름, 별칭 중 하나와 같으면 자동 연결
- 대소문자, 이름의 띄어쓰기, 하이픈 차이는 무시. `Ju Heon Kim`, `Ju-Heon Kim`, `Juheon Kim` 은 같은 이름
- 국문 발표는 국문 이름으로 적음
- 비슷하기만 한 이름은 연결하지 않고 검사에서 경고

| 상황 | 할 일 |
|---|---|
| 논문에 다른 철자로 실림 | 구성원 이름의 철자로 고치거나 관리자에게 별칭 (`aliases`) 추가 요청 |
| 머리글자로 적음 (`G. Hong`) | 전체 이름으로 고침 |
| 외부 저자가 구성원과 이름이 같음 | 파일에 `not_member: [Jane Doe]` 추가 |
| 구성원끼리 이름이 같음 | 관리자에게 알림 |

# 법률사무소 진원 홈페이지 리디자인 시안

법률사무소 진원 홈페이지의 새 디자인 시안입니다. 빌드 도구 없이 HTML·CSS·JS만으로 된 정적 사이트라서, 파일을 고쳐서 올리면 그대로 배포됩니다.

배포 주소: https://jinwon-web-re-design.vercel.app

> 시안 단계라 검색에 노출되지 않도록 막아 두었습니다(`vercel.json`의 `X-Robots-Tag`, 각 페이지의 `robots` 메타). 실제 사이트로 쓸 때는 둘 다 지워야 합니다.

## 미리보기

```bash
node dev-server.mjs
```

http://localhost:4173 에서 열립니다. Node.js만 있으면 되고 설치할 패키지는 없습니다.

## 폴더 구성

| 경로 | 내용 |
| --- | --- |
| `index.html` | 홈 |
| `practice.html` `activities.html` `columns.html` `ai.html` `legal.html` | 하위 페이지 (자동 생성) |
| `members/` `columns/` `ai/` | 구성원·칼럼·AI 문답 상세 페이지 (자동 생성) |
| `css/` | `style.css`·`sections.css`는 홈, `pages.css`는 하위 페이지 |
| `js/` | `main.js`는 홈, `sub.js`는 하위 페이지 |
| `images/` `videos/` | 사진과 영상 |
| `build/` | 하위 페이지를 만드는 스크립트(`pages/`)와 원본 내용(`data/`) |
| `dev-server.mjs` | 로컬 미리보기 서버 |

## 고치는 방법

- **홈**은 `index.html`, `css/style.css`, `css/sections.css`, `js/main.js`를 직접 고칩니다.
- **하위 페이지**는 `build/data/`(내용)나 `build/pages/`(화면 틀)를 고친 뒤 아래 명령으로 다시 만듭니다. 생성된 HTML을 직접 고치면 다음에 만들 때 덮어써집니다.
- 홈의 **상단 메뉴나 푸터**를 고쳤을 때도 다시 만들어야 합니다. 하위 페이지가 홈의 메뉴·푸터를 그대로 가져다 씁니다.

```bash
node build/build.mjs
```

페이지 42개를 다시 만들고, 링크와 이미지가 깨진 곳이 없는지 점검합니다.

## 배포

`main` 브랜치에 올리면 Vercel이 자동으로 배포합니다. 빌드 과정 없이 저장소의 파일이 그대로 올라가며, `build/`와 `dev-server.mjs`는 배포에서 빠집니다(`.vercelignore`).

## 알아둘 점

- **상담 신청은 아직 실제로 접수되지 않습니다.** 로컬 미리보기에서는 `.data/consult-requests.json`에 저장되지만, 배포된 주소에는 접수를 받는 서버가 없어 전화 안내 문구가 나옵니다. 실제 사이트로 쓰려면 접수 연결이 먼저 필요합니다.
- **AI 진원**은 공개 문답과 칼럼에서 답을 찾아 보여 주는 시안이며, 실제 AI와 연결되어 있지 않습니다.

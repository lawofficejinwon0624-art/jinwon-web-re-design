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
| `api/consult.js` | 상담 신청을 텔레그램으로 전송하는 Vercel 서버 함수 |
| `tests/consult.test.js` | 실제 알림을 보내지 않는 접수 API 검증 |

## 고치는 방법

- **홈**은 `index.html`, `css/style.css`, `css/sections.css`, `js/main.js`를 직접 고칩니다.
- **하위 페이지**는 `build/data/`(내용)나 `build/pages/`(화면 틀)를 고친 뒤 아래 명령으로 다시 만듭니다. 생성된 HTML을 직접 고치면 다음에 만들 때 덮어써집니다.
- 홈의 **상단 메뉴나 푸터**를 고쳤을 때도 다시 만들어야 합니다. 하위 페이지가 홈의 메뉴·푸터를 그대로 가져다 씁니다.

```bash
node build/build.mjs
```

공개 페이지 42개와 정책 검토용 시안 2개를 다시 만들고, 링크와 이미지가 깨진 곳이 없는지 점검합니다. `review/privacy.html`과 `review/terms.html`은 로컬 검토용이며 Git과 Vercel 배포에서 제외됩니다. Vercel 환경에서는 시안 HTML을 생성하지 않습니다.

## 배포

`main` 브랜치에 올리면 Vercel이 자동으로 배포합니다. 빌드 과정 없이 저장소의 파일이 그대로 올라가며, `build/`와 `dev-server.mjs`는 배포에서 빠집니다(`.vercelignore`).

## 상담 신청 연결

Vercel의 이 프로젝트 → Environment Variables에서 아래 값을 **서버 전용 Secret**으로 등록하고 재배포합니다.

- `CONSULT_TELEGRAM_BOT_TOKEN`: 알림 받을 채널에 게시 권한이 있는 기존 봇의 토큰
- `CONSULT_TELEGRAM_CHAT_ID`: 알림 받을 채널 ID

토큰을 HTML·브라우저 JS·Git·채팅에 넣지 않습니다. 로컬에서 실제 연결이 필요할 때만 `.env.example`을 `.env.local`로 복사하여 입력하고 `node --env-file=.env.local dev-server.mjs`로 실행합니다. `.env` 파일은 Git과 배포에서 제외됩니다.

`POST /api/consult`는 전화번호·상담 내용(1~1,000자)·개인정보 동의·동일 출처 요청을 검증한 뒤 `연락처 / 내용 / 접수 시간` 형식으로 전송합니다. 텔레그램이 지정된 채널로의 전송 성공을 반환한 경우에만 기존 **접수되었습니다. / 확인한 뒤 연락드리겠습니다.** 화면을 보여줍니다. 설정 누락·오류·시간 초과 시 기존 전화 안내가 표시됩니다. 별도 접수 DB나 자동 재전송은 없으며, 서버 로그에 전화번호·상담 내용·인증 키를 기록하지 않습니다.

상담 목적 달성 시 삭제하고 미수임 신청은 최대 30일 보관하는 운영 기준입니다. Telegram 채널의 자동삭제는 설정하지 않았으므로 담당자가 메시지와 복사본을 삭제해야 합니다. 전체 개인정보 처리방침 검토안과 국외이전 관련 미확인 항목은 `docs/PRIVACY-REVIEW.md`에 있습니다. 이 문서는 확정 방침이 아니며 웹 배포에서 제외됩니다.

중복 제출 방지(2분)와 요청 제한(IP당 10분에 5건)은 함수 인스턴스의 임시 메모리 기준입니다. 인스턴스가 교체되거나 여러 개로 확장되면 공유되지 않습니다. 트래픽이 커지면 공유 저장소 기반 제한을 별도로 연결해야 합니다.

```bash
node --test tests/consult.test.js
```

## 알아둘 점

- **상담 신청**은 위 환경변수가 연결된 배포에서 동작합니다. Vercel 서버에서 실행되므로 작업 PC를 켜 둘 필요가 없습니다.
- **AI 진원**은 공개 문답과 칼럼에서 답을 찾아 보여 주는 시안이며, 실제 AI와 연결되어 있지 않습니다.

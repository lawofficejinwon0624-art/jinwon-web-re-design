# 법률사무소 진원 홈페이지 리디자인

기존 디자인을 유지하면서 공개 칼럼을 HQ에서 읽어 서버 HTML로 제공하는 사이트입니다. Node.js 24 / Vercel Functions를 사용합니다. 홈페이지·소개·구성원·공개 문답은 빌드한 템플릿을 사용하고, 칼럼 목록·본문·홈 최신 글·사이트맵·RSS는 발행된 HQ 자료를 읽습니다. 새 글을 올릴 때 홈페이지를 다시 빌드할 필요가 없습니다.

공식 주소는 https://www.jinwonlaw.co.kr 이며 Vercel 프로젝트 `jinwon-web-re-design`에 연결합니다. 기존 시안 주소는 https://jinwon-web-re-design.vercel.app 입니다. `SITE_INDEXABLE` 기본값은 `false`이며, 공식 운영 환경의 `true` 설정도 요청 호스트가 `SITE_URL`과 일치해야 색인을 허용합니다. 시안 도메인의 noindex를 일괄 삭제하지 않습니다.

## 로컬 실행과 검증

```bash
npm ci --ignore-scripts
npm run build
npm test
npm run check:seo
npm run dev
```

기본 주소는 http://localhost:4173 이며 `PORT` 환경변수로 변경할 수 있습니다. 서버는 이 PC의 loopback 주소에만 바인딩합니다. 실제 공개 HQ 자료까지 검사하려면 `node scripts/check-seo.mjs --live`를 실행합니다.

환경변수가 필요할 때만 `.env.example`을 `.env.local`로 복사하고 `node --env-file=.env.local dev-server.mjs`로 실행합니다. 키를 HTML·브라우저 JS·Git·채팅에 입력하지 않습니다.

## 폴더와 수정 위치

| 경로 | 용도 |
| --- | --- |
| `index.html`, `css/`, `js/` | 홈 원본과 기존 디자인·인터랙션 |
| `build/pages/`, `build/data/`, `build/lib.mjs` | 소개·구성원·공개 문답 및 로컬 칼럼 시안 생성 |
| `build/production.mjs` | 운영 템플릿, 공개 자산, Vercel 설정 생성 |
| `build/data/property.mjs`, `build/pages/property.mjs`, `build/property-art.mjs` | 부동산 업무 안내, 입주민 문답, 홈 선택 영역과 건축 도면·공유 카드 생성 |
| `server/content.cjs` | HQ의 발행된 목록·본문·사이트맵만 읽는 클라이언트 |
| `server/site.cjs`, `render.cjs`, `seo.cjs` | 서버 라우팅·본문·메타·구조화 데이터·XML |
| `server/markdown.cjs`, `card.cjs` | 안전한 본문 렌더링과 1200×630 공유 카드 |
| `server/security.cjs` | CSP 등 보안 응답 헤더 |
| `api/site.js`, `api/consult.js` | Vercel 사이트·상담 접수 함수 |
| `verification/` | 기존 검색 소유확인 및 IndexNow 공개 파일 |
| `assets/` | 카드 생성용 서버 전용 폰트·사진·로고 |
| `tests/`, `scripts/check-seo.mjs` | 보안·발행 동작·SEO 검증 |
| `docs/SEO-DEPLOYMENT.md` | 공식 도메인 전환 및 매일 칼럼 발행 안내 |

`npm run build`는 로컬 HTML 시안과 `server/generated/pages.json`을 생성합니다. 배포 공개 디렉터리는 `public/`로 제한하며 CSS·JS·사진·영상·소유확인 파일·404 문서만 포함합니다. 서버 소스, 검토 방침, 환경변수, 내부 문서는 공개하지 않습니다. `public/`, `server/generated/`, `review/`, `.env*`는 Git 대상이 아닙니다.

하위 페이지의 생성된 HTML을 직접 수정하면 다음 빌드에서 덮어씁니다. 홈 메뉴·푸터를 수정한 경우에도 빌드합니다. 칼럼 본문은 HQ에서 수정해야 실제 서버 페이지에 반영됩니다. `build/data/columns.json`은 로컬 디자인 시안용으로 남아 있으며 운영 발행 원본이 아닙니다.

## 부동산·도시정비

홈은 교통사고를 먼저 표시합니다. `/#preview-redevelopment`와 `/#preview-eviction`은 해당 분야를 선택한 상태로 열립니다. `/practice/real-estate`에서 입장별 안내를 볼 수 있습니다. 입주민에게 필요한 이주 안내와 법원 서류 안내는 각각 `/practice/redevelopment#residents`와 `/practice/eviction#response`로 연결됩니다.

홈과 `/practice`의 분야별 카드 네 장은 `build/pages/property-cards.mjs`에서 함께 수정합니다. 상세 페이지의 문구와 링크 대상은 `build/data/property.mjs`와 `build/pages/property.mjs`에서 관리합니다. `images/practice/`에는 주거지와 현관을 묘사한 예시 이미지를 두고, `images/property/`의 도면과 1200×630 공유 카드는 빌드할 때 생성합니다.

HQ의 기존 ‘법률 이야기’(`general`) 중 공개된 글만 부동산 필터 대상으로 분류합니다. 주소 이름이 `property-`로 시작하거나 제목에 재개발·재건축·정비사업·명도소송 등 해당 분야가 명시된 경우에 적용합니다. 그 밖의 제목은 `property-`로 시작하는 주소를 사용하면 분류됩니다. 기존 교통사고·산재·보험금 글은 분류를 바꾸지 않습니다. 공개 글이 없는 동안에는 `/columns?category=property`에서 관련 업무 안내를 제공합니다.

## 칼럼 및 검색 구조

- `/columns`와 `/columns/<slug>`는 처음 내려오는 HTML에 목록·본문·제목·설명·canonical·OG·Article/Breadcrumb 정보를 포함합니다.
- `/sitemap.xml`은 발행된 전체 칼럼과 실제 수정일을 포함합니다. `/rss.xml`은 최신 50편의 RSS 2.0 전문이며 기존 `/columns/feed.xml`도 유지합니다.
- `/columns/<slug>/card.png`는 글별 한글 공유 이미지를 생성합니다. 본문 이미지의 대체 텍스트와 실제 발행·수정 날짜를 유지합니다.
- `.html` 주소를 기존 공식 사이트의 확장자 없는 주소로 영구 리디렉션합니다. 미발행·삭제된 글은 실제 404, HQ 장애는 503을 반환합니다.
- 공식 도메인의 정상 응답은 최대 60초 CDN 캐시를 사용합니다. 발행·수정·공개 종료 반영에 이 시간이 추가될 수 있습니다. HQ 자체 발행 처리 시간과 검색 엔진의 수집 시간은 별개입니다.
- AI 진원은 공식 도메인에서 기존 HQ 답변 서비스·기존 키·기존 사용 한도를 그대로 사용합니다. 시안 도메인이나 연결 장애 시 공개 자료 안내를 제공합니다. 새 키·결제·사용 한도 변경은 없습니다. 질문과 문맥은 이용 안내 확인 후 전송하며, 분야별 대화는 화면 메모리에서만 유지됩니다.
- 본문 사진은 현재 승인된 로컬 사진 4종만 허용합니다. 새 사진을 추가할 때는 `server/markdown.cjs`의 목록과 공개 자산을 함께 갱신합니다.

## 상담 신청 연결

Vercel 프로젝트에 `CONSULT_TELEGRAM_BOT_TOKEN`, `CONSULT_TELEGRAM_CHAT_ID`를 서버 전용 Secret으로 설정합니다. 기존 설정을 유지하며 토큰을 다시 발급하거나 이 저장소에 복사하지 않습니다.

`POST /api/consult`는 동일 출처, JSON 유형·크기, 연락처, 1~1,000자의 내용, 개인정보 동의를 서버에서 검증합니다. 운영 환경에서는 접수 내역과 발송 대기 건을 Redis에 함께 저장한 다음 텔레그램에 전송합니다. 저장 실패 시 성공으로 표시하지 않습니다. 저장 후 수신처의 성공 응답을 확인하지 못하면 화면에 전달 중으로 표시합니다. 전화번호·상담 내용·키를 서버 로그에 남기지 않습니다.

운영 배포 전 서버 전용 Redis REST 주소와 토큰을 설정합니다. `UPSTASH_REDIS_REST_URL`과 `UPSTASH_REDIS_REST_TOKEN` 또는 `KV_REST_API_URL`과 `KV_REST_API_TOKEN`을 한 쌍으로 사용합니다. 전용 키 공간과 EVAL 지원을 확인합니다. 운영에서 카운터 예약에 실패하면 알림을 보내지 않고 503을 반환합니다. 로컬 개발과 모의 테스트에서만 메모리 카운터를 사용합니다.

서버는 한국시간 자정을 기준으로 휴대폰 번호당 하루 10건, 접속 IP당 하루 30건으로 제한합니다. 두 값은 각각 식별값으로 변환합니다. 공용망에서는 여러 이용자가 IP 한도를 공유합니다. 네트워크 한도 메시지는 개인 접수 횟수를 표시하지 않으며, 사용자가 작성 중인 글을 유지합니다. 같은 IP에서 10분 동안 서로 다른 번호 5개 또는 대기·실패·중복 요청 합계 30회를 넘는 요청은 인스턴스에서 추가로 막습니다. 2분 이내 같은 번호와 내용은 중복 전송하지 않습니다. 접수 전에 자리를 확보하고 저장에 실패하면 반환합니다. 알림 재시도는 접수 횟수에 포함하지 않습니다.

신규 접수 시 번호를 한 번 더 확인하고, 저장에 성공한 문의에 3일 동안 사용할 비밀 조회코드를 발급합니다. 코드로 다른 브라우저에서도 문의를 조회하고 번호를 정정할 수 있습니다. 공용 기기에서는 확인 후 ‘이 기기에서 지우기’를 선택합니다. 브라우저에서 조회 권한을 지워도 사무실 접수와 서버 한도는 유지됩니다.

서버는 코드의 해시를 키로 사용하고 조회용 사본을 AES-256-GCM으로 암호화해 Redis에 저장합니다. 접수일부터 3일 후 만료되며 정정·조회해도 연장되지 않습니다. 같은 브라우저의 조회 권한은 암호화된 HttpOnly 쿠키에 최근 70건까지 보관합니다. 서버에서 봇 토큰으로부터 용도별 키를 파생하므로 토큰 변경 시 기존 내역에 접근할 수 없습니다. 코드, 쿠키, 요청·응답 본문은 기록하지 않습니다.

조회코드 입력과 정정 요청은 각각 IP당 10분에 30회까지, 정정은 문의당 10회까지 허용합니다. 번호 변경 시 기존 버전과 대조하고 새 번호를 저장합니다. 첫 전송이 확인되기 전이라면 최신 번호로 원문을 전송하고, 원래 알림의 메시지 번호가 있으면 답장으로 전달합니다.

운영 전용 CRON_SECRET을 설정합니다. 접수 직후 연결 장애가 발생하면 브라우저가 닫혀도 서버에서 15초, 60초, 120초씩 기다리며 재시도합니다. 이와 별도로 Vercel에서 매분 /api/consult-retry를 실행해 남은 대기 건을 확인합니다. 두 경로 모두 동일한 대기 시간과 잠금을 준수합니다. 요청 본문이나 쿼리로 발송 대상·내용을 지정할 수 없습니다. 전송 대기 자료는 암호화하며 성공 시 즉시 삭제하고, 늦어도 원래 접수 3일 후 만료됩니다. 접수별로 60초간 동시 실행을 막습니다. 15초부터 최대 한 시간까지 간격을 늘리고 Telegram이 지정하는 대기 시간을 준수합니다. 전송 직후 응답이 유실되면 같은 알림이 두 번 보일 수 있으므로 같은 접수번호는 한 건으로 처리합니다.

운영 로그에서 consult_notification_deferred 반복 여부와 /api/consult-retry의 HTTP 204 응답을 확인합니다. 401이면 예약 실행용 환경변수, 503이면 Redis 연결을 확인합니다. 봇 접근이 차단되거나 수신처 설정이 잘못된 경우 자동 재시도만으로 해결되지 않습니다. 로컬에서 Redis 연결 없이 테스트할 때는 즉시 전송 성공을 확인해야 접수 처리합니다.

미수임 신청 최대 30일 보관·삭제는 담당자의 운영 절차이며 자동삭제 기능을 구현했다는 의미가 아닙니다. `review/privacy.html`, `review/terms.html`은 로컬 검토안이며 배포하지 않습니다. 검토안의 업체 표기 삭제와 실제 처리 경로 변경은 별개입니다. 미확정 항목은 `docs/PRIVACY-REVIEW.md`에 남겨 둡니다.

## 배포 시 주의

이 저장소의 `main`을 GitHub에 push하면 연결된 Vercel 배포가 시작될 수 있습니다. **배포 승인 전에는 push하지 않습니다.** 커밋 전에 `git pull --ff-only`를 수행합니다. 공식 도메인 전환 시에는 [배포 점검표](docs/SEO-DEPLOYMENT.md)를 따릅니다.

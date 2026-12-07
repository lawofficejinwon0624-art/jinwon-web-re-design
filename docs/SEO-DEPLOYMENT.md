# SEO 운영 및 배포 점검표

검토일: 2026-12-08 (한국시간). 사용자 승인 후 공식 도메인을 리디자인 프로젝트에 연결했다. 아래는 이후 배포에도 사용하는 운영 점검표이며 실제 배포 확인 결과는 별도 배포 보고서에 기록한다.

## 운영 환경변수

| 변수 | 값 / 기준 |
| --- | --- |
| `SITE_URL` | `https://www.jinwonlaw.co.kr` (경로 없는 HTTPS origin) |
| `SITE_INDEXABLE` | 시안은 `false`. 공식 도메인 전환이 승인된 운영 환경만 `true` |
| `HQ_CONTENT_ORIGIN` | `https://jinwon-marketing-hq.vercel.app` |
| `NAVER_SITE_VERIFICATION` | 필요할 때 기존 소유확인 코드. 공개 메타 값이며 새 코드를 임의 생성하지 않음 |
| `GOOGLE_SITE_VERIFICATION` | 필요할 때 기존 소유확인 코드 |
| `CONSULT_TELEGRAM_BOT_TOKEN`, `CONSULT_TELEGRAM_CHAT_ID` | 이미 연결한 서버 전용 Secret 유지 |

`SITE_INDEXABLE=true`만으로 시안 도메인은 색인되지 않는다. 요청 호스트가 `SITE_URL`과 일치해야 HTML 메타와 X-Robots-Tag가 함께 색인을 허용한다. 소유확인용 기존 Naver/Google HTML 파일과 IndexNow 공개 키 파일은 `verification/`에서 복사한다. 확인 코드나 알림 키를 새로 만들 필요가 없다.

## 매일 칼럼 발행

1. HQ 또는 기존 승인된 작업 방식으로 원고·제목·요약·분야·slug·출처를 입력하고 승인·발행한다. 예약 글은 HQ가 실제 공개한 시점에 노출된다.
2. 발행한 `/columns/<slug>`에서 본문, 작성 주체, 실제 날짜, 이미지 설명과 출처를 확인한다. 새 글·수정·공개 종료에 홈페이지 재빌드는 필요 없다.
3. `/columns`, 홈 최신 3편, `/sitemap.xml`, `/rss.xml`에서 새 글을 확인한다. CDN 캐시로 최대 60초가 추가될 수 있다.
4. 글마다 첫 문단의 답변과 조건, 필요한 자료, 실제 근거, 후속 질문과 관련 칼럼을 검토한다. 지급·승소 보장, 없는 사례·검토자·판례, 날짜만 바꾸는 최신화는 넣지 않는다.
5. 기존 HQ의 IndexNow 발행 연동은 그대로 사용한다. 이 저장소는 공개 키 URL을 보존하며 새로운 인증 토큰·제출 API를 추가하지 않는다. Google 일반 칼럼에 Indexing API를 적용하지 않는다.

권장 요청 예: “진원 칼럼으로 [키워드 3개]. 각 1편씩 근거를 확인해 작성하고, SEO 메타·이미지 설명·관련 글·문답까지 반영한 뒤 발행 상태와 사이트맵/RSS를 확인해줘.” 실제 색인과 검색 노출 확인을 원하면 그 확인도 별도로 요청한다.

## 배포 직전과 직후

1. `git pull --ff-only` 후 변경을 검토·커밋한다. 사용자 배포 승인 전에는 push하지 않는다.
2. `npm ci --ignore-scripts`, `npm run build`, `npm test`, `npm run check:seo`, `node scripts/check-seo.mjs --live`, `npm audit`를 실행한다. Node.js 24를 사용한다.
3. 먼저 noindex 시안 배포에서 Vercel 함수 번들, 카드 PNG 한글 렌더링, 보안 헤더, 모바일 메뉴·폼, 새 글·수정·공개 종료를 확인한다. 로컬 검증은 Vercel 배포 성공을 대신하지 않는다.
4. 공식 도메인의 현재 프로젝트 연결과 기존 설정을 기록한 뒤 승인된 시점에 도메인을 전환하고 색인을 허용한다. 기존 공식 사이트를 먼저 삭제하지 않는다. 문제가 있으면 기존 프로젝트/배포로 도메인 연결을 복원한다.
5. 공식 주소의 `/`, `/columns`, 칼럼 24편, `/ai/traffic`, `/ai/industrial`, `/ai/insurance`의 200·canonical·본문·index 지시를 확인한다. 시안 주소는 계속 noindex여야 한다.
6. `/members`, `/consult`, `/location`은 해당 홈 섹션으로, `.html`은 같은 내용의 확장자 없는 경로로 이동한다. 사라진 칼럼을 홈으로 강제 이동시키지 않는다. 소유확인 파일은 리디렉션 없이 제공한다.
7. 네이버 서치어드바이저의 기존 사이트에 사이트맵·RSS를 확인/제출하고 URL 검사·수집 상태·검색 결과를 별도로 확인한다. Google Search Console의 사이트맵과 URL Inspection도 별도로 확인한다. 제출 성공과 실제 색인은 구분한다.

최종 공개 URL:

- https://www.jinwonlaw.co.kr/robots.txt
- https://www.jinwonlaw.co.kr/sitemap.xml
- https://www.jinwonlaw.co.kr/rss.xml
- 기존 RSS 호환: https://www.jinwonlaw.co.kr/columns/feed.xml

## 검증 범위와 운영상 남은 항목

- 2026-12-08 로컬 확인: 보안·동작 테스트 38개 통과, 공개 HQ 칼럼 24편의 HTML 및 XML 확인, 사이트맵 42 URL, RSS 24 item, 알려진 npm 취약점 0개. 이는 실제 검색 순위나 침해 가능성 0을 의미하지 않는다.
- SEO/GEO/AEO: 본문·출처·문답·작성 주체·실제 날짜·관련 링크를 검색 시스템이 읽을 수 있게 제공한다. 구조화 데이터만으로 Google/네이버 노출이나 AI 인용을 보장하지 않는다. FAQPage/QAPage, 별점, 검토자를 임의 추가하지 않는다.
- 칼럼 목록 분야 필터는 중복 조합 수집을 줄이기 위해 noindex, follow이며 기본 목록과 페이지별 목록은 self-canonical이다. 공개 분야 문답 3개는 독립 HTML로 유지한다.
- HQ 장애 시 칼럼·사이트맵·RSS는 503/Retry-After를 반환해 빈 정상 문서로 오인되지 않게 한다. 홈은 기존 시안 카드로 대체될 수 있다. 별도 가용성 SLA나 자동 장애 알림을 이번에 만들지는 않았다.
- API 입력 검증·크기 제한·CSP·소스 비공개·XSS/외부 리디렉션 방어를 적용했다. 상담 제한은 인스턴스별이며 분산 공격 방어는 별도 운영 설정이 필요하다.
- 큰 메인 영상은 데이터 절약/느린 연결/모션 감소 설정에서 사용자가 재생하기 전 로드하지 않는다. 실제 LCP/INP/CLS와 검색 성과는 공식 배포 후 측정해야 한다.
- 개인정보·약관 검토 페이지는 배포 대상에서 제외된다. 실제 처리 경로에 맞는 최종 고지와 30일 삭제 운영은 `PRIVACY-REVIEW.md`의 미확정 사항을 확인한다.
- SEO 스킬은 적용했으나 관리 Python 감사 환경의 doctor가 준비 미완료로 보고되었다. 이번 결과는 Node 기반 검증·실제 공개 HQ 응답·브라우저 확인에 근거한다. 별도 `$seo setup`은 자동 실행하지 않았다.

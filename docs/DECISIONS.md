---
title: 설계 결정 기록(ADR)
description: fastboard의 주요 설계 결정과 근거, 공식 문서 확인 결과
updated: 2026-12-20
tags: [adr, architecture, decisions]
---

# 설계 결정 기록 (ADR)

결정 과정: 안건별로 대안을 비교하고, 외부 규격(Play 정책·광고·TWA 등)은 공식 문서로 확인해 반영했다(§ 확인 출처).

| # | 결정 | 상태 |
|---|---|---|
| 001 | 정적 PWA(Astro SSG)를 proxy Nginx가 직접 서빙 | 채택 |
| 002 | Astro + Preact 아일랜드 | 채택 |
| 003 | 실시간 다인원 공유는 MVP 제외, 현장 기준 충족 시 시제품 | 채택 |
| 004 | 점수 항목은 JSON, 합산은 코드 | 채택 |
| 005 | 기기 로컬 저장, 저장 코드 한곳 집중, 1단계 되돌리기 | 채택 |
| 006 | 안드로이드 앱은 Capacitor (TWA 아님) | 채택 |
| 007 | 광고는 룰·세팅 하단에만, 점수 입력 화면 금지 | 채택 |
| 008 | 유료 도메인을 공개 전에 확보 | 채택 |
| 009 | 저작권: 자체 작성 요약·직접 촬영/도식만 사용 | 채택 |
| 010 | MVP 게임: 세븐 원더스 + 범용 라운드 점수표 | 채택(절충) |

---

## ADR-001 정적 PWA를 proxy Nginx가 직접 서빙

- **배경**: OCI Always Free E2.1.Micro 2대(각 1GB)를 dumpquiz가 사용 중. 춘천 리전은 ARM A1 불가라 추가 무료 인스턴스가 없다. 실측 가용 메모리는 proxy ~530MB, app ~480MB.
- **결정**: 빌드 산출물(HTML/JS/CSS)을 CI에서 만들어 proxy 서버 `/var/www/fastboard`에 올리고 Nginx가 정적 서빙한다. app 서버·DB는 쓰지 않는다.
- **근거**: 런타임 메모리 추가가 사실상 0이고, dumpquiz 장애 반경과 분리된다. OCI 보안 목록 변경이 필요 없다(80/443 이미 개방).
- **대가**: proxy 서버는 현재 SSH를 관리 IP만 허용하므로 CI 배포 전에 GitHub Actions IP 허용 장치를 proxy에도 설치해야 한다([DEPLOY.md](./DEPLOY.md)).

## ADR-002 Astro + Preact 아일랜드

- 가이드 페이지는 JS 0으로 사전 렌더해 SEO·Lighthouse에 유리하다. 점수표만 Preact 아일랜드로 하이드레이션한다.
- 측정값: 점수표 페이지 JS 합계 **gzip 약 15KB**(2026-12-20 빌드 기준).
- 같은 `dist/`를 Capacitor `webDir`로 재사용한다(ADR-006).
- Next static export는 이 규모에 과하고, SvelteKit도 가능하지만 콘텐츠 중심 사이트엔 Astro가 더 단순하다고 판단했다.

## ADR-003 실시간 공유는 MVP 제외

- **전제**: 한 사람이 한 휴대폰에 모두의 점수를 입력한다.
- **재검토 기준**: 카페 5팀을 관찰해 **"폰 전달 때문에 종이로 바꾸거나 입력을 포기한 팀"이 2팀 이상**이면 공유 시제품(QR + WebSocket 등)을 시험한다. 표본이 작으니 이 기준은 수요 추정이 아니라 시험을 시작할지 정하는 기준이다.
- Nginx 접근 로그는 캐시·오프라인 이용이 빠지므로 관심도를 보는 참고용으로만 쓴다. 완주 비콘은 보류한다.

## ADR-004 항목은 JSON, 합산은 코드

- 게임 데이터(`src/data/games/*.json`)에는 점수 항목(`categories`) 또는 라운드형(`rounds`)만 선언한다. 합계·순위·동점 처리는 `src/lib/score/engine.ts` 순수 함수가 맡는다.
- 계산식 엔진(DSL)·타이머·주사위 위젯은 보류한다. **두 번째 게임을 추가할 때 스키마를 바꿔야 하는지**를 범용성 검증 기준으로 삼는다.
- `lowerIsBetter`만 미리 둔다(골프형 점수 게임 대비, 비용 1줄).

## ADR-005 로컬 저장 · 1단계 되돌리기

- 진행 중인 판(현재 + 직전 시트)과 최근 10판 기록을 `localStorage`에 저장한다. 저장·복원 코드는 `src/lib/score/storage.ts` 한곳에만 둔다(`KV` 인터페이스로 Capacitor 저장소 주입 가능).
- 다단계 undo(이벤트 로그)는 수요가 확인되면 검토한다.
- 저장 실패(사생활 모드·용량 초과)는 화면에 경고한다. 브라우저 데이터를 삭제하면 기록도 사라진다고 안내한다.
- 계정·서버 동기화·익명 집계는 2차에서 재검토한다.

## ADR-006 안드로이드: Capacitor

- **결정**: TWA 대신 Capacitor(현재 v9)로 감싼다. 광고는 커뮤니티 플러그인 `@capacitor-community/admob`(9.x가 Capacitor 9 대상)을 쓴다.
- **근거**: TWA 안에서 AdMob 네이티브 광고가 가능한지는 공식 문서로 확인하지 못했다. Capacitor는 공식 Ads 가이드가 이 플러그인을 안내한다. 웹 번들을 앱에 포함하므로 오프라인 동작도 보장된다.
- **정책 리스크**: Play 스팸 정책은 "소유자 허가 없이 웹사이트를 웹뷰로 보여 주는 것이 주목적인 앱"과 "앱 고유 기능이 없는 정적 앱"을 금지한다. 자체 사이트라 앞의 조건엔 해당하지 않지만, 오프라인 점수표·화면 꺼짐 방지·로컬 기록 같은 앱 기능을 분명히 갖춰 심사한다.
- **순서**: 첫 점수표를 Capacitor로 시험 빌드하고, 비행기 모드에서 입력 → 앱 종료 → 재실행 후 복원되는지 확인한다. AdMob 도입 시점은 완주율·재사용률을 본 뒤 정한다(미결 쟁점).

## ADR-007 광고 위치

- 웹 AdSense와 앱 AdMob 모두 룰·세팅 페이지 하단에만 둔다. **점수 입력 화면에는 넣지 않는다**(오입력·이탈 방지).
- AdSense 신청은 도메인을 확보하고 색인·유입이 쌓인 뒤 한다. 광고를 넣기 전에 개인정보처리방침과 CSP를 갱신한다.

## ADR-008 유료 도메인

- sslip.io는 IP가 바뀌면 주소가 깨지고, 검색 주소를 고정할 수 없다. 공개·색인 전에 유료 도메인(연 1~2만원대)을 확보한다.
- AdSense가 자체 도메인을 요구한다는 공식 근거는 찾지 못했다. 공식 문서는 사이트 HTML 소스에 접근할 수 있는 소유자여야 한다고만 한다. 그래서 도메인은 주소 안정성과 신뢰도를 위해 확보한다.

## ADR-009 저작권·상표

- 박스아트, 룰북 사진·스캔, 룰북 문장은 쓰지 않는다. 룰 요약은 직접 쓴 문장으로 쓴다.
- 세팅 이미지는 자체 제작 이미지(직접 촬영·일러스트·도식)를 기본으로 하고, 실제 플레이 장면은 상업적 이용이 허용된 자유 라이선스 사진(CC0·CC BY·CC BY-SA)을 출처·라이선스 링크와 함께 쓴다(2026-12-20 변경). 광고를 붙일 예정이므로 비영리(NC) 라이선스는 쓰지 않는다.
- 구성물 이름은 이미지 안에 글자로 넣지 않고, 이미지 위에 동그라미·번호를 겹쳐 그린 뒤 번호 목록으로 보여 준다(`src/components/SetupFigure.astro`).
- 게임 이름은 텍스트로만 쓰고 "비공식 도우미" 문구를 모든 페이지 푸터에 둔다.
- 콘텐츠의 `reviewed: false`는 공식 룰북과 대조하기 전 초안이라는 뜻이며, 페이지에 안내문으로 표시된다. 작성 규칙은 [CONTENT_GUIDE.md](./CONTENT_GUIDE.md)에 있다.

## ADR-010 MVP 게임 범위 (절충)

- 검토안은 두 가지였다. "세븐 원더스 1종으로 시작하고 두 번째는 현장 관찰로 결정"과 "점수표 3종으로 시작"이다.
- **절충**: 세븐 원더스(항목 합산형)와 **범용 라운드 점수표**(어떤 게임에도 쓰는 누적형, 루미큐브류 대체)로 시작한다. 엔진 하나로 두 유형을 모두 검증하고, 세 번째 게임은 현장 관찰로 정한다(후보: 루미큐브 전용, 카탄 승점).

## ADR-011 전용 기록지(notes) 유형

- **배경**: 게임을 추가하면서 ADR-004의 범용성 기준을 점검했다. 카멜 업은 기존 `categories`로 표현된다. 디크립토는 점수를 합산하지 않고, 라운드별 단서·추측·정답과 토큰을 적는 노트 시트가 핵심이라 기존 두 유형으로 표현되지 않는다.
- **결정**: `scoring.type: 'notes'` + `template`을 추가한다. template마다 전용 순수 함수 모듈(`src/lib/notes/<template>.ts`)과 전용 컴포넌트를 둔다. 저장은 `storage.ts`의 `saveNotes`/`loadNotes`(키 `fastboard:v1:notes:{gameId}`)를 쓴다.
- **근거**: 점수 엔진에 게임별 분기를 넣지 않아 엔진이 단순하게 유지된다. 전용 기록지가 필요한 게임만 비용을 낸다.
- **대가**: 전용 기록지 게임은 template마다 코드가 늘어난다. 같은 모양의 기록지가 3개 이상 생기면 공통 컴포넌트로 묶을지 다시 검토한다.
- 디크립토 규칙(승패·동점·8라운드)은 공식 룰북(Le Scorpion Masqué 2019 영문판)으로 확인했고, `src/lib/notes/decrypto.ts` 테스트로 고정했다.
- 추가(2026-12-21): `skull-king` template. 스컬킹은 라운드마다 예측·획득·보너스로 점수를 계산해야 해서 `rounds`(점수 직접 입력)로는 종이 대체 효과가 작다. 계산은 `src/lib/notes/skull-king.ts`에 두고 테스트로 고정했다.
  - 점수 규칙 근거: Grandpa Beck's Games 공식 영문 룰북(©2012, 2021). 0 예측 점수는 라운드 번호가 아니라 그 라운드에 받은 카드 수 기준이라, 7~8인 장수 반복을 위해 라운드별 카드 수를 따로 저장한다.
  - 화면 이름: 점수를 내는 전용 기록지는 "점수표", 점수 없이 기록만 하는 기록지(디크립토)는 "노트 시트"로 부른다. 규칙은 `src/lib/sheet.ts` 한곳에 둔다.

---

## 확인 출처 (2026-12-20 확인)

| 항목 | 확인 내용 | 출처 |
|---|---|---|
| Play 웹뷰 정책 | 허가 없는 타 사이트 웹뷰 금지, 앱 고유 기능 없는 정적 앱 금지 | [Spam](https://support.google.com/googleplay/android-developer/answer/9899034) · [Functionality](https://support.google.com/googleplay/android-developer/answer/9898783) |
| Play 신규 개인 계정 | 2023-11-13 이후 생성된 개인 계정은 테스터 12명이 14일 연속 참여하는 비공개 테스트를 마쳐야 프로덕션 출시 가능 | [answer/14151465](https://support.google.com/googleplay/android-developer/answer/14151465) |
| TWA | `/.well-known/assetlinks.json` 필요, 자신이 소유한 사이트만 가능 | [Chrome TWA](https://developer.chrome.com/docs/android/trusted-web-activity) |
| TWA + AdMob | **확인 안 됨**(공식 문서 없음) | — |
| Capacitor | v9, Ads 가이드가 커뮤니티 AdMob 플러그인 안내 | [capacitorjs.com/docs/guides/ads](https://capacitorjs.com/docs/guides/ads) · [capacitor-community/admob](https://github.com/capacitor-community/admob) |
| AdSense | 사이트 HTML 소스에 접근할 수 있어야 함. 서브도메인 요건은 **확인 안 됨** | [answer/91205](https://support.google.com/adsense/answer/91205) |

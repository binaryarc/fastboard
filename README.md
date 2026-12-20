# fastboard

**보드게임카페에서 종이 없이, 빠르게 배우고 바로 시작하는 보드게임 도우미.**

종이 점수표·기록지를 휴대폰으로 대신하고, 게임별 세팅 방법과 진행 순서를 한 화면에서 보여 줍니다.
한 사람이 모두의 점수를 입력하면 합계와 순위가 자동으로 계산되고, Wi-Fi가 끊겨도 동작합니다.

[![CI](https://github.com/binaryarc/fastboard/actions/workflows/ci.yml/badge.svg)](https://github.com/binaryarc/fastboard/actions/workflows/ci.yml)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 게임별 점수표 | 항목 합산형(세븐 원더스, 카멜 업, 요트 다이스, 윙스팬, 티켓 투 라이드)과 라운드 누적형(루미큐브, 젝스님트·낮은 점수 승리). 종이 기록지 모양으로 입력, 합계·순위·동점 자동 계산 |
| 스컬킹 점수 계산기 | 예측(비드)·획득 트릭·보너스만 입력하면 라운드 점수와 누계를 자동 계산. 7~8인 장수 반복도 반영 |
| 게임 전용 노트 시트 | 디크립토: 라운드별 단서·추측·정답, 키워드별 단서 모음, 토큰과 승패 판정 |
| 범용 점수표 | 어떤 게임이든 라운드별 누적 점수 기록, 최대 12명 |
| 세팅·진행 가이드 | 구성물에 번호를 붙인 세팅 그림 → 세팅 순서 → 진행 순서 → 점수 계산 요령 |
| 예시 진행 보기 | 팝업 속 게임판에 동물 플레이어 4명이 둘러앉아 "다음 턴"을 누를 때마다 예시 게임이 한 단계씩 진행 |
| 게임 추천 | 인원·난이도·게임 시간을 고르면 맞는 게임과 조금 벗어나는 대안을 이유와 함께 추천 |
| 게임 목록 메뉴 | 모든 화면 상단에 고정된 메뉴에서 다른 게임의 가이드·점수표로 바로 이동 |
| 오프라인·자동 저장 | 새로고침하거나 앱을 다시 열어도 진행 중인 판이 복원됨. 최근 10판 기록 |
| 1단계 되돌리기 · 화면 꺼짐 방지 | 잘못 입력해도 바로 되돌리기, 게임 중 화면 유지(Wake Lock) |
| 개인정보 수집 없음 | 회원가입이 없고, 기록은 기기에만 저장 |

## 기술 스택과 선택 이유

| 영역 | 선택 | 이유 |
|---|---|---|
| 프레임워크 | Astro 7 (SSG) + Preact 아일랜드 | 가이드는 JS 0, 점수표만 하이드레이션 → 점수표 JS gzip 약 15KB |
| 테스트 | Vitest + Testing Library + happy-dom | 엔진·저장소·UI 상호작용 테스트 28개 |
| 호스팅 | OCI Always Free + Nginx 정적 서빙 | 1GB VM을 기존 서비스와 공유하지만 런타임 메모리를 거의 쓰지 않음 |
| CI/CD | GitHub Actions → rsync, 심볼릭 링크로 원자적 전환 | 무중단 배포, 롤백은 링크 교체 한 번 |
| 앱(예정) | Capacitor + AdMob | 같은 웹 빌드를 재사용하고 오프라인 번들 포함 |

## 아키텍처

```mermaid
flowchart LR
  JSON["게임 JSON"] --> Build["Astro SSG<br/>(GitHub Actions)"]
  Build -- rsync --> Nginx["OCI Nginx<br/>정적 서빙"]
  Phone["휴대폰 브라우저 / PWA"] -- HTTPS --> Nginx
  Phone --- LS[("localStorage")]
  Build -. 같은 dist/ .-> App["Capacitor 앱(예정)"]
```

자세한 내용: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## 시작하기

```bash
nvm use            # Node 24 (.nvmrc), Astro 7은 Node 22.23.4 이상 필요
npm install
npm run dev        # http://localhost:4321
npm test           # 단위·컴포넌트 테스트
npx astro check    # 타입 검사
SITE_URL=https://<도메인> npm run build   # dist/ 생성
```

## 게임 추가하기

`src/data/games/<slug>.json` 파일 하나를 추가하면 가이드와 점수표 페이지가 생성됩니다. 스키마는 빌드할 때 검증됩니다.
작성 규칙과 저작권 원칙은 [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md)를 참고하세요.

## 문서

| 문서 | 내용 |
|---|---|
| [DECISIONS.md](docs/DECISIONS.md) | 설계 결정(ADR)과 공식 문서 확인 출처 |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | 구성, 디렉터리, 데이터 모델, URL 설계 |
| [ROADMAP.md](docs/ROADMAP.md) | 단계별 범위와 다음 단계로 넘어가는 기준 |
| [DEPLOY.md](docs/DEPLOY.md) | OCI 배포 선행 작업·절차·롤백 |
| [SEO.md](docs/SEO.md) | 키워드 배치, 구조화 데이터, 측정 기준 |
| [ANDROID.md](docs/ANDROID.md) | Capacitor, Play 정책 요건 |
| [MONETIZATION.md](docs/MONETIZATION.md) | 광고 위치 규칙, 도입 체크리스트 |
| [CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md) | 게임 JSON 작성법, 저작권 규칙 |

## 고지

fastboard는 비공식 도우미입니다. 게임 이름과 상표는 각 권리자에게 있으며, 룰 요약은 자체 작성했습니다. 정확한 규칙은 각 게임의 공식 룰북을 따르세요.

## 라이선스

코드: [MIT](LICENSE)

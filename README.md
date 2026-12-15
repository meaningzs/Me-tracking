# Me-tracking · 나를 관찰하는 루틴

의지력 대신 **자기 관찰 → 현실 기준선 → 그대로 복제 → 작게 실행 → 적응**의 주간 루프로 지속 가능한 루틴을 만드는 PWA 프로토타입입니다.

## 핵심 원칙
- **비판단** — 성공률·스트릭·빨간 실패 표시 없음. 0회도 "쉬어갔어요"로 표현
- **과욕 방지** — 지난주보다 늘리면 거절 모달, 증량은 "늘리고 싶어서 죽을 것 같아요" 버튼을 꾹 눌러야만(+15%, 최소 +1)
- **감정 중심** — 모든 기록·완료·패스에 감정 태그 필수

## 단계별 기능
| 단계 | 구현 |
|---|---|
| STEP 1 관찰 (1주차) | 초간편 타임라인 로거, 감정 태그 필수, "해야 한다고 생각했던 일" 표시, 비판단 가드레일 문구, 최근 입력 칩 |
| STEP 2 파악 | 현실 기준선 리포트(해야 했던 일의 빈도·주 시간대), 감정-행동 매핑 |
| STEP 3 계획 | 원클릭 '지난주 그대로' 복제, 과부하 거절 모달 |
| STEP 4 실행 | 최우선 포커스 뷰(최대 3개, 시간대 우선), 딱 10초 타이머, 오늘은 패스, 실행 후 감정 기록 |
| STEP N 적응 | 미달 시 실제 해낸 만큼 자동 하향 + 상한선 잠금(Cap Lock), 지침·우울 신호 감지 시 한 칸 하향, 고성능 1주 제한 경고, 보상 보관함·의미부여 회고 카드 |

판정 로직은 `src/lib/analysis.ts`에 모여 있습니다.
- 달성: 모든 항목이 주간 목표 횟수 이상
- 고성능: 실제 완료 ≥ max(목표+2, 목표×1.3)
- 번아웃 신호: 주간 기록 3개 이상 중 지침·우울 비율 ≥ 35% 또는 6회 이상

## 프로토타입 도구
상단 `?` → **하루 뒤로 / 다음 주차 시작으로** 시간 이동, **샘플 관찰 주 채우기**, 초기화. 온보딩의 "샘플 1주 관찰 데이터로 둘러보기"로 바로 STEP 2부터 체험할 수 있습니다.

## 개발
```bash
npm install
npm run dev          # 개발 서버
npm test             # 분석 로직 테스트 (node:test)
npm run build        # PWA 빌드 → dist/ (manifest + service worker)
npm run build:single # 단일 HTML 파일 → dist-single/index.html
```

스택: React 19 · TypeScript · Vite · Tailwind CSS v4. 데이터는 LocalStorage(`me-tracking/v1`)에만 저장됩니다(로그인 없음).

## 기록 내보내기
`?`(내 기록·안내) → **기록 내보내기**: 표(CSV, 엑셀용 BOM 포함) · 일기(텍스트) · 전체 백업(JSON). 파일 저장이 막힌 환경(예: 임베드 미리보기)에서는 ‘복사’를 쓰세요.

## Supabase 동기화 (선택)
환경변수가 없으면 지금처럼 이 기기에만 저장하고, 있으면 로컬 우선 + 클라우드 동기화로 동작합니다.

1. Supabase 프로젝트에 `supabase/migrations/20261215000000_me_tracking_init.sql` 적용 (`supabase db push` 또는 SQL Editor에 붙여넣기)
2. Authentication → Providers(Sign In / Up)에서 **Anonymous sign-ins** 켜기 — 로그인 없이 바로 시작하기 위함
3. `.env.example`을 `.env`로 복사해 `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`(또는 `VITE_SUPABASE_ANON_KEY`) 입력 후 빌드
4. (다른 기기 연결) Authentication → URL Configuration에 앱 주소를 Site URL과 Redirect URL(`주소/**`)로 추가. 기본 메일 템플릿에는 링크만 있고 `{{ .Token }}` 코드가 없어서(템플릿 편집은 커스텀 SMTP 필요) 연결은 메일 링크로만 됩니다.

동작 방식
- 모든 기기는 익명 계정으로 시작 → `내 기록·안내`에서 이메일을 연결하면 다른 기기에서 같은 이메일로 불러올 수 있어요.
- 테이블: `me_profiles`, `me_logs`, `me_plans`, `me_rewards`, `me_reward_claims` — 모두 RLS로 `auth.uid() = user_id`만 접근.
- 편집 1.2초 뒤 업로드, 포커스·온라인 복귀·60초마다 내려받기. 행 단위 3-way 병합(`src/lib/sync/doc.ts`)이라 두 기기에서 오프라인으로 고친 내용이 서로 덮어쓰지 않아요. 프로토타입 시간 이동(`dayOffset`)은 기기별로만 저장돼요.

## 다음 단계
- 리마인드 푸시 알림
- PNG 아이콘 세트(iOS 설치 품질)

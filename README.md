# TripNote

여행별 일정과 준비물을 관리하는 Next.js + Supabase 초기 버전입니다.

## 시작하기

1. Node.js 20.9 이상을 준비합니다.
2. 의존성을 설치합니다: `npm install`
3. `.env.example`을 `.env.local`로 복사하고 Supabase 프로젝트 URL 및 anon key를 입력합니다.
4. Supabase SQL Editor 또는 CLI에서 `supabase/migrations`의 SQL을 파일명 순으로 적용합니다. 이미 초기 스키마와 주소 마이그레이션을 적용한 프로젝트는 목록 조회를 최적화하는 `202606120003_add_trip_item_list_metadata.sql`을 먼저 적용한 뒤 앱을 배포합니다. 기존 메모와 첨부 파일은 상세 화면에서 열 수 있습니다.
5. Supabase Auth의 이메일 가입을 활성화합니다. 가입 확인과 비밀번호 재설정 이메일을 위해 **Authentication → URL Configuration → Redirect URLs**에 실제 로컬 주소와 배포 주소의 `/auth/callback`을 각각 등록합니다. 예를 들어 로컬 주소가 `http://127.0.0.1:3000`이면 `http://127.0.0.1:3000/auth/callback`을 등록합니다.
6. `npm run dev`로 실행합니다.

## 현재 기능

- 이메일/비밀번호 가입 및 로그인, 로그아웃
- 이메일 링크를 통한 비밀번호 재설정과 로그인 후 비밀번호 변경
- 로그인 사용자별 여행 만들기, 조회, 수정, 삭제
- 여행별 준비 체크리스트, 장소와 날짜별 일정 관리
- 장소 주소를 입력해 개별 Google Maps 검색과 등록 순서 기준 경로 열기 (Maps Directions URL 사용, 별도 Google API 키 불필요)
- Supabase RLS를 통한 사용자 소유권 분리

## 배포

Vercel 프로젝트에 `NEXT_PUBLIC_SUPABASE_URL`과 `NEXT_PUBLIC_SUPABASE_ANON_KEY`를 환경 변수로 설정합니다. Supabase Auth URL Configuration의 Site URL과 Redirect URLs에도 배포 도메인을 추가합니다. `service_role` 키는 이 앱에 필요하지 않으며 브라우저나 Vercel 공개 환경 변수에 넣지 마세요.

초기 버전은 개인 여행만 지원합니다. 공유 편집은 추후 trip membership 테이블과 RLS 정책을 통해 추가할 수 있습니다.

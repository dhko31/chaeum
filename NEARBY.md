# 내 주변 매장 탐색

## 기능과 데이터 경계

- 홈의 **근처 카페 / 근처 편의점** 및 제품 찾기의 **내 주변 매장**에서 진입한다.
- 지역명/역 이름은 선택 입력이며, 검색 버튼 대신 외부 지도 링크를 눌러 검색한다. 해당 화면을 열기만 해서는 지도 요청이나 위치 권한 요청이 없다. 외부 지도에서 현재 위치 사용 여부를 결정할 수 있다.
- 카페는 기존 공식 메뉴가 있는 브랜드(스타벅스, 메가MGC커피, 컴포즈커피)를 연결한다. 편의점은 CU·GS25·세븐일레븐·이마트24를 지도 검색 키워드로 제공한다. 편의점 로고·매장 DB·제품 재고 DB를 추가하지 않았다.
- 매장 데이터와 제품 데이터는 별개다. 매장 브랜드는 상호 또는 분류를 보수적으로 일치시키고 브랜드의 기존 대표 메뉴로 연결한다. 일치하지 않는 카페는 직접 입력할 수 있다. 편의점에서 포장 음료 카탈로그를 열어도 특정 매장의 판매 여부가 확인된 것은 아니다.
- `#nearby/cafe`, `#nearby/store`, `#catalog/cafe/<브랜드>`, `#catalog/packaged`의 hash 주소를 쓴다. 제품 선택, 미리보기, 비교, 기록은 기존 기능을 사용한다. 매장 탐색만으로 기록이나 내 음료 목록을 수정하지 않는다.
- 위치 기반 검색은 선택 기능이다. 사용자 요청 시 약 100m 단위의 위치로 500m·1km·2km 중 하나를 검색한다. 거리 확인 가능한 결과 최대 15곳을 검색 중심 직선거리순으로 표시한다. 정확한 도보 거리나 가까운 모든 매장의 목록은 아니다. 지도 제공자의 조회 시각만 보여 주며 영업시간·실제 재고·가격은 미확인이다.
- 내장 지도 타일, 지도 SDK, 전국 매장 DB, 방문 이력, 실시간 영업시간 수집, 추천/순위(거리순 제외)는 추가하지 않는다.

## 기본 실행 (API 키 없음)

```sh
npm ci
npm run dev
```

기본적으로 외부 카카오맵·구글 지도 검색과 제품 연결만 제공한다. `VITE_NEARBY_API_URL`이 비어 있으면 앱 내부 위치 검색 버튼이 나타나지 않는다. 위치 검색에 실패하거나 결과가 없을 때도 지역명/브랜드 검색 링크를 쓸 수 있다.

## 선택: 앱 내부 거리순 검색 연결

별도 Cloudflare Workers용 예시 서버 `server/nearby/worker.js`가 포함되어 있지만 **배포되어 있지 않다**. 실제 활성화에는 운영자의 카카오 로컬 REST API 사용 설정, 키, 이용 한도·약관 확인 및 Worker 배포가 필요하다.

1. [카카오 로컬 API](https://developers.kakao.com/docs/ko/local/dev-guide)의 카테고리 검색 이용 조건, 쿼터 및 운영 목적에 대한 이용 가능 여부를 확인한다.
2. [Cloudflare Workers 요청 제한 설정](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)을 확인하고 `wrangler.jsonc`의 Worker 이름, 허용 origin 및 rate-limit namespace ID가 계정에서 적절한지 확인한다. 예시 origin은 GitHub Pages 주소 `https://dhko31.github.io`이다. 개발 시 로컬 origin을 명시적으로 추가한다.
3. 운영 승인을 받은 뒤 Worker 프로젝트에서 secret을 설정한다. 실제 키는 터미널 프롬프트에만 입력하고 저장소·브라우저·Vite 환경 변수에 넣지 않는다.

   ```sh
   cd server/nearby
   npx wrangler secret put KAKAO_REST_API_KEY --config wrangler.jsonc
   npx wrangler deploy --config wrangler.jsonc
   ```

4. 프로젝트 루트에서 `.env.example`을 `.env.local`로 복사하고, `VITE_NEARBY_API_URL`에 승인 후 실제 배포된 Worker의 HTTPS `/nearby` 주소만 적는다. 이 주소는 빌드에 포함되므로 비밀값을 포함해서는 안 된다. Vite 재시작/재빌드 후 버튼이 표시된다.

`POST /nearby`는 분류(cafe/store), 반경(500/1000/2000), 반올림한 위경도만 받는다. 서버는 입력을 검증하고 카카오 카테고리 CE7/CS2로 최대 15개를 요청한다. 반환값은 장소 ID, 이름, 주소, 분류, 거리만 사용한다. 임의 URL, HTML, 정확한 좌표, 카카오 응답 전체는 전달하지 않는다.

CORS는 명시적으로 허용한 origin만 허용하지만 인증이나 완전한 악용 방지 수단은 아니다. 예시 Worker는 Cloudflare의 IP별 요청 제한(6회/60초, Cloudflare 위치별)을 반드시 적용하고, 키나 제한 바인딩이 없으면 요청을 거절한다. 전체 서비스 쿼터/비용·악용에 대한 운영자 모니터링 및 제공자 정책 준수는 실제 공개 전 별도로 설정/검증해야 한다. 서버에서 선택 위치를 DB나 캐시에 기록하지 않으며, 요청 본문/좌표·키를 직접 로그로 출력하지 않는다. 인프라 및 지도 제공자의 보관 정책은 별개다.

## 확인

```sh
npm test
npm run lint
npm run test:render
npm run build
npm run test:release
```

자동 테스트는 브랜드 오인식·카탈로그 분리·URL 인코딩·위치 반올림·결과 검증·오류·CORS·API 키 분리·요청 제한·OCR 및 기존 기록 회귀를 확인한다. 실제 지도 API 응답, 운영 Worker, 브라우저 위치 허용/거절/취소 및 320·390px 화면은 배포 전 실제 기기에서 추가 확인한다.

외부 지도 URL 참고: [카카오 지도 웹 가이드](https://apis.map.kakao.com/web/guide/), [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started).

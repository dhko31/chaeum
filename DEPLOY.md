# 원본 소스와 GitHub Pages 분리

원본 소스코드와 GitHub Pages 배포 결과는 같은 브랜치에 섞지 않는다.

## 원칙

- 원본 소스는 `source` 브랜치에서 관리한다.
- 원격 `main`은 기존 GitHub Pages 배포본으로 유지한다.
- GitHub Pages에는 빌드 결과물만 올린다.
- 원격 `main`을 덮어쓰거나 강제 푸시하지 않는다.
- `source`를 원격 `main`에 병합하지 않는다.
- 원격 반영과 Pages 갱신은 승인 후에만 한다.

## 현재 구조

1. `source`: React/Vite 원본 소스. 기준 커밋은 `d31a350`이다.
2. 원격 `main`: 기존 GitHub Pages 배포 파일. 이 브랜치와 Pages 설정은 유지한다.
3. 이후 개발과 푸시는 `source`에서만 진행한다.

## 배포할 때

1. `source`에서 `npm run build`로 `dist`를 만든다.
2. 프로젝트 페이지(`/chaeum/`)와 로컬 실행 모두에서 자산이 맞게 Vite `base`는 상대 경로 `./`를 쓴다. 현재 앱은 `#home`, `#catalog` 같은 hash 주소를 쓰므로 Pages에서도 화면 이동이 가능하다.
3. 빌드 결과만 Pages에 올리고, 원본 소스 이력과 배포 이력을 한 브랜치에 섞지 않는다.

## 하지 않을 일

- 로컬 원본 이력을 원격 `main`에 푸시하지 않는다.
- 기존 GitHub Pages 이력과 원본 소스 이력이 다르면 강제 푸시로 맞추지 않는다.
- 승인 없이 Pages 웹사이트를 업데이트하지 않는다.
- `src/App.css`, `src/assets/` 같은 기본 템플릿 파일은 원본 소스에 넣지 않는다.

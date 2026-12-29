# 원본 소스와 GitHub Pages 분리

원본 소스코드와 GitHub Pages 배포 결과는 같은 이력으로 섞지 않는다.

## 원칙

- 원본 소스는 `main`에만 둔다.
- GitHub Pages에는 빌드 결과물만 올린다.
- Pages용 브랜치나 배포 커밋으로 `main`을 덮어쓰거나 강제 푸시하지 않는다.
- 원격 반영은 승인 후에만 한다.

## 권장 구조

1. `main`: React/Vite 원본 소스
2. `gh-pages` 또는 GitHub Actions 배포: `npm run build`로 만든 `dist`만 게시
3. 프로젝트 페이지로 배포할 때는 Vite `base`를 저장소 경로에 맞춘다. 현재 앱은 `#home`, `#catalog` 같은 hash 주소를 쓰므로 Pages에서도 화면 이동이 가능하다.

## 하지 않을 일

- `main`에 `dist`를 커밋해 소스와 배포본을 한 브랜치에 섞지 않는다.
- 기존 GitHub Pages 이력과 로컬 `main` 이력이 다르면 강제 푸시로 맞추지 않는다.
- 배포가 필요하면 원본 저장소와 Pages 게시를 별도 단계로 진행한다.

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // 프로젝트 Pages(/chaeum/)와 로컬 실행 모두에서 자산 경로가 맞게 상대 경로를 쓴다.
  base: './',
  plugins: [react()],
})

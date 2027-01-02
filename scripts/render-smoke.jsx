import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import App from '../src/App.jsx'
import NearbyScreen from '../src/NearbyScreen.jsx'
import { safeNearbyEndpoint } from '../src/nearbyShops.js'
import PreviewSheet from '../src/PreviewSheet.jsx'
import CompareScreen from '../src/CompareScreen.jsx'
import { PRODUCT_CATALOG, productToDrink } from '../src/productCatalog.js'
import { ENTRIES_KEY, DRINKS_KEY, PROFILE_KEY, dateKey } from '../src/chaeum_storage.js'
import { dailySummary, previewDailySummary } from '../src/chaeum_core.js'
import { normalizeDrink } from '../src/drinkModel.js'
import { normalizeProfile } from '../src/profile.js'

const profile = normalizeProfile({ proteinGoalG: 45, customLimitMg: 200, bedtimeMin: 0 })
const estimated = normalizeDrink({ id: 'example', name: '예시 음료', servingMl: 190, proteinG: 9, caffeineMg: 132, sugarG: 0, sample: true })
const user = normalizeDrink({ id: 'mine', name: '직접 등록', servingMl: 190, proteinG: 7, caffeineMg: null, sugarG: 1.8 })
const today = dateKey()
const entries = [
  { ...estimated, id: 'record', date: today, timeMin: 120 },
  { id: 'old', name: '구 버전 음료', date: today, timeMin: 300, proteinG: 3, caffeineMg: 0, sugarG: 0 },
]
const data = new Map([
  [ENTRIES_KEY, JSON.stringify(entries)],
  [DRINKS_KEY, JSON.stringify([estimated, user])],
  [PROFILE_KEY, JSON.stringify(profile)],
])
globalThis.localStorage = { getItem: (key) => data.get(key) ?? null, setItem: () => { throw new Error('unexpected write during rendering') } }
globalThis.window = { location: { hash: '#home' } }
const routes = [
  ['#home', '단카당', '마시기 전에, 단카당.', 'brand-lockup', 'brand-art', 'brand-bottles', 'brand/app-icon.png', '오늘 마신 것', '추정·예시', '출처 미확인', '근처 카페', '근처 편의점'],
  ['#catalog', '카페 메뉴', '내 주변 매장'],
  ['#nearby/cafe', '내 주변 매장', '가까운 카페 찾기', '메가MGC커피', '카카오맵'],
  ['#nearby/store', '가까운 편의점 찾기', 'CU', '포장 음료 전체 보기'],
  ['#catalog/cafe/' + encodeURIComponent('스타벅스'), '카페 메뉴', '스타벅스', '검색 결과 10개'],
  ['#catalog/packaged', '포장 음료', '판매 상품이나 재고를 확인한 목록은 아니에요'],
  ['#drinks', '내 음료', '직접 등록'],
  ['#settings', '설정', '200'],
  ['#scan', '촬영·선택'],
  ['#compare', '음료 비교', '출처 구성'],
  ['#recap', '나의 음료 리캡', '선택 기간 출처 구성'],
]
for (const [hash, ...labels] of routes) {
  window.location.hash = hash
  const html = renderToStaticMarkup(<App />)
  for (const label of labels) assert.ok(html.includes(label), `${hash} missing ${label}`)
  assert.doesNotMatch(html, /NaN|Infinity/)
  if (hash === '#catalog/packaged') assert.ok(!html.includes('스타벅스 카페 아메리카노'))
  if (hash === '#nearby/cafe') assert.equal(html.includes('현재 위치로 찾기'), Boolean(safeNearbyEndpoint(import.meta.env.VITE_NEARBY_API_URL)))
}
const connectedNearby = renderToStaticMarkup(<NearbyScreen type="cafe" apiEndpoint="https://example.test/nearby" />)
assert.ok(connectedNearby.includes('현재 위치로 찾기'))
assert.ok(connectedNearby.includes('약 100m 단위 위치'))
assert.ok(!connectedNearby.includes('검색 결과 0곳'))
const current = dailySummary(entries, profile)
const expected = previewDailySummary(entries, estimated, 0.5, profile)
const preview = renderToStaticMarkup(<PreviewSheet drink={estimated} portion={0.5} current={current} expected={expected}
  profile={profile} onPortion={() => {}} onCancel={() => {}} onConfirm={() => {}} />)
assert.ok(preview.includes('마신 뒤 예상 출처 구성'))
assert.ok(preview.includes('남은 양을 확정할 수 없습니다'))
assert.ok(preview.includes('198mg'))
assert.doesNotMatch(preview, /NaN|Infinity/)
const cafe = PRODUCT_CATALOG.find((item) => item.kind === 'cafe')
const packaged = PRODUCT_CATALOG.find((item) => item.category === 'protein')
const directCompare = renderToStaticMarkup(<CompareScreen drinks={[]} entries={entries} profile={profile}
  seed={{ catalogIds: [cafe.id, packaged.id] }} onRecord={() => { throw new Error('comparison must not record') }} />)
assert.ok(directCompare.includes(productToDrink(cafe).name))
assert.ok(directCompare.includes(productToDrink(packaged).name))
assert.ok(directCompare.includes('카탈로그 음료를 기록하면'))
assert.ok(directCompare.includes('같은 기준의 차이'))
const singleCandidate = renderToStaticMarkup(<CompareScreen drinks={[]} entries={entries} profile={profile}
  seed={{ catalogIds: [cafe.id] }} onRecord={() => { throw new Error('comparison must not record') }} />)
assert.ok(singleCandidate.includes('두 번째 음료를 골라 비교를 시작하세요.'))
assert.ok(!singleCandidate.includes('같은 기준의 차이'))
window.location.hash = '#home'
data.set(ENTRIES_KEY, JSON.stringify([entries[0], null, { ...entries[1], proteinG: -1 }]))
const recovery = renderToStaticMarkup(<App />)
assert.ok(recovery.includes('일부 저장값을 읽을 수 없어'))
assert.ok(recovery.includes('예시 음료'))
assert.doesNotMatch(recovery, /NaN|Infinity/)
console.log('11개 hash 화면 + 근처 매장 연결 유무 + 카탈로그 직접 비교 + 미리보기 + 손상 데이터 정적 렌더 테스트 통과')

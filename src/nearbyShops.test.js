import assert from 'node:assert/strict'
import { CAFE_BRANDS, PRODUCT_CATALOG, searchCatalog } from './productCatalog.js'
import {
  approximatePosition, catalogHash, catalogScopeFromHash, detectShopBrand, mapSearchLinks,
  nearbyTypeFromHash, normalizeShops, safeNearbyEndpoint, scopedCatalog, searchNearby, validateNearbyQuery,
} from './nearbyShops.js'

assert.equal(nearbyTypeFromHash('#nearby/store'), 'store')
assert.equal(nearbyTypeFromHash('#nearby/cafe'), 'cafe')
assert.equal(nearbyTypeFromHash('#catalog'), null)
assert.deepEqual(catalogScopeFromHash(catalogHash('cafe', '메가MGC커피'), CAFE_BRANDS), { kind: 'cafe', brand: '메가MGC커피' })
assert.deepEqual(catalogScopeFromHash('#catalog/cafe/%ZZ', CAFE_BRANDS), { kind: 'cafe', brand: '' })
assert.deepEqual(catalogScopeFromHash('#catalog/cafe/unknown', CAFE_BRANDS), { kind: 'cafe', brand: '' })
assert.equal(catalogScopeFromHash('#catalog/packaged', CAFE_BRANDS).kind, 'packaged')
const cafe = scopedCatalog(PRODUCT_CATALOG, 'cafe')
const packaged = scopedCatalog(PRODUCT_CATALOG, 'packaged')
assert.ok(cafe.length > 0 && packaged.length > 0)
assert.equal(cafe.length + packaged.length, PRODUCT_CATALOG.length)
assert.ok(cafe.every((p) => p.kind === 'cafe'))
assert.ok(packaged.every((p) => p.kind !== 'cafe'))
assert.ok(searchCatalog(cafe, { query: '스타벅스', category: 'cafe' }).every((p) => p.brand === '스타벅스'))

assert.equal(detectShopBrand({ name: '메가커피 서울역점' }, 'cafe', CAFE_BRANDS), '메가MGC커피')
assert.equal(detectShopBrand({ name: '스타벅스 역점' }, 'cafe', CAFE_BRANDS), '스타벅스')
assert.equal(detectShopBrand({ name: '카페 역점', categoryName: '음식점 > 카페 > 컴포즈커피' }, 'cafe', CAFE_BRANDS), '컴포즈커피')
assert.equal(detectShopBrand({ name: '스타벅스앞개인카페' }, 'cafe', CAFE_BRANDS), null)
assert.equal(detectShopBrand({ name: '스타벅스 역점', categoryName: '음식점 > 카페 > 컴포즈커피' }, 'cafe', CAFE_BRANDS), null)
assert.equal(detectShopBrand({ name: 'CU 역점' }, 'store', CAFE_BRANDS), 'CU')
assert.equal(detectShopBrand({ name: 'CUCO 카페' }, 'store', CAFE_BRANDS), null)
assert.equal(detectShopBrand({ name: '스타벅스 역점' }, 'store', CAFE_BRANDS), null)

const links = mapSearchLinks({ type: 'cafe', area: '서울역 & #', brand: '스타벅스' })
assert.equal(decodeURIComponent(new URL(links.kakao).pathname), '/link/search/서울역 & # 스타벅스')
assert.equal(new URL(links.google).searchParams.get('query'), '서울역 & # 스타벅스')
assert.equal(new URL(mapSearchLinks({ type: 'store' }).google).searchParams.get('query'), '근처 편의점')
assert.equal(safeNearbyEndpoint(''), null)
assert.equal(safeNearbyEndpoint('http://example.org/nearby'), null)
assert.equal(safeNearbyEndpoint('https://example.org/nearby?key=secret'), null)
assert.equal(safeNearbyEndpoint('https://user:pass@example.org/nearby'), null)
assert.equal(safeNearbyEndpoint('http://localhost:8787/nearby'), 'http://localhost:8787/nearby')
assert.deepEqual(approximatePosition({ latitude: 37.55555, longitude: 126.99951 }), { latitude: 37.556, longitude: 127 })
for (const latitude of [null, '', NaN, Infinity, 91]) assert.equal(approximatePosition({ latitude, longitude: 127 }), null)
assert.equal(validateNearbyQuery({ latitude: 37, longitude: 127, type: 'other', radius: 500 }), null)
assert.equal(validateNearbyQuery({ latitude: 37, longitude: 127, type: 'cafe', radius: 999999 }), null)
const rows = [
  { id: '2', name: '카페 B', distanceM: 420, address: 'B 주소', mapUrl: 'javascript:wrong' },
  { id: '1', name: '카페 A', distanceM: 100 },
  { id: '1', name: '중복', distanceM: 200 },
  { id: '3', name: '거리 미확인', distanceM: null },
  { id: '4', name: '반경 밖', distanceM: 501 },
  { id: '5', name: '잘못된 거리', distanceM: NaN },
  { id: 'bad', name: '가짜 ID', distanceM: 0 },
  { id: '6', name: '음수', distanceM: -5 },
  { id: '7', name: '', distanceM: 4 },
]
const normalized = normalizeShops(rows, 500)
assert.deepEqual(normalized.map((p) => p.id), ['1', '2'])
assert.equal(normalized[1].mapUrl, 'https://place.map.kakao.com/2')
assert.equal(normalizeShops(Array.from({ length: 30 }, (_, i) => ({ id: String(i + 1), name: '매장', distanceM: i })), 500).length, 15)

let requests = 0
const fetcher = async (url, options) => {
  requests++
  assert.equal(url, 'https://maps.example/nearby')
  assert.equal(options.method, 'POST')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.cache, 'no-store')
  assert.deepEqual(JSON.parse(options.body), { latitude: 37.556, longitude: 127, radius: 500, type: 'cafe' })
  assert.ok(!('Authorization' in options.headers))
  return new Response(JSON.stringify({ source: 'kakao', places: rows }))
}
const query = { latitude: 37.55555, longitude: 126.99951, type: 'cafe', radius: 500, userId: 'do-not-send' }
await assert.rejects(searchNearby('', query, { fetcher }))
assert.equal(requests, 0)
assert.deepEqual(await searchNearby('https://maps.example/nearby', query, { fetcher }), normalized)
assert.equal(requests, 1)
await assert.rejects(searchNearby('https://maps.example/nearby', query, { fetcher: async () => new Response('', { status: 429 }) }), /검색 요청/)
await assert.rejects(searchNearby('https://maps.example/nearby', query, { fetcher: async () => new Response(JSON.stringify({ places: [] })) }), /매장/)
console.log('근처 매장: 경로·브랜드·카탈로그·지도 검색·위치 최소화·API 응답 검증 통과')

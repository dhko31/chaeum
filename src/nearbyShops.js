// 매장 탐색 데이터는 영양정보·섭취 기록과 별개다. 위치나 매장 결과를 저장하지 않는다.
export const SHOP_TYPES = Object.freeze({ cafe: '카페', store: '편의점' })
export const SHOP_RADII = Object.freeze([500, 1000, 2000])
export const MAX_SHOPS = 15
export const KAKAO_CODES = Object.freeze({ cafe: 'CE7', store: 'CS2' })

export function isShopType(type) {
  return Object.hasOwn(SHOP_TYPES, type)
}

const CAFE_ALIASES = {
  '스타벅스': ['스타벅스', 'Starbucks'],
  '메가MGC커피': ['메가MGC커피', '메가커피', '메가엠지씨커피'],
  '컴포즈커피': ['컴포즈커피', 'Compose Coffee'],
}
const STORE_ALIASES = {
  CU: ['CU', '씨유'],
  GS25: ['GS25', '지에스25'],
  '세븐일레븐': ['세븐일레븐', '7-Eleven', '7ELEVEN'],
  '이마트24': ['이마트24', 'emart24'],
}

// 브랜드를 포함하는 상호가 아니라 정확한 분류 또는 상호의 접두어+경계를 확인한다.
function brandMatches(name, categoryName, alias) {
  const lower = (value) => String(value ?? '').trim().toLowerCase()
  const key = lower(alias)
  if (String(categoryName ?? '').split('>').some((part) => lower(part) === key)) return true
  const title = lower(name)
  if (title === key) return true
  return title.startsWith(key) && /^[\s(·-]/.test(title.slice(key.length))
}

export function detectShopBrand(shop, type, cafeBrands = []) {
  if (!isShopType(type)) return null
  const aliases = type === 'cafe' ? CAFE_ALIASES : STORE_ALIASES
  const brands = type === 'cafe' ? cafeBrands : Object.keys(aliases)
  const matched = brands.filter((brand) =>
    (aliases[brand] ?? [brand]).some((alias) => brandMatches(shop?.name, shop?.categoryName, alias)),
  )
  return matched.length === 1 ? matched[0] : null
}

export function nearbyTypeFromHash(hash) {
  if (hash === '#nearby/cafe') return 'cafe'
  if (hash === '#nearby/store') return 'store'
  return hash === '#nearby' ? 'cafe' : null
}

export function catalogHash(type, brand = null) {
  if (type === 'store') return '#catalog/packaged'
  if (type !== 'cafe') return '#catalog'
  return brand ? '#catalog/cafe/' + encodeURIComponent(brand) : '#catalog/cafe'
}

export function catalogScopeFromHash(hash, brands) {
  if (hash === '#catalog') return { kind: 'all', brand: '' }
  if (hash === '#catalog/packaged') return { kind: 'packaged', brand: '' }
  if (hash === '#catalog/cafe') return { kind: 'cafe', brand: '' }
  if (!hash.startsWith('#catalog/cafe/')) return null
  try {
    const brand = decodeURIComponent(hash.slice('#catalog/cafe/'.length))
    return { kind: 'cafe', brand: brands.includes(brand) ? brand : '' }
  } catch {
    return { kind: 'cafe', brand: '' }
  }
}

export function scopedCatalog(products, kind) {
  if (kind === 'cafe') return products.filter((item) => item.kind === 'cafe')
  if (kind === 'packaged') return products.filter((item) => item.kind !== 'cafe')
  return products
}

export function mapSearchLinks({ type, area = '', brand = '' }) {
  if (!isShopType(type)) return null
  const location = String(area).trim().slice(0, 80)
  const keyword = String(brand).trim().slice(0, 50) || SHOP_TYPES[type]
  const query = [location, keyword].filter(Boolean).join(' ')
  return {
    kakao: 'https://map.kakao.com/link/search/' + encodeURIComponent(query),
    google: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location ? query : '근처 ' + keyword),
  }
}

export function approximatePosition(coords) {
  const { latitude, longitude } = coords ?? {}
  if (typeof latitude !== 'number' || typeof longitude !== 'number'
    || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  // 불필요한 정밀 위치를 보내지 않는다. 약 100m 단위 검색 중심이며 정확한 사용자 위치가 아니다.
  return { latitude: Math.round(latitude * 1000) / 1000, longitude: Math.round(longitude * 1000) / 1000 }
}

export function safeNearbyEndpoint(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const url = new URL(value)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (!(url.protocol === 'https:' || (url.protocol === 'http:' && local))
      || url.username || url.password || url.search || url.hash) return null
    return url.href
  } catch {
    return null
  }
}

export function validateNearbyQuery(input) {
  if (!input || !isShopType(input.type) || !SHOP_RADII.includes(input.radius)) return null
  const position = approximatePosition(input)
  return position ? { ...position, radius: input.radius, type: input.type } : null
}

// 허용된 카카오 장소 ID로만 외부 링크를 만든다. 임의 응답 URL이나 HTML은 신뢰하지 않는다.
export function normalizeShops(rows, radius) {
  if (!Array.isArray(rows) || !SHOP_RADII.includes(radius)) return []
  const seen = new Set()
  const result = []
  for (const row of rows.slice(0, 50)) {
    const id = String(row?.id ?? '')
    const name = typeof row?.name === 'string' ? row.name.trim().slice(0, 120) : ''
    const distanceM = row?.distanceM
    if (!/^\d{1,20}$/.test(id) || !name || seen.has(id)
      || typeof distanceM !== 'number' || !Number.isFinite(distanceM)
      || distanceM < 0 || distanceM > radius) continue
    seen.add(id)
    result.push({
      id, name, distanceM,
      address: typeof row.address === 'string' ? row.address.trim().slice(0, 180) : '',
      categoryName: typeof row.categoryName === 'string' ? row.categoryName.trim().slice(0, 180) : '',
      mapUrl: 'https://place.map.kakao.com/' + id,
    })
  }
  return result.sort((a, b) => a.distanceM - b.distanceM).slice(0, MAX_SHOPS)
}

export async function searchNearby(endpoint, query, { signal, fetcher = globalThis.fetch } = {}) {
  const url = safeNearbyEndpoint(endpoint)
  const body = validateNearbyQuery(query)
  if (!url || !body) throw new Error('검색 설정 또는 위치를 확인해 주세요.')
  const response = await fetcher(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error(response.status === 429 ? '검색 요청이 많아요. 잠시 뒤 다시 시도해 주세요.' : '매장을 불러오지 못했어요. 지도 검색을 이용해 주세요.')
  const data = await response.json()
  if (data?.source !== 'kakao' || !Array.isArray(data.places)) throw new Error('매장 정보를 확인하지 못했어요.')
  return normalizeShops(data.places, body.radius)
}

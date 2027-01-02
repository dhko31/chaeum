// 선택형 Cloudflare Worker. 지도 API 키는 서버 secret으로만 주입한다.
import { KAKAO_CODES, MAX_SHOPS, normalizeShops, validateNearbyQuery } from '../../src/nearbyShops.js'

const KAKAO_URL = 'https://dapi.kakao.com/v2/local/search/category.json'

function json(payload, status, origin = '') {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
  }
  if (origin) headers['Access-Control-Allow-Origin'] = origin
  return new Response(JSON.stringify(payload), { status, headers })
}

const fail = (status, origin = '') => json({ error: 'nearby_unavailable' }, status, origin)

export async function handleNearby(request, env, fetcher = globalThis.fetch) {
  const origin = request.headers.get('Origin') ?? ''
  const allowed = String(env.ALLOWED_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean)
  // CORS는 브라우저 경계일 뿐 인증이 아니다. 별도의 요청 제한도 적용한다.
  if (!origin || !allowed.includes(origin)) return fail(403)
  if (new URL(request.url).pathname !== '/nearby') return fail(404, origin)
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '600',
        'Vary': 'Origin',
        'Cache-Control': 'no-store',
      },
    })
  }
  if (request.method !== 'POST') return fail(405, origin)
  if (!env.KAKAO_REST_API_KEY || !env.NEARBY_LIMITER?.limit) return fail(503, origin)
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') ?? '')) return fail(415, origin)
  try {
    // 요청 본문은 작게 제한한다. 쿼리·위치·API 키를 응답 오류나 로그에 쓰지 않는다.
    if (Number(request.headers.get('Content-Length')) > 1024) return fail(413, origin)
    const reader = request.body?.getReader()
    if (!reader) return fail(400, origin)
    const decoder = new TextDecoder()
    let total = 0
    let text = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > 1024) {
        await reader.cancel()
        return fail(413, origin)
      }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
    let query
    try { query = validateNearbyQuery(JSON.parse(text)) } catch { return fail(400, origin) }
    if (!query) return fail(400, origin)
    const ip = request.headers.get('CF-Connecting-IP')
    if (!ip) return fail(403, origin)
    const { success } = await env.NEARBY_LIMITER.limit({ key: ip })
    if (!success) return fail(429, origin)

    const url = new URL(KAKAO_URL)
    url.searchParams.set('category_group_code', KAKAO_CODES[query.type])
    url.searchParams.set('x', String(query.longitude))
    url.searchParams.set('y', String(query.latitude))
    url.searchParams.set('radius', String(query.radius))
    url.searchParams.set('sort', 'distance')
    url.searchParams.set('size', String(MAX_SHOPS))
    const response = await fetcher(url.href, {
      headers: { Authorization: 'KakaoAK ' + env.KAKAO_REST_API_KEY },
      signal: AbortSignal.timeout(6000),
      redirect: 'error',
      cache: 'no-store',
    })
    if (!response.ok) return fail(response.status === 429 ? 429 : 502, origin)
    const data = await response.json()
    if (!Array.isArray(data?.documents)) return fail(502, origin)
    const rows = data.documents.map((item) => ({
      id: item.id,
      name: item.place_name,
      address: item.road_address_name || item.address_name || '',
      distanceM: typeof item.distance === 'string' && /^\d+$/.test(item.distance) ? Number(item.distance) : null,
      categoryName: item.category_name,
    }))
    const places = normalizeShops(rows, query.radius).map(({ id, name, address, distanceM, categoryName }) =>
      ({ id, name, address, distanceM, categoryName }))
    return json({ source: 'kakao', places }, 200, origin)
  } catch {
    return fail(502, origin)
  }
}

export default { fetch: (request, env) => handleNearby(request, env) }

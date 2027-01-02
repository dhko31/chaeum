import assert from 'node:assert/strict'
import { handleNearby } from './worker.js'

const ORIGIN = 'https://dhko31.github.io'
const query = { type: 'store', radius: 500, latitude: 37.55555, longitude: 126.99951, extra: 'not forwarded' }
const env = { ALLOWED_ORIGINS: ORIGIN, KAKAO_REST_API_KEY: 'fake-test-key', NEARBY_LIMITER: { limit: async () => ({ success: true }) } }
const make = (body = JSON.stringify(query), options = {}) => new Request('https://worker.example/nearby', {
  method: 'POST',
  headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' },
  body,
  ...options,
})
let calls = 0
const fetched = async (url, options) => {
  calls++
  const u = new URL(url)
  assert.equal(u.origin + u.pathname, 'https://dapi.kakao.com/v2/local/search/category.json')
  assert.deepEqual(Object.fromEntries(u.searchParams), {
    category_group_code: 'CS2', x: '127', y: '37.556', radius: '500', sort: 'distance', size: '15',
  })
  assert.equal(options.headers.Authorization, 'KakaoAK fake-test-key')
  assert.equal(options.redirect, 'error')
  return Response.json({ documents: [
    { id: '123', place_name: 'CU 테스트점', road_address_name: '테스트로', distance: '420', category_name: '가정 테스트', place_url: 'https://evil.example/' },
    { id: '456', place_name: 'GS25 테스트점', distance: '20' },
    { id: '789', place_name: '거리 미확인', distance: '' },
    { id: '900', place_name: '반경 밖', distance: '501' },
  ] })
}
const res = await handleNearby(make(), env, fetched)
assert.equal(res.status, 200)
assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN)
assert.equal(res.headers.get('Cache-Control'), 'no-store')
const body = await res.json()
assert.equal(body.source, 'kakao')
assert.deepEqual(body.places.map((p) => p.id), ['456', '123'])
assert.doesNotMatch(JSON.stringify(body), /fake-test-key|evil\.example|37\.556|127|not forwarded/)
assert.equal(calls, 1)

const denied = await handleNearby(make(undefined, { headers: { Origin: 'https://evil.example' } }), env, fetched)
assert.equal(denied.status, 403)
assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null)
assert.equal((await handleNearby(make(), { ...env, KAKAO_REST_API_KEY: '' }, fetched)).status, 503)
assert.equal((await handleNearby(make(), { ...env, NEARBY_LIMITER: null }, fetched)).status, 503)
assert.equal((await handleNearby(make(), { ...env, NEARBY_LIMITER: { limit: async () => ({ success: false }) } }, fetched)).status, 429)
assert.equal((await handleNearby(make('{'), env, fetched)).status, 400)
assert.equal((await handleNearby(make(JSON.stringify({ ...query, radius: 10_000 })), env, fetched)).status, 400)
assert.equal((await handleNearby(make('x'.repeat(1025)), env, fetched)).status, 413)
assert.equal((await handleNearby(make(undefined, { headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' } }), env, fetched)).status, 415)
const preflight = await handleNearby(new Request('https://worker.example/nearby', { method: 'OPTIONS', headers: { Origin: ORIGIN } }), env, fetched)
assert.equal(preflight.status, 204)
assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS')
assert.equal(calls, 1)
assert.equal((await handleNearby(make(), env, async () => new Response('', { status: 429 }))).status, 429)
assert.equal((await handleNearby(make(), env, async () => Response.json({ unexpected: true }))).status, 502)
console.log('매장 API: 허용 Origin·입력·요청 제한·키 보안·오류 응답 검증 통과')

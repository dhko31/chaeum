import { useEffect, useRef, useState } from 'react'
import { CAFE_BRANDS, PRODUCT_CATALOG } from './productCatalog.js'
import {
  SHOP_TYPES, SHOP_RADII, approximatePosition, catalogHash, detectShopBrand,
  mapSearchLinks, safeNearbyEndpoint, searchNearby,
} from './nearbyShops.js'

const endpoint = safeNearbyEndpoint(import.meta.env.VITE_NEARBY_API_URL)
const BRANDS = { cafe: CAFE_BRANDS, store: ['CU', 'GS25', '세븐일레븐', '이마트24'] }

function MapLinks({ type, area, brand }) {
  const links = mapSearchLinks({ type, area, brand })
  return (
    <div className="nearby-map-links">
      <a href={links.kakao} target="_blank" rel="noopener noreferrer" className="nearby-link">카카오맵 ↗</a>
      <a href={links.google} target="_blank" rel="noopener noreferrer" className="nearby-link">구글 지도 ↗</a>
    </div>
  )
}

function StoreRow({ shop, type }) {
  const brand = detectShopBrand(shop, type, CAFE_BRANDS)
  const count = type === 'cafe' && brand
    ? PRODUCT_CATALOG.filter((item) => item.kind === 'cafe' && item.brand === brand).length : 0
  return (
    <li className="nearby-store">
      <div className="nearby-store-top">
        <div className="nearby-store-text">
          <strong>{shop.name}</strong>
          {shop.address && <span className="note">{shop.address}</span>}
          <span className="note">영업시간 미확인</span>
        </div>
        <span className="nearby-distance">약 {Math.round(shop.distanceM)}m</span>
      </div>
      <div className="nearby-store-actions">
        <a href={shop.mapUrl} target="_blank" rel="noopener noreferrer" className="nearby-link">매장 지도 ↗</a>
        {type === 'store' ? (
          <a className="nearby-link strong" href={catalogHash(type)}>포장 음료 찾아보기</a>
        ) : count ? (
          <a className="nearby-link strong" href={catalogHash(type, brand)}>공식 메뉴 {count}개</a>
        ) : (
          <a className="nearby-link strong" href="#drinks">음료 직접 입력</a>
        )}
      </div>
    </li>
  )
}

export default function NearbyScreen({ type, apiEndpoint = endpoint }) {
  const [area, setArea] = useState('')
  const [radius, setRadius] = useState(500)
  const [result, setResult] = useState(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const pending = useRef(null)
  const canSearch = Boolean(safeNearbyEndpoint(apiEndpoint))

  useEffect(() => () => { pending.current?.abort() }, [])

  function cancelSearch() {
    pending.current?.abort()
    pending.current = null
    setStatus('idle')
    setError('')
    setResult(null)
  }

  async function locate() {
    cancelSearch()
    const controller = new AbortController()
    pending.current = controller
    setStatus('locating')
    try {
      if (!globalThis.navigator?.geolocation) throw new Error('이 브라우저에서 위치를 사용할 수 없어요.')
      // 권한 요청은 사용자가 버튼을 눌렀을 때만 한다.
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false, maximumAge: 0, timeout: 10_000,
        })
      })
      if (controller.signal.aborted) return
      const coords = approximatePosition(position.coords)
      if (!coords) throw new Error('현재 위치를 확인할 수 없어요.')
      setStatus('loading')
      const timer = setTimeout(() => controller.abort('timeout'), 8000)
      try {
        const places = await searchNearby(apiEndpoint, { ...coords, type, radius }, { signal: controller.signal })
        controller.signal.throwIfAborted()
        setResult({ places, searchedAt: new Date().toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }) })
        setStatus('done')
      } finally {
        clearTimeout(timer)
      }
    } catch (err) {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
      setStatus('error')
      setError(controller.signal.reason === 'timeout'
        ? '검색 시간이 초과됐어요. 아래 지도 검색으로도 찾을 수 있어요.'
        : err?.code === 1 ? '위치 권한을 허용하지 않았어요. 지역을 입력하고 지도에서 검색할 수 있어요.'
          : err?.code === 2 || err?.code === 3 ? '현재 위치를 확인하지 못했어요. 지도 검색을 이용해 주세요.'
            : err instanceof Error && (err.message.includes('매장') || err.message.includes('검색 요청')) ? err.message
              : '검색을 완료하지 못했어요. 지역을 입력하고 지도에서 검색해 주세요.')
    } finally {
      if (pending.current === controller) pending.current = null
    }
  }

  const busy = status === 'locating' || status === 'loading'
  return (
    <main className="app nearby-page">
      <header>
        <a className="back" href="#home">‹ 홈</a>
        <h1>내 주변 매장</h1>
        <p className="note nearby-subtitle">마실 곳을 찾고, 마시기 전에 성분을 비교해요.</p>
      </header>
      <nav className="nearby-switch" aria-label="매장 종류">
        {Object.entries(SHOP_TYPES).map(([id, label]) => (
          <a key={id} className={type === id ? 'nearby-type active' : 'nearby-type'}
            aria-current={type === id ? 'page' : undefined} href={'#nearby/' + id}>{label}</a>
        ))}
      </nav>

      <section className="card nearby-search" aria-busy={busy}>
        <h2>가까운 {SHOP_TYPES[type]} 찾기</h2>
        {canSearch ? (
          <>
            <p className="note">검색 중심은 약 100m 단위 위치입니다. 검색할 때만 지도 제공자에게 전달하며 단카당은 위치 이력을 저장하지 않아요.</p>
            <div className="nearby-radii" role="group" aria-label="검색 반경">
              {SHOP_RADII.map((value) => (
                <button key={value} type="button" className={radius === value ? 'portion active' : 'portion'}
                  aria-pressed={radius === value} onClick={() => { cancelSearch(); setRadius(value) }}>
                  {value < 1000 ? value + 'm' : value / 1000 + 'km'}
                </button>
              ))}
            </div>
            <button type="button" className="primary" disabled={busy} onClick={locate}>
              {status === 'locating' ? '위치 확인 중…' : status === 'loading' ? '매장 검색 중…' : '현재 위치로 찾기'}
            </button>
            {busy && <button type="button" className="plain" onClick={cancelSearch}>검색 취소</button>}
            {status === 'error' && <p className="alert" role="alert">{error}</p>}
          </>
        ) : <p className="note">지도 앱에서 주변 매장을 검색할 수 있어요. 앱 내부 거리순 검색은 지도 서비스 연결 후 사용할 수 있습니다.</p>}

        <label className="compare-select">지역 또는 역 이름 (선택)
          <input type="text" value={area} onChange={(e) => setArea(e.target.value)} maxLength={80}
            placeholder="예: 서울역, 강남역" autoComplete="off" />
        </label>
        <MapLinks type={type} area={area} />
        <p className="note">지역을 비우면 지도 앱의 검색 설정을 따릅니다. 외부 지도에서 현재 위치를 사용할 수 있어요.</p>
      </section>

      {result && (
        <section className="card" aria-label="주변 검색 결과">
          <div className="row">
            <h2>검색 결과 {result.places.length}곳</h2>
            <button type="button" className="plain nearby-clear" onClick={cancelSearch}>결과 지우기</button>
          </div>
          <p className="note">카카오 로컬 · {result.searchedAt} 조회 · 검색 중심 직선거리순 (거리 확인 가능한 최대 15곳). 실제 도보 거리와 다를 수 있어요.</p>
          {result.places.length === 0 ? (
            <p className="note" role="status">이 반경에서 확인된 매장이 없어요. 반경을 넓히거나 지도 앱에서 찾아보세요.</p>
          ) : (
            <ul className="nearby-store-list">
              {result.places.map((shop) => <StoreRow key={shop.id} shop={shop} type={type} />)}
            </ul>
          )}
          <p className="note">매장 정보는 지도 제공자의 검색 결과입니다. 영업 여부, 판매 메뉴나 재고는 매장에서 확인해 주세요.</p>
        </section>
      )}

      <section className="card">
        <div className="row"><h2>{type === 'cafe' ? '등록된 카페 브랜드' : '편의점 브랜드'}</h2></div>
        <p className="note">{type === 'cafe' ? '대표 메뉴의 공식 영양정보와 지도 검색을 연결했어요. 매장별 메뉴는 다를 수 있어요.' : '브랜드별 매장을 지도에서 찾아보세요. 단카당의 포장 음료 정보와 매장별 재고는 별개입니다.'}</p>
        <ul className="nearby-brand-list">
          {BRANDS[type].map((brand) => (
            <li className="nearby-brand" key={brand}>
              <strong>{brand}</strong>
              <div className="nearby-brand-actions">
                {type === 'cafe' && <a className="nearby-link strong" href={catalogHash(type, brand)}>등록 메뉴</a>}
                <MapLinks type={type} area={area} brand={brand} />
              </div>
            </li>
          ))}
        </ul>
        <a className="nearby-link strong" href={catalogHash(type)}>
          {type === 'cafe' ? '카페 메뉴 전체 보기 →' : '포장 음료 전체 보기 →'}
        </a>
      </section>

      <section className="card">
        <h2>등록되지 않은 음료인가요?</h2>
        <div className="nearby-map-links">
          <a className="nearby-link" href="#scan">라벨 스캔</a>
          <a className="nearby-link" href="#drinks">직접 입력</a>
        </div>
      </section>
    </main>
  )
}

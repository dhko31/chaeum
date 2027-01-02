import { useMemo, useState } from 'react'
import {
  CAFE_BRANDS, CATALOG_CATEGORIES, CATALOG_RESEARCH, CATEGORY_LABELS, PRODUCT_CATALOG, addCatalogDrink, catalogMetaText, findCatalogDrink, productToDrink, searchCatalog,
} from './productCatalog.js'
import { scopedCatalog } from './nearbyShops.js'
import { toggleCompareProduct } from './compareCatalog.js'
import { NutrientChips, ProductDetails } from './NutrientViz.jsx'

// 한 번에 보여 줄 제품 수. 나머지는 '더 보기'로 이어서 본다.
const PAGE_SIZE = 10

export default function CatalogScreen({ drinks, onAdd, onPreview, onCompare, scope = { kind: 'all', brand: '' } }) {
  const [query, setQuery] = useState(scope.brand || '')
  const [category, setCategory] = useState(scope.kind === 'cafe' ? 'cafe' : 'all')
  const [message, setMessage] = useState(null)
  const [shown, setShown] = useState(PAGE_SIZE)
  const [compareIds, setCompareIds] = useState([])
  const selected = compareIds.map((id) => PRODUCT_CATALOG.find((item) => item.id === id)).filter(Boolean)
  const products = useMemo(() => scopedCatalog(PRODUCT_CATALOG, scope.kind), [scope.kind])
  const filters = CATALOG_CATEGORIES.filter((id) => products.some((item) => item.category === id))
  const results = useMemo(
    () => searchCatalog(products, { query, category }),
    [products, query, category],
  )

  function search(text) {
    setQuery(text)
    setShown(PAGE_SIZE)
    setMessage(null)
  }

  // 카페 브랜드 버튼으로 채운 검색어는 분류를 바꿀 때 비운다. 직접 적은 검색어는 그대로 둔다.
  function chooseCategory(id) {
    setCategory(id)
    search(CAFE_BRANDS.includes(query) ? '' : query)
  }

  function add(item) {
    const result = addCatalogDrink(drinks, item)
    if (!result.added) {
      setMessage({ error: true, text: `'${item.name}${item.version ? ` ${item.version}` : ''}'은(는) 이미 내 음료에 있어요.` })
      return
    }
    onAdd(result.drinks)
    setMessage({ text: `'${item.name}${item.version ? ` ${item.version}` : ''}'을(를) 내 음료에 넣었어요.` })
  }

  return (
    <main className={compareIds.length ? "app catalog-has-selection" : "app"}>
      <header>
        <a className="back" href={scope.kind === 'all' ? '#drinks' : scope.kind === 'cafe' ? '#nearby/cafe' : '#nearby/store'}>
          {scope.kind === 'all' ? '‹ 내 음료' : '‹ 내 주변 매장'}
        </a>
        <div className="row">
          <h1>{scope.kind === 'cafe' ? '카페 메뉴' : scope.kind === 'packaged' ? '포장 음료' : '제품 찾기'}</h1>
          <a href={scope.kind === 'all' ? '#nearby' : '#catalog'}>{scope.kind === 'all' ? '내 주변 매장 ›' : '전체 제품 ›'}</a>
        </div>
      </header>

      <section className="card">
        {scope.kind !== 'all' && <p className="nearby-catalog-note">
          {scope.kind === 'cafe' ? '등록된 브랜드 대표 메뉴입니다. 매장별 판매 메뉴는 확인하지 않았어요.'
            : '등록된 포장 음료입니다. 특정 편의점의 판매 상품이나 재고를 확인한 목록은 아니에요.'}
        </p>}
        <p className="note">공식 제조사 정보로 확인한 제품만 보여 줍니다. 확인하지 못한 성분은 미입력으로 둡니다. 카페 컵용량은 액체 제공량으로 바꾸지 않습니다. 기존 예시 음료와는 따로 관리합니다.</p>
        <p className="note">내 음료에 추가하지 않고도 제품을 두 개까지 골라 비교할 수 있어요.</p>
        <label className="compare-select">제품명 또는 브랜드
          <input value={query} onChange={(e) => search(e.target.value)}
            placeholder="예: 매일두유, 스타벅스, 메가MGC커피" />
        </label>
        <div className="catalog-filters" role="group" aria-label="제품 분류">
          {scope.kind !== 'cafe' && <button type="button" className={category === 'all' ? 'portion active' : 'portion'}
            aria-pressed={category === 'all'} onClick={() => chooseCategory('all')}>전체</button>}
          {scope.kind !== 'packaged' && <button type="button" className={category === 'cafe' ? 'portion active' : 'portion'}
            aria-pressed={category === 'cafe'} onClick={() => chooseCategory('cafe')}>카페 메뉴</button>}
          {scope.kind !== 'cafe' && filters.map((id) => (
            <button key={id} type="button" className={category === id ? 'portion active' : 'portion'}
              aria-pressed={category === id} onClick={() => chooseCategory(id)}>
              {CATEGORY_LABELS[id]}
            </button>
          ))}
        </div>
        {category === 'cafe' && (
          <div className="catalog-filters" role="group" aria-label="카페 브랜드">
            {CAFE_BRANDS.map((brand) => (
              <button key={brand} type="button" className={query === brand ? 'portion active' : 'portion'}
                aria-pressed={query === brand} onClick={() => search(query === brand ? '' : brand)}>
                {brand}
              </button>
            ))}
          </div>
        )}
        {message && <p className={message.error ? 'alert over' : 'alert ok'} role="status">{message.text}</p>}
      </section>

      <section className="card">
        <h2>검색 결과 {results.length}개</h2>
        {results.length === 0 && (
          <p className="note">
            조건에 맞는 제품이 없어요. <a href="#scan">라벨을 찍거나</a> <a href="#drinks">직접 적어서</a> 추가할 수 있어요.
          </p>
        )}
        <ul className="catalog-list">
          {results.slice(0, shown).map((item) => {
            const drink = productToDrink(item)
            const added = Boolean(findCatalogDrink(drinks, item))
            const picked = compareIds.includes(item.id)
            return (
              <li key={item.id} className={picked ? "catalog-item compare-picked" : "catalog-item"}>
                <div className="what">
                  <strong>{item.kind === 'cafe' && item.version ? `${item.name} · ${item.version}` : item.name}</strong>
                  <span className="catalog-meta">{catalogMetaText(item)}</span>
                  <NutrientChips drink={drink} />
                  <ProductDetails drink={drink} source={item.source} />
                </div>
                <div className="catalog-actions">
                  <button type="button" className="plain" onClick={() => onPreview(drink)}>미리보기</button>
                  <button type="button" className={picked ? "portion active catalog-pick" : "portion catalog-pick"}
                    aria-pressed={picked} aria-label={`${drink.name} 비교 ${picked ? '해제' : '선택'}`}
                    disabled={!picked && compareIds.length >= 2}
                    onClick={() => setCompareIds((ids) => toggleCompareProduct(ids, item.id))}>
                    {picked ? '선택됨' : '비교에 담기'}
                  </button>
                  {added ? (
                    <span className="note">이미 등록됨</span>
                  ) : (
                    <button type="button" className="primary catalog-add" onClick={() => add(item)}>내 음료에 추가</button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        {results.length > shown && (
          <button type="button" className="portion catalog-more" onClick={() => setShown(shown + PAGE_SIZE)}>
            더 보기 · {results.length - shown}개 남음
          </button>
        )}
      </section>

      <details className="card catalog-research">
        <summary>아직 확인하지 못한 제품과 성분 {CATALOG_RESEARCH.length}건</summary>
        <p className="note">공식 자료를 확인하지 못한 제품과 성분은 추정값으로 채우지 않고 여기에 남겨 둡니다.</p>
        <ul className="catalog-list">
          {CATALOG_RESEARCH.map((row) => (
            <li key={`${row.brand}-${row.item}`} className="catalog-item">
              <strong>{row.brand} · {row.item}</strong>
              <span className="catalog-meta">{row.reason}</span>
            </li>
          ))}
        </ul>
      </details>
      {selected.length > 0 && (
        <section className="catalog-compare-tray" aria-label="비교할 제품">
          <div className="row">
            <strong>비교 {selected.length}/2</strong>
            <button type="button" className="plain catalog-clear" onClick={() => setCompareIds([])}>선택 해제</button>
          </div>
          <div className="catalog-selected">
            {selected.map((item) => (
              <button key={item.id} type="button" className="catalog-selected-item"
                aria-label={`${productToDrink(item).name} 비교 해제`}
                onClick={() => setCompareIds((ids) => toggleCompareProduct(ids, item.id))}>
                {productToDrink(item).name} ×
              </button>
            ))}
          </div>
          <button type="button" className="primary" onClick={() => onCompare(compareIds)}>
            {selected.length === 2 ? '두 제품 비교하기' : '비교 화면에서 상대 고르기'}
          </button>
        </section>
      )}
    </main>
  )
}

import { useMemo, useState } from 'react'
import { DRINK_CATEGORIES } from './chaeum_core.js'
import {
  CAFE_BRANDS, CATALOG_RESEARCH, CATEGORY_LABELS, PRODUCT_CATALOG, addCatalogDrink, catalogMetaText, findCatalogDrink, productToDrink, searchCatalog,
} from './productCatalog.js'
import { NutrientChips, ProductDetails } from './NutrientViz.jsx'

export default function CatalogScreen({ drinks, onAdd, onPreview }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [message, setMessage] = useState(null)
  const results = useMemo(
    () => searchCatalog(PRODUCT_CATALOG, { query, category }),
    [query, category],
  )

  // 카페 브랜드 버튼으로 채운 검색어는 분류를 바꿀 때 비운다. 직접 적은 검색어는 그대로 둔다.
  function chooseCategory(id) {
    setCategory(id)
    if (CAFE_BRANDS.includes(query)) setQuery('')
    setMessage(null)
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
    <main className="app">
      <header>
        <a className="back" href="#drinks">‹ 내 음료</a>
        <h1>제품 찾기</h1>
      </header>

      <section className="card">
        <p className="note">공식 제조사 정보로 확인한 제품만 보여 줍니다. 확인하지 못한 성분은 미입력으로 둡니다. 카페 컵용량은 액체 제공량으로 바꾸지 않습니다. 기존 예시 음료와는 따로 관리합니다.</p>
        <label className="compare-select">제품명 또는 브랜드
          <input value={query} onChange={(e) => { setQuery(e.target.value); setMessage(null) }}
            placeholder="예: 매일두유, 스타벅스, 메가MGC커피" />
        </label>
        <div className="catalog-filters" role="group" aria-label="제품 분류">
          <button type="button" className={category === 'all' ? 'portion active' : 'portion'}
            aria-pressed={category === 'all'} onClick={() => chooseCategory('all')}>전체</button>
          <button type="button" className={category === 'cafe' ? 'portion active' : 'portion'}
            aria-pressed={category === 'cafe'} onClick={() => chooseCategory('cafe')}>카페 메뉴</button>
          {DRINK_CATEGORIES.filter((id) => id !== 'convenience' && id !== 'other').map((id) => (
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
                aria-pressed={query === brand} onClick={() => { setQuery(query === brand ? '' : brand); setMessage(null) }}>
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
            {category === 'energy'
              ? '확인된 에너지음료 제품이 아직 없어요. 공식 정보가 확인되면 추가합니다.'
              : '조건에 맞는 제품이 없어요.'}
          </p>
        )}
        <ul className="catalog-list">
          {results.map((item) => {
            const drink = productToDrink(item)
            const added = Boolean(findCatalogDrink(drinks, item))
            return (
              <li key={item.id} className="catalog-item">
                <div className="what">
                  <strong>{item.kind === 'cafe' && item.version ? `${item.name} · ${item.version}` : item.name}</strong>
                  <span className="catalog-meta">{catalogMetaText(item)}</span>
                  <NutrientChips drink={drink} />
                  <ProductDetails drink={drink} source={item.source} />
                </div>
                <div className="catalog-actions">
                  <button type="button" className="plain" onClick={() => onPreview(drink)}>미리보기</button>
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
      </section>

      <section className="card">
        <h2>조사 목록</h2>
        <p className="note">공식 자료를 확인하지 못한 제품과 성분은 추정값으로 채우지 않고 여기에 남겨 둡니다.</p>
        <ul className="catalog-list">
          {CATALOG_RESEARCH.map((row) => (
            <li key={`${row.brand}-${row.item}`} className="catalog-item">
              <strong>{row.brand} · {row.item}</strong>
              <span className="catalog-meta">{row.reason}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

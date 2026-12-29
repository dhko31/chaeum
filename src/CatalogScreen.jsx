import { useMemo, useState } from 'react'
import { amountText, conversionNotes, labeledAmountText } from './amountText.js'
import { DRINK_CATEGORIES } from './chaeum_core.js'
import {
  CATEGORY_LABELS, PRODUCT_CATALOG, addCatalogDrink, findCatalogDrink, productToDrink, searchCatalog,
} from './productCatalog.js'
import { nutrientSourceText, sourceText } from './reliability.js'

export default function CatalogScreen({ drinks, onAdd, onPreview }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [message, setMessage] = useState(null)
  const results = useMemo(
    () => searchCatalog(PRODUCT_CATALOG, { query, category }),
    [query, category],
  )

  function add(item) {
    const result = addCatalogDrink(drinks, item)
    if (!result.added) {
      setMessage({ error: true, text: `'${item.name}'은(는) 이미 내 음료에 있어요.` })
      return
    }
    onAdd(result.drinks)
    setMessage({ text: `'${item.name}'을(를) 내 음료에 넣었어요.` })
  }

  return (
    <main className="app">
      <header>
        <a className="back" href="#drinks">‹ 내 음료</a>
        <h1>제품 찾기</h1>
      </header>

      <section className="card">
        <p className="note">공식 제조사 정보로 확인한 제품만 보여 줍니다. 확인하지 못한 성분은 미입력으로 둡니다. 기존 예시 음료와는 따로 관리합니다.</p>
        <label className="compare-select">제품명 또는 브랜드
          <input value={query} onChange={(e) => { setQuery(e.target.value); setMessage(null) }}
            placeholder="예: 매일두유, 바리스타룰스" />
        </label>
        <div className="catalog-filters" role="group" aria-label="제품 분류">
          <button type="button" className={category === 'all' ? 'portion active' : 'portion'}
            aria-pressed={category === 'all'} onClick={() => setCategory('all')}>전체</button>
          {DRINK_CATEGORIES.filter((id) => id !== 'convenience' && id !== 'other').map((id) => (
            <button key={id} type="button" className={category === id ? 'portion active' : 'portion'}
              aria-pressed={category === id} onClick={() => setCategory(id)}>
              {CATEGORY_LABELS[id]}
            </button>
          ))}
        </div>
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
                  <strong>{item.brand} · {item.name}</strong>
                  <small>{CATEGORY_LABELS[item.category]} · {item.version} · 총내용량 {item.volumeMl}mL · 제공량 {item.servingMl}mL · 영양성분 기준 {item.nutritionBasisMl}mL</small>
                  {labeledAmountText(drink) && <small>{labeledAmountText(drink)}</small>}
                  <small>제공량 환산 · {amountText(drink)}</small>
                  {conversionNotes(drink).map((note) => (
                    <small key={note.key}>{note.method} · {note.convertedText} · {note.sourceLabel} · 확인일 {note.checkedAt}</small>
                  ))}
                  <small>{sourceText(item.source)}</small>
                  <small>단백질 {nutrientSourceText(drink, 'proteinG')}</small>
                  <small>카페인 {nutrientSourceText(drink, 'caffeineMg')}</small>
                  <small>총당류 {nutrientSourceText(drink, 'sugarG')}</small>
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
    </main>
  )
}

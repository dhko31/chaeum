import { useEffect, useState } from 'react'
import { canScaleIntake, dailySummary, cutoffMinutes, fmtTime, intakeFromDrink, previewDailySummary } from './chaeum_core.js'
import { DRINKS_KEY, ENTRIES_KEY, PROFILE_KEY, dateKey, loadDrinks, loadEntries, loadProfile, saveList, storageStatus } from './chaeum_storage.js'
import { applyDrinkEdit } from './drinkModel.js'
import { scaleFact } from './nutrientFact.js'
import DrinkScreen from './DrinkScreen.jsx'
import PreviewSheet from './PreviewSheet.jsx'
import CompareScreen from './CompareScreen.jsx'
import CatalogScreen from './CatalogScreen.jsx'
import NearbyScreen from './NearbyScreen.jsx'
import { CAFE_BRANDS } from './productCatalog.js'
import { catalogScopeFromHash, nearbyTypeFromHash } from './nearbyShops.js'
import ScanScreen from './ScanScreen.jsx'
import RecapScreen from './RecapScreen.jsx'
import SettingsScreen from './SettingsScreen.jsx'
import { limitName, limitNote } from './profile.js'
import { CaffeineGauge, NutrientChips, ProteinGauge, QualityDisclosure, SugarTotal, TodaySummary } from './NutrientViz.jsx'
import EntryRow from './EntryRow.jsx'
import { clockText, sortByTime } from './entryTime.js'

const NAV = [
  { id: 'home', label: '홈', href: '#home' },
  { id: 'drinks', label: '음료 추가', href: '#drinks' },
  { id: 'compare', label: '비교', href: '#compare' },
  { id: 'settings', label: '설정', href: '#settings' },
]

function exclusionCounts(entries, key) {
  let missing = 0
  let lessThan = 0
  for (const entry of entries) {
    if (entry.nutrientFacts?.[key]?.kind === 'lessThan') lessThan += 1
    else if (entry[key] == null) missing += 1
  }
  return { missing, lessThan }
}

export default function App() {
  // 지금까지의 모든 기록. 처음 열 때 저장된 것을 불러온다.
  const [allEntries, setAllEntries] = useState(loadEntries)
  // 내 음료 목록. '내 음료' 화면에서 추가하고 고친다.
  const [drinks, setDrinks] = useState(loadDrinks)
  // 개인 설정. 정하지 않은 목표나 취침 시각은 가정하지 않는다.
  const [profile, setProfile] = useState(loadProfile)
  // 지금 보는 화면: 주소 끝이 #drinks면 '내 음료', 아니면 홈
  const [hash, setHash] = useState(window.location.hash)
  const [today, setToday] = useState(() => dateKey())
  const [saveFailed, setSaveFailed] = useState(false)
  const [storageHealth, setStorageHealth] = useState(storageStatus)
  const [previewDrink, setPreviewDrink] = useState(null)
  const [portion, setPortion] = useState(1)
  const [compareSeed, setCompareSeed] = useState(null)
  const [moved, setMoved] = useState(null)

  // 화면에는 오늘 기록만 보여준다. 지난 기록은 지우지 않고 남겨 두어 나중에 주간 리포트에 쓴다.
  const entries = allEntries.filter((e) => e.date === today)
  const summary = dailySummary(entries, profile)
  const proteinExclusion = exclusionCounts(entries, 'proteinG')
  const caffeineExclusion = exclusionCounts(entries, 'caffeineMg')
  const sugarExclusion = exclusionCounts(entries, 'sugarG')
  const todayText = new Date(`${today}T00:00`).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  useEffect(() => {
    // 앱을 켜 둔 채 자정이 지나면 새 날짜로 넘어간다.
    const checkDate = () => setToday(dateKey())
    const timer = setInterval(checkDate, 30_000)
    document.addEventListener('visibilitychange', checkDate)
    // 다른 탭에서 기록하면 이 탭에도 반영한다.
    const syncTabs = () => { setAllEntries(loadEntries()); setDrinks(loadDrinks()); setProfile(loadProfile()); setStorageHealth(storageStatus()) }
    window.addEventListener('storage', syncTabs)
    // 화면 이동: 주소가 바뀌면 화면을 바꾸고 맨 위로 올린다. 브라우저 뒤로 가기도 된다.
    const changeScreen = () => {
      const next = window.location.hash
      setHash(next)
      setMoved(null)
      setPreviewDrink(null)
      setPortion(1)
      if (next !== '#compare') setCompareSeed(null)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', changeScreen)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', checkDate)
      window.removeEventListener('storage', syncTabs)
      window.removeEventListener('hashchange', changeScreen)
    }
  }, [])

  useEffect(() => {
    if (!previewDrink) return undefined
    const onKey = (e) => { if (e.key === 'Escape') closePreview() }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [previewDrink])

  // 기록이 바뀔 때마다 화면과 저장소를 함께 바꾼다.
  function update(next) {
    setAllEntries(next)
    setSaveFailed(!saveList(ENTRIES_KEY, next))
    setStorageHealth(storageStatus())
  }

  function updateDrinks(next) {
    setDrinks(next)
    setSaveFailed(!saveList(DRINKS_KEY, next))
    setStorageHealth(storageStatus())
  }

  function updateProfile(next) {
    setProfile(next)
    const saved = saveList(PROFILE_KEY, next)
    setStorageHealth(storageStatus())
    return saved
  }

  // 같은 id가 있으면 고치고, 없으면 맨 뒤에 추가한다.
  function saveDrink(drink) {
    const prev = drinks.find((d) => d.id === drink.id)
    const nextDrink = applyDrinkEdit(prev, drink)
    updateDrinks(prev ? drinks.map((d) => (d.id === drink.id ? nextDrink : d)) : [...drinks, nextDrink])
  }

  function addEntry(drink, amount = 1) {
    if (!canScaleIntake(drink, amount)) return false
    const now = new Date()
    const consumed = intakeFromDrink(drink, amount)
    setToday(dateKey(now))
    setMoved(null)
    update([...allEntries, {
      id: crypto.randomUUID(),
      date: dateKey(now),
      name: drink.name,
      category: drink.category ?? 'other',
      containerKind: drink.containerKind ?? null,
      volumeMl: drink.volumeMl ?? null,
      servingMl: drink.servingMl ?? consumed.servingMl ?? null,
      proteinG: consumed.proteinG,
      sugarG: consumed.sugarG,
      caffeineMg: consumed.caffeineMg,
      nutrientFacts: drink.nutrientFacts ? {
        proteinG: scaleFact(drink.nutrientFacts.proteinG, amount),
        caffeineMg: scaleFact(drink.nutrientFacts.caffeineMg, amount),
        sugarG: scaleFact(drink.nutrientFacts.sugarG, amount),
      } : null,
      nutrientSources: drink.nutrientSources ?? null,
      source: drink.source ?? null,
      sample: Boolean(drink.sample),
      drinkId: drink.id ?? null,
      catalogId: drink.catalogId ?? null,
      brand: drink.brand ?? null,
      manufacturer: drink.manufacturer ?? null,
      version: drink.version ?? null,
      barcode: drink.barcode ?? null,
      portion: consumed.portion,
      drankMl: consumed.drankMl,
      timeMin: now.getHours() * 60 + now.getMinutes(),
    }])
    return true
  }

  function openPreview(drink) {
    setPreviewDrink(drink)
    setPortion(1)
  }

  function closePreview() {
    setPreviewDrink(null)
    setPortion(1)
  }

  function confirmPreview() {
    if (!previewDrink) return
    if (addEntry(previewDrink, portion)) closePreview()
  }

  // 마신 날짜와 시각만 바꾼다. 다른 날로 옮기면 오늘 목록에서 빠지므로 어디로 갔는지 알린다.
  function moveEntry(id, when) {
    const target = allEntries.find((e) => e.id === id)
    update(allEntries.map((e) => (e.id === id ? { ...e, ...when } : e)))
    if (target) {
      const [, month, day] = when.date.split('-').map(Number)
      setMoved(when.date === today
        ? `'${target.name}'을(를) ${clockText(when.timeMin)}에 마신 것으로 고쳤어요.`
        : `'${target.name}'을(를) ${month}월 ${day}일 기록으로 옮겼어요. 리캡에서 볼 수 있어요.`)
    }
  }

  function removeEntry(id) {
    setMoved(null)
    update(allEntries.filter((e) => e.id !== id))
  }

  const warning = (
    <>
      {saveFailed && <p className="alert over" role="alert">저장하지 못했어요. 새로고침하면 이번 변경이 사라질 수 있어요.</p>}
      {storageHealth.unavailable && <p className="alert over" role="alert">브라우저 저장소를 읽을 수 없어요. 기록이 없는 것으로 확정할 수 없습니다.</p>}
      {storageHealth.damaged && <p className="alert" role="alert">일부 저장값을 읽을 수 없어 사용할 수 있는 기록만 표시합니다. 변경을 저장할 때 손상된 원본을 먼저 기기에 보존합니다.</p>}
      {storageHealth.backedUp && <p className="note" role="status">손상된 저장값의 원본이 이 브라우저의 복구용 저장소에 남아 있습니다.</p>}
    </>
  )
  const previewExpected = previewDrink
    ? previewDailySummary(entries, previewDrink, portion, profile)
    : null

  if (hash === '#drinks') {
    return (
      <>
        {warning}
        <DrinkScreen drinks={drinks} onSave={saveDrink} onDelete={(id) => updateDrinks(drinks.filter((d) => d.id !== id))} />
      </>
    )
  }

  if (hash === '#settings') return <>{warning}<SettingsScreen profile={profile} onSave={updateProfile} /></>

  if (hash === '#scan') {
    return (
      <>
        {warning}
        <ScanScreen
          onSave={(drink) => updateDrinks([...drinks, drink])}
          onPreview={openPreview}
          onCompare={(drink) => {
            updateDrinks([...drinks, drink])
            setCompareSeed({ mineId: drink.id })
            window.location.hash = '#compare'
          }}
        />
        {previewDrink && previewExpected && (
          <PreviewSheet drink={previewDrink} portion={portion} current={summary} expected={previewExpected}
            profile={profile} onPortion={setPortion} onCancel={closePreview} onConfirm={confirmPreview} />
        )}
      </>
    )
  }

  const nearbyType = nearbyTypeFromHash(hash)
  if (nearbyType) return <NearbyScreen key={nearbyType} type={nearbyType} />

  const catalogScope = catalogScopeFromHash(hash, CAFE_BRANDS)
  if (catalogScope) {
    return (
      <>
        {warning}
        <CatalogScreen key={hash} scope={catalogScope} drinks={drinks} onAdd={updateDrinks} onPreview={openPreview}
          onCompare={(catalogIds) => {
            setCompareSeed({ catalogIds })
            window.location.hash = '#compare'
          }} />
        {previewDrink && previewExpected && (
          <PreviewSheet drink={previewDrink} portion={portion} current={summary} expected={previewExpected}
            profile={profile} onPortion={setPortion} onCancel={closePreview} onConfirm={confirmPreview} />
        )}
      </>
    )
  }

  if (hash === '#recap') {
    return (
      <>
        {warning}
        <RecapScreen entries={allEntries} onWhen={moveEntry} onRemove={removeEntry} />
      </>
    )
  }

  if (hash === '#compare') {
    return (
      <>
        {warning}
        <CompareScreen drinks={drinks} entries={entries} profile={profile} seed={compareSeed}
          onRecord={(drink, amount) => { if (addEntry(drink, amount)) window.location.hash = '#home' }} />
      </>
    )
  }

  const caffeineNote = summary.overLimit
    ? `기록된 카페인 합계가 ${limitName(profile)} ${summary.caffeineLimitMg}mg을 넘었어요.`
    : limitNote(profile)
  return (
    <div className="shell">
      <main className="app">
        <header className="brand-header">
          <div className="brand-lockup">
            <div className="brand-art">
              <img className="brand-bottles" src={`${import.meta.env.BASE_URL}brand/app-icon.png`}
                alt="" width="512" height="512" />
            </div>
            <div className="brand-copy">
              <p className="brand-name">단카당</p>
              <p className="brand-tagline">마시기 전에, 단카당.</p>
            </div>
          </div>
          <div className="home-heading">
            <h1>오늘 마신 것</h1>
            <p className="date">{todayText}</p>
          </div>
        </header>

        {warning}

        <TodaySummary summary={summary} profile={profile} />
        <QualityDisclosure quality={summary.quality} />

        <section className="card nearby-home">
          <div className="row">
            <h2>지금 뭐 마실까?</h2>
            <a href="#nearby">내 주변 ›</a>
          </div>
          <div className="nearby-home-grid">
            <a href="#nearby/cafe" className="nearby-home-action">
              <strong>근처 카페</strong><span>매장과 등록 메뉴 찾기</span>
            </a>
            <a href="#nearby/store" className="nearby-home-action">
              <strong>근처 편의점</strong><span>매장과 포장 음료 찾기</span>
            </a>
          </div>
        </section>

        <section className="card">
          <h2>내 음료 원탭 추가</h2>
          <div className="home-links">
            <a href="#catalog">제품 찾기</a>
            <a href="#scan">라벨 스캔</a>
            <a href="#recap">리캡</a>
            <a href="#drinks">전체 보기</a>
          </div>
          {drinks.length === 0 && <p className="note">음료가 없어요. 제품 찾기나 전체 보기에서 추가해 보세요.</p>}
          <div className="drinks">
            {drinks.map((d) => (
              <div key={d.id} className="drink-card">
                <button type="button" className="drink-add" onClick={() => addEntry(d)}>
                  <strong>{d.name}{d.sample ? ' · 예시' : ''}</strong>
                  <NutrientChips drink={d} compact />
                </button>
                <button type="button" className="drink-preview" aria-label={`${d.name} 미리보기`} onClick={() => openPreview(d)}>
                  미리보기
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <ProteinGauge value={summary.proteinG} goal={profile.proteinGoalG} ratio={summary.proteinRatio}
            incomplete={proteinExclusion.missing + proteinExclusion.lessThan > 0}
            note={profile.proteinGoalG
              ? '입력한 단백질 목표 기준 · 식사로 먹은 단백질은 빠져 있어요'
              : <>목표를 정하면 게이지가 채워져요. <a href="#settings">목표 정하기</a></>} />
          <CaffeineGauge value={summary.caffeineMg} limit={summary.caffeineLimitMg} ratio={summary.caffeineRatio}
            overLimit={summary.overLimit}
            incomplete={caffeineExclusion.missing + caffeineExclusion.lessThan > 0}
            note={caffeineNote} />
          <SugarTotal value={summary.sugarG} incomplete={sugarExclusion.missing + sugarExclusion.lessThan > 0} />
          {proteinExclusion.missing > 0 && (
            <p className="alert">단백질을 적지 않은 음료 {proteinExclusion.missing}잔은 합계에서 빠져 있어요.</p>
          )}
          {proteinExclusion.lessThan > 0 && (
            <p className="alert">단백질이 미만으로 표시된 음료 {proteinExclusion.lessThan}잔은 정확한 숫자가 아니라 합계에서 빠져 있어요.</p>
          )}
          {caffeineExclusion.missing > 0 && (
            <p className="alert">카페인을 적지 않은 음료 {caffeineExclusion.missing}잔은 합계에서 빠져 있어요.</p>
          )}
          {caffeineExclusion.lessThan > 0 && (
            <p className="alert">카페인이 미만으로 표시된 음료 {caffeineExclusion.lessThan}잔은 정확한 숫자가 아니라 합계에서 빠져 있어요.</p>
          )}
          {sugarExclusion.missing > 0 && (
            <p className="alert">당류를 적지 않은 음료 {sugarExclusion.missing}잔은 합계에서 빠져 있어요.</p>
          )}
          {sugarExclusion.lessThan > 0 && (
            <p className="alert">당류가 미만으로 표시된 음료 {sugarExclusion.lessThan}잔은 정확한 숫자가 아니라 합계에서 빠져 있어요.</p>
          )}
        </section>

        <section className="card">
          <h2>타임라인</h2>
          {moved && <p className="alert ok" role="status">{moved}</p>}
          {entries.length > 0 && <p className="note">아까 마신 음료라면 '시각 고치기'로 마신 때를 바꾸세요.</p>}
          {entries.length === 0 && <p className="note">아직 기록이 없어요. 위에서 음료를 눌러보세요.</p>}
          <ul className="timeline">
            {sortByTime(entries).map((e) => <EntryRow key={e.id} entry={e} onWhen={moveEntry} onRemove={removeEntry} />)}
          </ul>
          {profile.bedtimeMin != null && summary.lateCaffeineCount > 0 && (
            <p className="alert" role="status">
              {fmtTime(cutoffMinutes(profile.bedtimeMin))} 이후에 마신 카페인이 있어요. 취침 약 9시간 전을 참고 기준으로 표시하며, 실제 수면 영향을 예측하는 것은 아니에요.
            </p>
          )}
        </section>
      </main>

      {previewDrink && previewExpected && (
        <PreviewSheet drink={previewDrink} portion={portion} current={summary} expected={previewExpected}
          profile={profile} onPortion={setPortion} onCancel={closePreview} onConfirm={confirmPreview} />
      )}

      <nav className="tabbar" aria-label="주요 화면">
        {NAV.map((item) => (
          <a key={item.id} href={item.href} className={item.id === 'home' ? 'tab active' : 'tab'}
            aria-current={item.id === 'home' ? 'page' : undefined}>
            {item.label}
          </a>
        ))}
      </nav>
    </div>
  )
}

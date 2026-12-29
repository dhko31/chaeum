import { useEffect, useRef, useState } from 'react'
import { emptyParsedLabel, parseLabelText } from './labelParse.js'
import { drinkFromConfirmedScan, emptyScanForm, formFromParsed } from './scanDrink.js'
import { factText } from './nutrientFact.js'
import { OCR_STAGES, ocrProgressLabel, ocrStageFromStatus } from './ocrProgress.js'
import { locateLabelRegions } from './ocrRegions.js'
import ScanPhoto from './ScanPhoto.jsx'

const KIND_OPTIONS = [
  { id: 'missing', label: '미확인' },
  { id: 'exact', label: '숫자' },
  { id: 'lessThan', label: '미만' },
  { id: 'notDetected', label: '불검출' },
]

const FLOW_STEPS = [
  { id: 'choose', label: '촬영·선택' },
  { id: 'confirm', label: '이미지 확인' },
  { id: 'reading', label: 'OCR 처리' },
  { id: 'review', label: '영양정보 검토' },
  { id: 'save', label: '확인 후 등록' },
]

const REVIEW_FIELDS = [
  { id: 'protein', label: '단백질' },
  { id: 'caffeine', label: '카페인' },
  { id: 'sugar', label: '총당류' },
  { id: 'servingMl', label: '제공량' },
]

const EMPTY_REVIEWED = { protein: false, caffeine: false, sugar: false, servingMl: false }

function NutrientFields({ label, unit, field, onChange }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      {KIND_OPTIONS.map((option) => (
        <label key={option.id}>
          <input type="radio" name={`${label}-kind`} checked={field.kind === option.id}
            onChange={() => onChange({ ...field, kind: option.id })} />
          {option.label}
        </label>
      ))}
      {field.kind === 'exact' && (
        <label>{label} ({unit}) · 0도 적을 수 있어요
          <input value={field.value} onChange={(e) => onChange({ ...field, value: e.target.value })}
            inputMode="decimal" placeholder="미확인" />
        </label>
      )}
      {field.kind === 'lessThan' && (
        <label>{label} 미만 기준 ({unit})
          <input value={field.lessThan} onChange={(e) => onChange({ ...field, lessThan: e.target.value })}
            inputMode="decimal" placeholder="예: 1" />
        </label>
      )}
    </fieldset>
  )
}

function fieldSummary(field, unit) {
  if (!field || field.kind === 'missing') return '미확인'
  if (field.kind === 'notDetected') return '불검출'
  if (field.kind === 'lessThan') return field.lessThan === '' ? '미만 · 기준 미확인' : `${field.lessThan}${unit} 미만`
  if (String(field.value).trim() === '') return '미확인'
  return `${field.value}${unit}`
}

export default function ScanScreen({ onSave, onPreview, onCompare }) {
  const cameraRef = useRef(null)
  const fileRef = useRef(null)
  const photoUrlRef = useRef(null)
  const [step, setStep] = useState('choose')
  const [photoUrl, setPhotoUrl] = useState(null)
  const [progress, setProgress] = useState('')
  const [ocrStage, setOcrStage] = useState('prepare')
  const [error, setError] = useState(null)
  const [parsed, setParsed] = useState(emptyParsedLabel)
  const [parsedForm, setParsedForm] = useState(emptyScanForm)
  const [form, setForm] = useState(emptyScanForm)
  const [confirmed, setConfirmed] = useState(false)
  const [reviewed, setReviewed] = useState(EMPTY_REVIEWED)
  const [ocrConfidence, setOcrConfidence] = useState(null)
  const [regions, setRegions] = useState({})
  const [activeField, setActiveField] = useState(null)

  function discardPhoto() {
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current)
    photoUrlRef.current = null
    setPhotoUrl(null)
  }

  useEffect(() => () => discardPhoto(), [])

  function resetAll() {
    discardPhoto()
    setStep('choose')
    setProgress('')
    setOcrStage('prepare')
    setError(null)
    setParsed(emptyParsedLabel())
    setParsedForm(emptyScanForm())
    setForm(emptyScanForm())
    setConfirmed(false)
    setReviewed(EMPTY_REVIEWED)
    setOcrConfidence(null)
    setRegions({})
    setActiveField(null)
  }

  function takePhoto(file) {
    if (!file) return
    discardPhoto()
    const url = URL.createObjectURL(file)
    photoUrlRef.current = url
    setPhotoUrl(url)
    setError(null)
    setConfirmed(false)
    setReviewed(EMPTY_REVIEWED)
    setRegions({})
    setStep('confirm')
  }

  async function runOcr() {
    if (!photoUrl) return
    setStep('reading')
    setError(null)
    setOcrStage('prepare')
    setProgress('인식 준비')
    try {
      const { recognizeLabel } = await import('./ocrEngine.js')
      const result = await recognizeLabel(photoUrl, (message) => {
        setOcrStage(ocrStageFromStatus(message.status))
        setProgress(ocrProgressLabel(message))
      })
      setOcrStage('parse')
      setProgress('영양성분 읽기')
      const nextParsed = parseLabelText(result.text)
      const nextForm = formFromParsed(nextParsed)
      setParsed(nextParsed)
      setParsedForm(nextForm)
      setForm(nextForm)
      setOcrConfidence(result.confidence)
      setRegions(locateLabelRegions(result.words, result.imageWidth, result.imageHeight))
      setConfirmed(false)
      setReviewed(EMPTY_REVIEWED)
      setStep('review')
    } catch {
      const nextParsed = parseLabelText('')
      const nextForm = formFromParsed(nextParsed)
      setParsed({ ...nextParsed, warnings: ['글자를 읽지 못했습니다. 사진을 다시 찍거나 값을 직접 적어 주세요.'] })
      setParsedForm(nextForm)
      setForm(nextForm)
      setOcrConfidence(null)
      setRegions({})
      setError('글자 인식에 실패했어요. 기존 기록은 그대로입니다.')
      setStep('review')
    }
  }

  function updateForm(patch) {
    setForm((current) => ({ ...current, ...patch }))
    setConfirmed(false)
    if (patch.protein) setReviewed((current) => ({ ...current, protein: false }))
    if (patch.sugar) setReviewed((current) => ({ ...current, sugar: false }))
    if (patch.caffeine) setReviewed((current) => ({ ...current, caffeine: false }))
    if (patch.servingMl != null) setReviewed((current) => ({ ...current, servingMl: false }))
  }

  function allReviewed() {
    return REVIEW_FIELDS.every((field) => reviewed[field.id])
  }

  function buildDrink() {
    return drinkFromConfirmedScan(form, parsedForm, undefined, confirmed)
  }

  function markReviewed(field, checked) {
    setReviewed((current) => ({ ...current, [field]: checked }))
    if (!checked) setConfirmed(false)
  }

  function saveDrink() {
    if (!confirmed) return setError('사진과 인식 결과를 확인한 뒤에만 저장할 수 있어요.')
    const result = buildDrink()
    if (result.error) return setError(result.error)
    onSave(result.drink)
    resetAll()
    window.location.hash = '#drinks'
  }

  function previewDrink() {
    if (!confirmed) return setError('사진과 인식 결과를 확인한 뒤에만 미리볼 수 있어요.')
    const result = buildDrink()
    if (result.error) return setError(result.error)
    onPreview(result.drink)
  }

  function compareDrink() {
    if (!confirmed) return setError('사진과 인식 결과를 확인한 뒤에만 비교할 수 있어요.')
    const result = buildDrink()
    if (result.error) return setError(result.error)
    onCompare(result.drink)
    resetAll()
  }

  const flowId = step === 'review' && confirmed ? 'save' : step

  return (
    <main className="app">
      <header>
        <a className="back" href="#home">‹ 홈으로</a>
        <h1>라벨 스캔</h1>
      </header>

      <ol className="scan-steps" aria-label="스캔 단계">
        {FLOW_STEPS.map((item) => (
          <li key={item.id} className={item.id === flowId ? 'active' : undefined}
            aria-current={item.id === flowId ? 'step' : undefined}>{item.label}</li>
        ))}
      </ol>

      <section className="card">
        <p className="note">사진은 이 기기 안에서만 읽고, 확인이 끝나거나 취소하면 버립니다. 서버로 보내지 않습니다. 인식이 틀릴 수 있으니 숫자를 확인한 뒤에만 등록합니다.</p>
        {step === 'choose' && (
          <>
            <p className="note">영양성분표가 잘 보이게 찍거나, 이미 있는 사진을 골라 주세요.</p>
            <input ref={cameraRef} className="visually-hidden" type="file" accept="image/*" capture="environment"
              onChange={(e) => { takePhoto(e.target.files?.[0]); e.target.value = '' }} />
            <input ref={fileRef} className="visually-hidden" type="file" accept="image/*"
              onChange={(e) => { takePhoto(e.target.files?.[0]); e.target.value = '' }} />
            <button className="primary" type="button" onClick={() => cameraRef.current?.click()}>카메라로 촬영</button>
            <button className="plain scan-secondary" type="button" onClick={() => fileRef.current?.click()}>사진 파일 선택</button>
            <a className="plain scan-secondary" href="#drinks">취소하고 내 음료로</a>
          </>
        )}

        {step === 'confirm' && photoUrl && (
          <>
            <p className="note">영양성분표 영역이 보이는지 확인해 주세요. 흐리거나 기울었으면 다시 촬영하는 편이 안전합니다.</p>
            <ScanPhoto src={photoUrl} alt="선택한 영양성분표" />
            <button className="primary" type="button" onClick={runOcr}>이 사진으로 인식</button>
            <button className="plain scan-secondary" type="button" onClick={resetAll}>다시 촬영</button>
          </>
        )}

        {step === 'reading' && (
          <>
            {photoUrl && <ScanPhoto src={photoUrl} alt="인식 중인 영양성분표" />}
            <ol className="ocr-stages" aria-label="OCR 진행 단계">
              {OCR_STAGES.map((item) => (
                <li key={item.id} className={item.id === ocrStage ? 'active' : undefined}>{item.label}</li>
              ))}
            </ol>
            <p className="alert" role="status">{progress || '글자를 읽고 있어요.'}</p>
            <button className="plain scan-secondary" type="button" onClick={resetAll}>취소하고 사진 버리기</button>
          </>
        )}

        {step === 'review' && (
          <form className="scan-form" onSubmit={(e) => e.preventDefault()}>
            {photoUrl && (
              <ScanPhoto src={photoUrl} alt="인식에 사용한 영양성분표" regions={regions} activeField={activeField} />
            )}
            {Object.keys(regions).length === 0 && (
              <p className="note">인식 위치 정보가 없어 사진 위 해당 영역은 표시하지 않습니다.</p>
            )}
            {ocrConfidence != null && (
              <p className="note">인식 신뢰도 {Math.round(ocrConfidence)}점. 점수가 높아도 단위와 소수점은 틀릴 수 있어요. 신뢰도만으로 값을 확정하지 않습니다.</p>
            )}
            {parsed.warnings.map((warning) => <p key={warning} className="alert">{warning}</p>)}
            {error && <p className="alert over" role="alert">{error}</p>}
            <details className="details-fold">
              <summary>인식된 원문 보기</summary>
              <pre className="scan-raw">{parsed.rawText || '읽은 글자가 없습니다.'}</pre>
            </details>
            <p className="note">확인되지 않은 값은 비워 둡니다. 0, 불검출, 미만, 미확인을 구분해 주세요.</p>
            <ul className="scan-recognized">
              <li>단백질 {factText(parsed.protein.fact, 'g')}</li>
              <li>카페인 {factText(parsed.caffeine.fact, 'mg')}</li>
              <li>총당류 {factText(parsed.sugar.fact, 'g')}</li>
              <li>제공량 {parsed.servingMl == null ? '미확인' : `${parsed.servingMl}mL`}</li>
            </ul>
            <label>제품명
              <input value={form.name} onChange={(e) => updateForm({ name: e.target.value })} maxLength={40} />
            </label>
            <label>총내용량 (mL)
              <input value={form.volumeMl} onChange={(e) => updateForm({ volumeMl: e.target.value })} inputMode="decimal" placeholder="미확인" />
            </label>
            <fieldset className="scan-review-card" onFocus={() => setActiveField('servingMl')}>
              <legend>제공량 확인</legend>
              <p className="note">인식값 {parsed.servingMl == null ? '미확인' : `${parsed.servingMl}mL`} · 지금 {form.servingMl.trim() === '' ? '미확인' : `${form.servingMl}mL`}</p>
              <label>1회 제공량 (mL)
                <input value={form.servingMl} onChange={(e) => updateForm({ servingMl: e.target.value })} inputMode="decimal" placeholder="미확인" />
              </label>
              <label className="scan-confirm">
                <input type="checkbox" checked={reviewed.servingMl}
                  onChange={(e) => markReviewed('servingMl', e.target.checked)} />
                제공량을 확인했습니다
              </label>
            </fieldset>
            <fieldset>
              <legend>영양성분 표시 기준</legend>
              <label><input type="radio" name="scan-basis" checked={form.basis === 'whole'} onChange={() => updateForm({ basis: 'whole' })} />한 병(캔) 전체</label>
              <label><input type="radio" name="scan-basis" checked={form.basis === 'per100'} onChange={() => updateForm({ basis: 'per100' })} />100mL당</label>
              <label><input type="radio" name="scan-basis" checked={form.basis === 'serving'} onChange={() => updateForm({ basis: 'serving' })} />1회 제공량</label>
            </fieldset>
            <div className="scan-review-card" onFocus={() => setActiveField('protein')}>
              <p className="note">인식값 {factText(parsed.protein.fact, 'g')} · 지금 {fieldSummary(form.protein, 'g')}</p>
              <NutrientFields label="단백질" unit="g" field={form.protein} onChange={(protein) => updateForm({ protein })} />
              <label className="scan-confirm">
                <input type="checkbox" checked={reviewed.protein}
                  onChange={(e) => markReviewed('protein', e.target.checked)} />
                단백질을 확인했습니다
              </label>
            </div>
            <div className="scan-review-card" onFocus={() => setActiveField('caffeine')}>
              <p className="note">인식값 {factText(parsed.caffeine.fact, 'mg')} · 지금 {fieldSummary(form.caffeine, 'mg')}</p>
              <NutrientFields label="카페인" unit="mg" field={form.caffeine} onChange={(caffeine) => updateForm({ caffeine })} />
              <label>카페인 표시 기준 (mL) · 영양성분표와 다르면 적어 주세요
                <input value={form.caffeineBasisMl} onChange={(e) => updateForm({ caffeineBasisMl: e.target.value })} inputMode="decimal" placeholder="예: 1000" />
              </label>
              {(form.caffeine.kind === 'exact' || form.caffeine.kind === 'lessThan') && form.caffeineBasisMl.trim() === '' && (
                <p className="alert">카페인 표시 기준이 없으면 일반 영양성분 기준으로 바꾸지 않고 카페인을 미확인으로 둡니다.</p>
              )}
              <label className="scan-confirm">
                <input type="checkbox" checked={reviewed.caffeine}
                  onChange={(e) => markReviewed('caffeine', e.target.checked)} />
                카페인을 확인했습니다
              </label>
            </div>
            <div className="scan-review-card" onFocus={() => setActiveField('sugar')}>
              <p className="note">인식값 {factText(parsed.sugar.fact, 'g')} · 지금 {fieldSummary(form.sugar, 'g')}</p>
              <NutrientFields label="총당류" unit="g" field={form.sugar} onChange={(sugar) => updateForm({ sugar })} />
              <label className="scan-confirm">
                <input type="checkbox" checked={reviewed.sugar}
                  onChange={(e) => markReviewed('sugar', e.target.checked)} />
                총당류를 확인했습니다
              </label>
            </div>
            <p className="note">
              인식 결과 요약 · 단백질 {factText(parsed.protein.fact, 'g')} · 당류 {factText(parsed.sugar.fact, 'g')} · 카페인 {factText(parsed.caffeine.fact, 'mg')}
            </p>
            <label className="scan-confirm">
              <input type="checkbox" checked={confirmed} disabled={!allReviewed()}
                onChange={(e) => { setConfirmed(e.target.checked); setError(null) }} />
              사진과 숫자를 확인했습니다
            </label>
            {!allReviewed() && <p className="note">단백질, 카페인, 총당류, 제공량을 각각 확인한 뒤에 등록할 수 있습니다.</p>}
            <button className="primary" type="button" onClick={saveDrink}>내 음료에 등록</button>
            <button className="plain scan-secondary" type="button" onClick={previewDrink}>미리보기</button>
            <button className="plain scan-secondary" type="button" onClick={compareDrink}>등록 후 비교</button>
            <button className="plain scan-secondary" type="button" onClick={resetAll}>취소하고 사진 버리기</button>
          </form>
        )}
      </section>
    </main>
  )
}

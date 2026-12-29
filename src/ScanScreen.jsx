import { useEffect, useRef, useState } from 'react'
import { emptyParsedLabel, parseLabelText } from './labelParse.js'
import { drinkFromConfirmedScan, emptyScanForm, formFromParsed } from './scanDrink.js'
import { factText } from './nutrientFact.js'

const KIND_OPTIONS = [
  { id: 'missing', label: '미확인' },
  { id: 'exact', label: '숫자' },
  { id: 'lessThan', label: '미만' },
  { id: 'notDetected', label: '불검출' },
]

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

export default function ScanScreen({ onSave, onPreview, onCompare }) {
  const cameraRef = useRef(null)
  const fileRef = useRef(null)
  const photoUrlRef = useRef(null)
  const [step, setStep] = useState('choose')
  const [photoUrl, setPhotoUrl] = useState(null)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState(null)
  const [parsed, setParsed] = useState(emptyParsedLabel)
  const [parsedForm, setParsedForm] = useState(emptyScanForm)
  const [form, setForm] = useState(emptyScanForm)
  const [confirmed, setConfirmed] = useState(false)
  const [ocrConfidence, setOcrConfidence] = useState(null)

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
    setError(null)
    setParsed(emptyParsedLabel())
    setParsedForm(emptyScanForm())
    setForm(emptyScanForm())
    setConfirmed(false)
    setOcrConfidence(null)
  }

  function takePhoto(file) {
    if (!file) return
    discardPhoto()
    const url = URL.createObjectURL(file)
    photoUrlRef.current = url
    setPhotoUrl(url)
    setError(null)
    setConfirmed(false)
    setStep('confirm')
  }

  async function runOcr() {
    if (!photoUrl) return
    setStep('reading')
    setError(null)
    setProgress('인식 준비 중')
    try {
      const { recognizeLabel } = await import('./ocrEngine.js')
      const result = await recognizeLabel(photoUrl, (message) => {
        if (message.status === 'recognizing text') {
          setProgress(`글자 인식 ${Math.round((message.progress || 0) * 100)}%`)
        } else if (message.status) {
          setProgress(message.status)
        }
      })
      const nextParsed = parseLabelText(result.text)
      const nextForm = formFromParsed(nextParsed)
      setParsed(nextParsed)
      setParsedForm(nextForm)
      setForm(nextForm)
      setOcrConfidence(result.confidence)
      setConfirmed(false)
      setStep('review')
    } catch {
      const nextParsed = parseLabelText('')
      const nextForm = formFromParsed(nextParsed)
      setParsed({ ...nextParsed, warnings: ['글자를 읽지 못했습니다. 사진을 다시 찍거나 값을 직접 적어 주세요.'] })
      setParsedForm(nextForm)
      setForm(nextForm)
      setOcrConfidence(null)
      setError('글자 인식에 실패했어요. 기존 기록은 그대로입니다.')
      setStep('review')
    }
  }

  function updateForm(patch) {
    setForm((current) => ({ ...current, ...patch }))
    setConfirmed(false)
  }

  function buildDrink() {
    return drinkFromConfirmedScan(form, parsedForm, undefined, confirmed)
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

  return (
    <main className="app">
      <header>
        <a className="back" href="#home">‹ 홈으로</a>
        <h1>라벨 스캔</h1>
      </header>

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
            <img className="scan-photo" src={photoUrl} alt="선택한 영양성분표" />
            <button className="primary" type="button" onClick={runOcr}>이 사진으로 인식</button>
            <button className="plain scan-secondary" type="button" onClick={resetAll}>다시 촬영</button>
          </>
        )}

        {step === 'reading' && (
          <>
            {photoUrl && <img className="scan-photo" src={photoUrl} alt="인식 중인 영양성분표" />}
            <p className="alert" role="status">{progress || '글자를 읽고 있어요.'}</p>
          </>
        )}

        {step === 'review' && (
          <form className="scan-form" onSubmit={(e) => e.preventDefault()}>
            {photoUrl && <img className="scan-photo" src={photoUrl} alt="인식에 사용한 영양성분표" />}
            {ocrConfidence != null && (
              <p className="note">인식 신뢰도 {Math.round(ocrConfidence)}점. 점수가 높아도 단위와 소수점은 틀릴 수 있어요.</p>
            )}
            {parsed.warnings.map((warning) => <p key={warning} className="alert">{warning}</p>)}
            {error && <p className="alert over" role="alert">{error}</p>}
            <details className="details-fold">
              <summary>인식된 원문 보기</summary>
              <pre className="scan-raw">{parsed.rawText || '읽은 글자가 없습니다.'}</pre>
            </details>
            <p className="note">확인되지 않은 값은 비워 둡니다. 0, 불검출, 미만, 미확인을 구분해 주세요.</p>
            <label>제품명
              <input value={form.name} onChange={(e) => updateForm({ name: e.target.value })} maxLength={40} />
            </label>
            <label>총내용량 (mL)
              <input value={form.volumeMl} onChange={(e) => updateForm({ volumeMl: e.target.value })} inputMode="decimal" placeholder="미확인" />
            </label>
            <label>1회 제공량 (mL)
              <input value={form.servingMl} onChange={(e) => updateForm({ servingMl: e.target.value })} inputMode="decimal" placeholder="미확인" />
            </label>
            <fieldset>
              <legend>영양성분 표시 기준</legend>
              <label><input type="radio" name="scan-basis" checked={form.basis === 'whole'} onChange={() => updateForm({ basis: 'whole' })} />한 병(캔) 전체</label>
              <label><input type="radio" name="scan-basis" checked={form.basis === 'per100'} onChange={() => updateForm({ basis: 'per100' })} />100mL당</label>
              <label><input type="radio" name="scan-basis" checked={form.basis === 'serving'} onChange={() => updateForm({ basis: 'serving' })} />1회 제공량</label>
            </fieldset>
            <NutrientFields label="단백질" unit="g" field={form.protein} onChange={(protein) => updateForm({ protein })} />
            <NutrientFields label="총당류" unit="g" field={form.sugar} onChange={(sugar) => updateForm({ sugar })} />
            <NutrientFields label="카페인" unit="mg" field={form.caffeine} onChange={(caffeine) => updateForm({ caffeine })} />
            <label>카페인 표시 기준 (mL) · 영양성분표와 다르면 적어 주세요
              <input value={form.caffeineBasisMl} onChange={(e) => updateForm({ caffeineBasisMl: e.target.value })} inputMode="decimal" placeholder="예: 1000" />
            </label>
            {(form.caffeine.kind === 'exact' || form.caffeine.kind === 'lessThan') && form.caffeineBasisMl.trim() === '' && (
              <p className="alert">카페인 표시 기준이 없으면 일반 영양성분 기준으로 바꾸지 않고 카페인을 미확인으로 둡니다.</p>
            )}
            <p className="note">
              인식 결과 요약 · 단백질 {factText(parsed.protein.fact, 'g')} · 당류 {factText(parsed.sugar.fact, 'g')} · 카페인 {factText(parsed.caffeine.fact, 'mg')}
            </p>
            <label className="scan-confirm">
              <input type="checkbox" checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); setError(null) }} />
              사진과 숫자를 확인했습니다
            </label>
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

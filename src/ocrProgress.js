export const OCR_STAGES = [
  { id: 'prepare', label: '인식 준비' },
  { id: 'engine', label: '인식 엔진 불러오기' },
  { id: 'language', label: '글자 자료 불러오기' },
  { id: 'recognize', label: '글자 인식' },
  { id: 'parse', label: '영양성분 읽기' },
]

export function ocrStageFromStatus(status) {
  const text = String(status || '')
  if (/recognizing text/.test(text)) return 'recognize'
  if (/language traineddata|loaded language/.test(text)) return 'language'
  if (/tesseract core|initializing tesseract|initialized tesseract|initializing api/.test(text)) return 'engine'
  if (/영양성분/.test(text)) return 'parse'
  return 'prepare'
}

export function ocrProgressLabel(message) {
  const stage = ocrStageFromStatus(message?.status)
  const stageLabel = OCR_STAGES.find((item) => item.id === stage)?.label || '인식 준비'
  if (stage === 'recognize' && Number.isFinite(message?.progress)) {
    return `${stageLabel} ${Math.round(message.progress * 100)}%`
  }
  return stageLabel
}

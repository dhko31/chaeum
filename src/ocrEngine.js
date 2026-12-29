// 인식 모델을 앱 시작 때 불러오지 않는다. 사진과 인식은 이 기기 안에서만 처리한다.
let workerPromise = null
let progressHandler = null

function tesseractBase() {
  const base = import.meta.env.BASE_URL || './'
  return new URL('tesseract/', new URL(base, window.location.href)).href
}

async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js')
      const base = tesseractBase()
      return createWorker(['kor', 'eng'], 1, {
        workerPath: `${base}worker.min.js`,
        corePath: base,
        langPath: base,
        gzip: false,
        logger: (message) => {
          if (typeof progressHandler === 'function') progressHandler(message)
        },
      })
    })().catch((error) => {
      workerPromise = null
      throw error
    })
  }
  return workerPromise
}

export async function recognizeLabel(image, onProgress) {
  progressHandler = onProgress
  const worker = await getWorker()
  const { data } = await worker.recognize(image)
  return {
    text: data.text || '',
    confidence: Number.isFinite(data.confidence) ? data.confidence : null,
  }
}

export function ocrEngineLoaded() {
  return workerPromise != null
}

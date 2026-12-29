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

async function imageSize(image) {
  const photo = new Image()
  photo.src = image
  await photo.decode()
  return { width: photo.naturalWidth, height: photo.naturalHeight }
}

function bboxOf(box) {
  if (!box) return null
  const x0 = box.x0 ?? box.left
  const y0 = box.y0 ?? box.top
  const x1 = box.x1 ?? (Number.isFinite(box.left) && Number.isFinite(box.width) ? box.left + box.width : null)
  const y1 = box.y1 ?? (Number.isFinite(box.top) && Number.isFinite(box.height) ? box.top + box.height : null)
  if (![x0, y0, x1, y1].every((value) => Number.isFinite(value))) return null
  return { x0, y0, x1, y1 }
}

function wordsFromBlocks(blocks) {
  const words = []
  for (const block of blocks || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        for (const word of line.words || []) {
          const bbox = bboxOf(word.bbox)
          if (!word?.text || !bbox) continue
          words.push({
            text: String(word.text),
            confidence: Number.isFinite(word.confidence) ? word.confidence : null,
            bbox,
          })
        }
      }
    }
  }
  return words
}

function wordsFromResult(data) {
  if (Array.isArray(data?.words) && data.words.length > 0) {
    return data.words
      .map((word) => {
        const bbox = bboxOf(word?.bbox)
        if (!word?.text || !bbox) return null
        return {
          text: String(word.text),
          confidence: Number.isFinite(word.confidence) ? word.confidence : null,
          bbox,
        }
      })
      .filter(Boolean)
  }
  return wordsFromBlocks(data?.blocks)
}

export async function recognizeLabel(image, onProgress) {
  progressHandler = onProgress
  const worker = await getWorker()
  const [{ data }, size] = await Promise.all([
    worker.recognize(image, {}, { text: true, blocks: true }),
    imageSize(image).catch(() => ({ width: 0, height: 0 })),
  ])
  return {
    text: data.text || '',
    confidence: Number.isFinite(data.confidence) ? data.confidence : null,
    words: wordsFromResult(data),
    imageWidth: size.width,
    imageHeight: size.height,
  }
}

export function ocrEngineLoaded() {
  return workerPromise != null
}

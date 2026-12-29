const FIELD_PATTERNS = {
  protein: /단백질/,
  sugar: /총\s*당류|당류/,
  caffeine: /카페인/,
  servingMl: /제공량/,
  volumeMl: /내용량/,
}

function hasBox(word) {
  const box = word?.bbox
  return box && [box.x0, box.y0, box.x1, box.y1].every((value) => Number.isFinite(value))
}

function unionBox(words) {
  return words.reduce((box, word) => ({
    x0: Math.min(box.x0, word.bbox.x0),
    y0: Math.min(box.y0, word.bbox.y0),
    x1: Math.max(box.x1, word.bbox.x1),
    y1: Math.max(box.y1, word.bbox.y1),
  }), { ...words[0].bbox })
}

function sameLine(left, right) {
  const leftMid = (left.bbox.y0 + left.bbox.y1) / 2
  const rightMid = (right.bbox.y0 + right.bbox.y1) / 2
  const height = Math.max(left.bbox.y1 - left.bbox.y0, right.bbox.y1 - right.bbox.y0, 1)
  return Math.abs(leftMid - rightMid) <= height * 0.7
}

function lineGroups(words) {
  const lines = []
  for (const word of words) {
    const line = lines.find((group) => sameLine(group[0], word))
    if (line) line.push(word)
    else lines.push([word])
  }
  return lines.map((group) => group.sort((a, b) => a.bbox.x0 - b.bbox.x0))
}

function regionFromBox(box, imageWidth, imageHeight) {
  return {
    x: box.x0 / imageWidth,
    y: box.y0 / imageHeight,
    width: Math.max((box.x1 - box.x0) / imageWidth, 0.02),
    height: Math.max((box.y1 - box.y0) / imageHeight, 0.02),
  }
}

// OCR이 위치 정보를 준 단어만 사용한다. 위치가 없으면 영역을 만들지 않는다.
export function locateLabelRegions(words, imageWidth, imageHeight) {
  if (!Array.isArray(words) || !(imageWidth > 0) || !(imageHeight > 0)) return {}
  const usable = words.filter((word) => word?.text && hasBox(word))
  if (usable.length === 0) return {}

  const regions = {}
  for (const line of lineGroups(usable)) {
    const joined = line.map((word) => word.text).join('')
    const spaced = line.map((word) => word.text).join(' ')
    for (const [field, pattern] of Object.entries(FIELD_PATTERNS)) {
      if (regions[field]) continue
      if (pattern.test(joined) || pattern.test(spaced) || line.some((word) => pattern.test(word.text))) {
        regions[field] = regionFromBox(unionBox(line), imageWidth, imageHeight)
      }
    }
  }
  return regions
}

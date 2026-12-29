function nutrientText(label, value, unit) {
  if (value == null) return `${label} 미입력`
  return `${label} ${value}${unit}`
}

// 함량을 글자로: 미입력과 실제 0을 구분한다.
export function amountText(d) {
  return [
    nutrientText('단백질', d.proteinG, 'g'),
    nutrientText('카페인', d.caffeineMg, 'mg'),
    nutrientText('당류', d.sugarG, 'g'),
  ].join(' · ')
}

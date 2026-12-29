// 함량을 글자로: 단백질과 카페인은 들어 있을 때만, 당류는 0g이나 미입력도 보여준다.
export function amountText(d) {
  const parts = []
  if (d.proteinG) parts.push(`단백질 ${d.proteinG}g`)
  if (d.caffeineMg) parts.push(`카페인 ${d.caffeineMg}mg`)
  parts.push(d.sugarG == null ? '당류 미입력' : `당류 ${d.sugarG}g`)
  return parts.join(' · ')
}

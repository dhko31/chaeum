import { useState } from 'react'
import { cutoffMinutes, fmtTime } from './chaeum_core.js'
import { formFromProfile, officialLimit, profileFromForm } from './profile.js'

export default function SettingsScreen({ profile, onSave }) {
  const [form, setForm] = useState(() => formFromProfile(profile))
  const [message, setMessage] = useState(null)
  const max = officialLimit(form.pregnant)
  const draft = profileFromForm(form).profile

  function set(patch) {
    setForm((current) => ({ ...current, ...patch }))
    setMessage(null)
  }

  function submit(e) {
    e.preventDefault()
    const result = profileFromForm(form)
    if (result.error) return setMessage({ error: true, text: result.error })
    const saved = onSave(result.profile)
    setMessage(saved ? { text: '저장했어요. 홈에 바로 반영돼요.' } : { error: true, text: '이 브라우저에 저장하지 못했어요. 새로고침하면 사라질 수 있어요.' })
  }

  return (
    <main className="app">
      <header>
        <a className="back" href="#home">‹ 홈으로</a>
        <h1>설정</h1>
      </header>
      <form className="card" onSubmit={submit} noValidate>
        <p className="note">비워 두면 그 기준은 쓰지 않아요. 설정은 이 브라우저에만 저장돼요.</p>
        <label>음료로 채울 단백질 목표 (g)
          <input value={form.protein} onChange={(e) => set({ protein: e.target.value })} inputMode="decimal" placeholder="정하지 않음" />
        </label>
        <p className="note">식사로 먹는 단백질은 이 앱에 기록되지 않아요. 음료로 채울 만큼만 적어 주세요.</p>
        <label>하루 카페인 상한 (mg)
          <input value={form.limit} onChange={(e) => set({ limit: e.target.value })} inputMode="decimal" placeholder={`정하지 않으면 ${max}`} />
        </label>
        <p className="note">식약처 최대 권고량 {max}mg보다 낮출 수만 있어요.</p>
        <label className="check-row">
          <input type="checkbox" checked={form.pregnant} onChange={(e) => set({ pregnant: e.target.checked })} />
          임산부 권고량(300mg)으로 보기
        </label>
        <label>보통 잠드는 시각
          <input type="time" value={form.bedtime} onChange={(e) => set({ bedtime: e.target.value })} />
        </label>
        <p className="note">
          {draft?.bedtimeMin != null
            ? `${fmtTime(cutoffMinutes(draft.bedtimeMin))} 이후에 마신 카페인이 있으면 홈에서 알려 드려요. 잠들기 약 9시간 전을 참고 기준으로 보여 드려요. 개인 수면 영향을 예측하지 않습니다.`
            : '정하면 늦은 시각에 마신 카페인을 홈에서 알려 드려요.'}
        </p>
        {form.bedtime && <button type="button" className="plain" onClick={() => set({ bedtime: '' })}>취침 시각 비우기</button>}
        {message && <p className={message.error ? 'alert over' : 'alert ok'} role="status">{message.text}</p>}
        <button type="submit" className="primary">저장하기</button>
      </form>
    </main>
  )
}

import { useEffect, useState } from 'react'
import { money } from '../lib/format'
import { useSession } from '../lib/session'

type Shift = {
  id: number
  user_name: string
  opened_at: string
  closed_at: string | null
  opening_cash: number
  closing_cash: number | null
  expected_cash: number | null
  difference: number | null
  status: string
}

export function ShiftsPage() {
  const { user, shift, setShift } = useSession()
  const [rows, setRows] = useState<Shift[]>([])
  const [opening, setOpening] = useState('500')
  const [closing, setClosing] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function load() {
    setRows((await window.pharmacy.listShifts()) as Shift[])
    if (user) {
      const cur = (await window.pharmacy.currentShift(user.id)) as typeof shift
      setShift(cur)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function openShift() {
    if (!user) return
    setErr('')
    try {
      await window.pharmacy.openShift(user.id, Number(opening))
      setMsg('تم فتح الوردية')
      await load()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'فشل فتح الوردية')
    }
  }

  async function closeShift() {
    if (!shift) return
    setErr('')
    try {
      const res = (await window.pharmacy.closeShift(shift.id, Number(closing))) as {
        expected_cash: number
        difference: number
      }
      setMsg(`أُغلقت الوردية — المتوقع ${money(res.expected_cash)} · الفرق ${money(res.difference)}`)
      setClosing('')
      await load()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'فشل الإغلاق')
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>ورديات الكاشير</h2>
          <p>فتح/إغلاق مع مطابقة النقدية</p>
        </div>
      </div>
      {msg && <div className="success">{msg}</div>}
      {err && <div className="error">{err}</div>}
      <div className="grid grid-2">
        <div className="card">
          {shift ? (
            <>
              <h3 style={{ marginTop: 0 }}>وردية مفتوحة #{shift.id}</h3>
              <p className="muted">افتتحت في {shift.opened_at}</p>
              <p>عهدة الافتتاح: {money(shift.opening_cash)}</p>
              <div className="field" style={{ marginBottom: 8 }}>
                <label>نقدية الإغلاق</label>
                <input className="input" value={closing} onChange={(e) => setClosing(e.target.value)} />
              </div>
              <button className="btn danger" onClick={() => void closeShift()}>
                إغلاق الوردية
              </button>
            </>
          ) : (
            <>
              <h3 style={{ marginTop: 0 }}>فتح وردية</h3>
              <div className="field" style={{ marginBottom: 8 }}>
                <label>عهدة نقدية افتتاح</label>
                <input className="input" value={opening} onChange={(e) => setOpening(e.target.value)} />
              </div>
              <button className="btn" onClick={() => void openShift()}>
                فتح
              </button>
            </>
          )}
        </div>
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>موظف</th>
                <th>افتتاح</th>
                <th>إغلاق</th>
                <th>فرق</th>
                <th>حالة</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.user_name}</td>
                  <td>{money(r.opening_cash)}</td>
                  <td>{r.closing_cash != null ? money(r.closing_cash) : '—'}</td>
                  <td>{r.difference != null ? money(r.difference) : '—'}</td>
                  <td>
                    <span className={`badge ${r.status === 'open' ? 'warn' : 'ok'}`}>{r.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

import { FormEvent, useState } from 'react'
import { useSession } from '../lib/session'

export function LoginPage() {
  const { setUser, setPermissions, setShift } = useSession()
  const [username, setUsername] = useState('admin')
  const [pin, setPin] = useState('1234')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const user = (await window.pharmacy.login(username, pin)) as {
        id: number
        username: string
        display_name: string
        role: string
      }
      const perms = await window.pharmacy.permissions(user.role)
      const shift = (await window.pharmacy.currentShift(user.id)) as {
        id: number
        opening_cash: number
        opened_at: string
      } | null
      setUser(user)
      setPermissions(perms)
      setShift(shift)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الدخول')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={onSubmit}>
        <h1>صيدلية برو</h1>
        <p className="sub">إدارة صيدلية كاملة — تعمل بدون إنترنت</p>
        {error && <div className="error">{error}</div>}
        <div className="field" style={{ marginBottom: 12 }}>
          <label>اسم المستخدم</label>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div className="field" style={{ marginBottom: 16 }}>
          <label>رمز PIN</label>
          <input
            className="input"
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <button className="btn" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'جاري الدخول...' : 'دخول'}
        </button>
        <p className="muted" style={{ marginTop: 14, fontSize: 13 }}>
          تجريبي: admin/1234 · pharma/1111 · cashier/2222
        </p>
      </form>
    </div>
  )
}

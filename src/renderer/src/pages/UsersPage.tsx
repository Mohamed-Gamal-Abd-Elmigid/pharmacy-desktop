import { FormEvent, useEffect, useState } from 'react'
import { roleLabel } from '../lib/format'

type User = { id: number; username: string; display_name: string; role: string; active: number }

export function UsersPage() {
  const [rows, setRows] = useState<User[]>([])
  const [form, setForm] = useState({
    username: '',
    display_name: '',
    pin: '1234',
    role: 'cashier'
  })
  const [msg, setMsg] = useState('')

  async function load() {
    setRows((await window.pharmacy.listUsers()) as User[])
  }

  useEffect(() => {
    void load()
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    await window.pharmacy.upsertUser(form)
    setForm({ username: '', display_name: '', pin: '1234', role: 'cashier' })
    setMsg('تم حفظ المستخدم')
    await load()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>المستخدمون والصلاحيات</h2>
          <p>أدوار: مدير · صيدلي · كاشير</p>
        </div>
      </div>
      {msg && <div className="success">{msg}</div>}
      <div className="grid grid-2">
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>الاسم</th>
                <th>المستخدم</th>
                <th>الدور</th>
                <th>نشط</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>{u.display_name}</td>
                  <td>{u.username}</td>
                  <td>{roleLabel(u.role)}</td>
                  <td>{u.active ? 'نعم' : 'لا'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="card" onSubmit={save}>
          <h3 style={{ marginTop: 0 }}>مستخدم جديد</h3>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>الاسم الظاهر</label>
            <input className="input" required value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>اسم الدخول</label>
            <input className="input" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>PIN</label>
            <input className="input" required value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} />
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>الدور</label>
            <select className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="admin">مدير</option>
              <option value="pharmacist">صيدلي</option>
              <option value="cashier">كاشير</option>
            </select>
          </div>
          <button className="btn" type="submit">
            حفظ
          </button>
        </form>
      </div>
    </div>
  )
}

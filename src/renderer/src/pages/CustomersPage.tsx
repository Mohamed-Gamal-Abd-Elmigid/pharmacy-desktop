import { FormEvent, useEffect, useState } from 'react'
import { money } from '../lib/format'
import { useSession } from '../lib/session'

type Customer = {
  id: number
  name: string
  phone: string
  balance: number
  credit_limit: number
  loyalty_points: number
}

export function CustomersPage() {
  const { user } = useSession()
  const [rows, setRows] = useState<Customer[]>([])
  const [debtors, setDebtors] = useState<Customer[]>([])
  const [form, setForm] = useState({ name: '', phone: '', credit_limit: '1000' })
  const [pay, setPay] = useState({ customer_id: '', amount: '' })
  const [msg, setMsg] = useState('')

  async function load() {
    setRows((await window.pharmacy.listCustomers()) as Customer[])
    setDebtors((await window.pharmacy.debtors()) as Customer[])
  }

  useEffect(() => {
    void load()
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    await window.pharmacy.upsertCustomer({
      name: form.name,
      phone: form.phone,
      credit_limit: Number(form.credit_limit)
    })
    setForm({ name: '', phone: '', credit_limit: '1000' })
    setMsg('تم حفظ العميل')
    await load()
  }

  async function receivePay(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    await window.pharmacy.customerPay({
      customer_id: Number(pay.customer_id),
      amount: Number(pay.amount),
      user_id: user.id
    })
    setPay({ customer_id: '', amount: '' })
    setMsg('تم تسجيل الدفعة وتخفيض الرصيد')
    await load()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>العملاء والديون</h2>
          <p>حد ائتمان · نقاط ولاء بسيطة · تحصيل مديونيات</p>
        </div>
      </div>
      {msg && <div className="success">{msg}</div>}
      <div className="grid grid-2">
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>العميل</th>
                <th>هاتف</th>
                <th>رصيد</th>
                <th>حد</th>
                <th>نقاط</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>{c.phone}</td>
                  <td>
                    <span className={`badge ${c.balance > 0 ? 'warn' : 'ok'}`}>{money(c.balance)}</span>
                  </td>
                  <td>{money(c.credit_limit)}</td>
                  <td>{c.loyalty_points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <form className="card" onSubmit={save} style={{ marginBottom: 12 }}>
            <h3 style={{ marginTop: 0 }}>عميل جديد</h3>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>الاسم</label>
              <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>الهاتف</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>حد الائتمان</label>
              <input className="input" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: e.target.value })} />
            </div>
            <button className="btn" type="submit">
              حفظ
            </button>
          </form>
          <form className="card" onSubmit={receivePay}>
            <h3 style={{ marginTop: 0 }}>تحصيل دين</h3>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>العميل المدين</label>
              <select
                className="select"
                required
                value={pay.customer_id}
                onChange={(e) => setPay({ ...pay, customer_id: e.target.value })}
              >
                <option value="">اختر</option>
                {debtors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {money(d.balance)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>المبلغ</label>
              <input className="input" required value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
            </div>
            <button className="btn accent" type="submit">
              تسجيل دفعة
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

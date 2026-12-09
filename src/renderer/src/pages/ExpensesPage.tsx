import { FormEvent, useEffect, useState } from 'react'
import { money, today } from '../lib/format'
import { useSession } from '../lib/session'

type Expense = {
  id: number
  category: string
  description: string
  amount: number
  expense_date: string
  user_name: string
}

export function ExpensesPage() {
  const { user } = useSession()
  const [rows, setRows] = useState<Expense[]>([])
  const [summary, setSummary] = useState<{ expenses: number; sales_total: number; net: number } | null>(null)
  const [form, setForm] = useState({ category: 'مستلزمات', description: '', amount: '', expense_date: today() })
  const [msg, setMsg] = useState('')

  async function load() {
    setRows((await window.pharmacy.listExpenses()) as Expense[])
    setSummary((await window.pharmacy.accountsSummary()) as typeof summary)
  }

  useEffect(() => {
    void load()
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    await window.pharmacy.addExpense({
      category: form.category,
      description: form.description,
      amount: Number(form.amount),
      user_id: user.id,
      expense_date: form.expense_date
    })
    setForm({ category: 'مستلزمات', description: '', amount: '', expense_date: today() })
    setMsg('تم تسجيل المصروف')
    await load()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>المصروفات والحسابات المبسّطة</h2>
          <p>تسجيل مصروفات الصيدلية وملخص سريع للربح</p>
        </div>
      </div>
      {msg && <div className="success">{msg}</div>}
      {summary && (
        <div className="grid grid-3" style={{ marginBottom: 12 }}>
          <div className="card stat">
            <div className="label">المبيعات</div>
            <div className="value">{money(summary.sales_total)}</div>
          </div>
          <div className="card stat warn">
            <div className="label">المصروفات</div>
            <div className="value">{money(summary.expenses)}</div>
          </div>
          <div className="card stat ok">
            <div className="label">صافي تقريبي</div>
            <div className="value">{money(summary.net)}</div>
          </div>
        </div>
      )}
      <div className="grid grid-2">
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>البند</th>
                <th>الوصف</th>
                <th>المبلغ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.expense_date}</td>
                  <td>{r.category}</td>
                  <td>{r.description}</td>
                  <td>{money(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="card" onSubmit={save}>
          <h3 style={{ marginTop: 0 }}>مصروف جديد</h3>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>البند</label>
            <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option>إيجار</option>
              <option>كهرباء</option>
              <option>مستلزمات</option>
              <option>رواتب</option>
              <option>أخرى</option>
            </select>
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>الوصف</label>
            <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>المبلغ</label>
            <input className="input" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>التاريخ</label>
            <input
              className="input"
              type="date"
              value={form.expense_date}
              onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
            />
          </div>
          <button className="btn" type="submit">
            حفظ
          </button>
        </form>
      </div>
    </div>
  )
}

import { FormEvent, useEffect, useState } from 'react'
import { money } from '../lib/format'

type Product = {
  id: number
  name: string
  barcode: string
  sale_price: number
  cost_price: number
  stock: number
  reorder_point: number
  category_name?: string
  unit: string
}

type Category = { id: number; name: string }

export function ProductsPage() {
  const [items, setItems] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [q, setQ] = useState('')
  const [expiry, setExpiry] = useState<
    Array<{ product_name: string; batch_no: string; expiry_date: string; quantity: number; days_left: number }>
  >([])
  const [form, setForm] = useState({
    name: '',
    barcode: '',
    sale_price: '',
    cost_price: '',
    reorder_point: '5',
    category_id: '',
    unit: 'علبة'
  })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function load(query?: string) {
    setItems((await window.pharmacy.listProducts(query)) as Product[])
    setCategories((await window.pharmacy.listCategories()) as Category[])
    setExpiry(
      (await window.pharmacy.expiryBatches(90)) as Array<{
        product_name: string
        batch_no: string
        expiry_date: string
        quantity: number
        days_left: number
      }>
    )
  }

  useEffect(() => {
    void load()
  }, [])

  async function onSave(e: FormEvent) {
    e.preventDefault()
    setErr('')
    try {
      await window.pharmacy.upsertProduct({
        name: form.name,
        barcode: form.barcode || undefined,
        sale_price: Number(form.sale_price),
        cost_price: Number(form.cost_price),
        reorder_point: Number(form.reorder_point),
        category_id: form.category_id ? Number(form.category_id) : null,
        unit: form.unit
      })
      setMsg('تم حفظ الصنف')
      setForm({
        name: '',
        barcode: '',
        sale_price: '',
        cost_price: '',
        reorder_point: '5',
        category_id: '',
        unit: 'علبة'
      })
      await load(q)
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'فشل الحفظ')
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>الأصناف والمخزون</h2>
          <p>باركود · تشغيلات · تنبيهات صلاحية وحد إعادة الطلب</p>
        </div>
        <div className="toolbar">
          <input
            className="input"
            placeholder="بحث..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              void load(e.target.value)
            }}
          />
        </div>
      </div>
      {msg && <div className="success">{msg}</div>}
      {err && <div className="error">{err}</div>}

      <div className="grid grid-2">
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>الصنف</th>
                <th>باركود</th>
                <th>سعر</th>
                <th>مخزون</th>
                <th>حد الطلب</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {p.category_name} · {p.unit}
                    </div>
                  </td>
                  <td>{p.barcode}</td>
                  <td>{money(p.sale_price)}</td>
                  <td>
                    <span className={`badge ${p.stock <= p.reorder_point ? 'warn' : 'ok'}`}>{p.stock}</span>
                  </td>
                  <td>{p.reorder_point}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <form className="card" onSubmit={onSave} style={{ marginBottom: 12 }}>
            <h3 style={{ marginTop: 0 }}>إضافة صنف</h3>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>الاسم</label>
              <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>الباركود</label>
              <input className="input" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
            </div>
            <div className="grid grid-2">
              <div className="field">
                <label>سعر البيع</label>
                <input className="input" required value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value })} />
              </div>
              <div className="field">
                <label>التكلفة</label>
                <input className="input" required value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-2" style={{ marginTop: 8 }}>
              <div className="field">
                <label>حد إعادة الطلب</label>
                <input className="input" value={form.reorder_point} onChange={(e) => setForm({ ...form, reorder_point: e.target.value })} />
              </div>
              <div className="field">
                <label>التصنيف</label>
                <select className="select" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                  <option value="">—</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button className="btn" style={{ marginTop: 12 }} type="submit">
              حفظ
            </button>
          </form>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>تشغيلات قاربت على الانتهاء (90 يوم)</h3>
            <table>
              <thead>
                <tr>
                  <th>صنف</th>
                  <th>تشغيلة</th>
                  <th>كمية</th>
                  <th>أيام</th>
                </tr>
              </thead>
              <tbody>
                {expiry.map((b) => (
                  <tr key={`${b.product_name}-${b.batch_no}`}>
                    <td>{b.product_name}</td>
                    <td>{b.batch_no}</td>
                    <td>{b.quantity}</td>
                    <td>
                      <span className={`badge ${b.days_left < 30 ? 'danger' : 'warn'}`}>{b.days_left}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

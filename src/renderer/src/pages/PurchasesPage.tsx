import { FormEvent, useEffect, useState } from 'react'
import { money } from '../lib/format'
import { useSession } from '../lib/session'

type Supplier = { id: number; name: string; phone: string; balance: number }
type Product = { id: number; name: string; cost_price: number }
type Shortage = { id: number; product_name: string; notes: string; status: string }
type Reorder = { id: number; name: string; stock: number; reorder_point: number; suggest_qty: number; cost_price: number }
type Purchase = { id: number; invoice_no: string; supplier_name: string; total_cost: number; received_at: string }

export function PurchasesPage() {
  const { user } = useSession()
  const [tab, setTab] = useState<'receive' | 'suppliers' | 'shortages' | 'reorder'>('receive')
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [shortages, setShortages] = useState<Shortage[]>([])
  const [reorder, setReorder] = useState<Reorder[]>([])
  const [supplierForm, setSupplierForm] = useState({ name: '', phone: '', address: '' })
  const [shortageName, setShortageName] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const [recv, setRecv] = useState({
    supplier_id: '',
    invoice_no: '',
    product_id: '',
    batch_no: '',
    expiry_date: '',
    quantity: '10',
    cost_price: ''
  })
  const [lines, setLines] = useState<
    Array<{ product_id: number; name: string; batch_no: string; expiry_date: string; quantity: number; cost_price: number }>
  >([])

  async function load() {
    setSuppliers((await window.pharmacy.listSuppliers()) as Supplier[])
    setProducts((await window.pharmacy.listProducts()) as Product[])
    setPurchases((await window.pharmacy.listPurchases()) as Purchase[])
    setShortages((await window.pharmacy.listShortages()) as Shortage[])
    setReorder((await window.pharmacy.reorderList()) as Reorder[])
  }

  useEffect(() => {
    void load()
  }, [])

  function addLine() {
    const p = products.find((x) => x.id === Number(recv.product_id))
    if (!p || !recv.batch_no || !recv.expiry_date) {
      setErr('أكمل بيانات الصنف والتشغيلة والصلاحية')
      return
    }
    setLines((prev) => [
      ...prev,
      {
        product_id: p.id,
        name: p.name,
        batch_no: recv.batch_no,
        expiry_date: recv.expiry_date,
        quantity: Number(recv.quantity),
        cost_price: Number(recv.cost_price || p.cost_price)
      }
    ])
    setRecv((r) => ({ ...r, product_id: '', batch_no: '', expiry_date: '', quantity: '10', cost_price: '' }))
    setErr('')
  }

  async function receive(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    try {
      await window.pharmacy.receivePurchase({
        supplier_id: Number(recv.supplier_id),
        invoice_no: recv.invoice_no || undefined,
        user_id: user.id,
        items: lines.map(({ product_id, batch_no, expiry_date, quantity, cost_price }) => ({
          product_id,
          batch_no,
          expiry_date,
          quantity,
          cost_price
        }))
      })
      setMsg('تم استلام المشتريات وتحديث المخزون')
      setLines([])
      await load()
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'فشل الاستلام')
    }
  }

  async function saveSupplier(e: FormEvent) {
    e.preventDefault()
    await window.pharmacy.upsertSupplier(supplierForm)
    setSupplierForm({ name: '', phone: '', address: '' })
    setMsg('تم حفظ المورد')
    await load()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>المشتريات والموردين</h2>
          <p>استلام فواتير · دفتر نواقص · اقتراحات إعادة الطلب</p>
        </div>
        <div className="toolbar">
          {(['receive', 'suppliers', 'shortages', 'reorder'] as const).map((t) => (
            <button key={t} className={`btn ${tab === t ? '' : 'secondary'}`} onClick={() => setTab(t)}>
              {t === 'receive' ? 'استلام' : t === 'suppliers' ? 'موردين' : t === 'shortages' ? 'نواقص' : 'إعادة طلب'}
            </button>
          ))}
        </div>
      </div>
      {msg && <div className="success">{msg}</div>}
      {err && <div className="error">{err}</div>}

      {tab === 'receive' && (
        <div className="grid grid-2">
          <form className="card" onSubmit={receive}>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>المورد</label>
              <select
                className="select"
                required
                value={recv.supplier_id}
                onChange={(e) => setRecv({ ...recv, supplier_id: e.target.value })}
              >
                <option value="">اختر</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>رقم فاتورة المورد</label>
              <input className="input" value={recv.invoice_no} onChange={(e) => setRecv({ ...recv, invoice_no: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>الصنف</label>
              <select className="select" value={recv.product_id} onChange={(e) => setRecv({ ...recv, product_id: e.target.value })}>
                <option value="">اختر</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-2">
              <div className="field">
                <label>رقم التشغيلة</label>
                <input className="input" value={recv.batch_no} onChange={(e) => setRecv({ ...recv, batch_no: e.target.value })} />
              </div>
              <div className="field">
                <label>تاريخ الصلاحية</label>
                <input
                  className="input"
                  type="date"
                  value={recv.expiry_date}
                  onChange={(e) => setRecv({ ...recv, expiry_date: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-2" style={{ marginTop: 8 }}>
              <div className="field">
                <label>الكمية</label>
                <input className="input" value={recv.quantity} onChange={(e) => setRecv({ ...recv, quantity: e.target.value })} />
              </div>
              <div className="field">
                <label>سعر التكلفة</label>
                <input className="input" value={recv.cost_price} onChange={(e) => setRecv({ ...recv, cost_price: e.target.value })} />
              </div>
            </div>
            <div className="split" style={{ marginTop: 12 }}>
              <button className="btn secondary" type="button" onClick={addLine}>
                إضافة سطر
              </button>
              <button className="btn" type="submit" disabled={!lines.length}>
                ترحيل الاستلام
              </button>
            </div>
            <ul>
              {lines.map((l, i) => (
                <li key={i}>
                  {l.name} · {l.batch_no} · {l.quantity} × {money(l.cost_price)}
                </li>
              ))}
            </ul>
          </form>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>آخر المشتريات</h3>
            <table>
              <thead>
                <tr>
                  <th>مورد</th>
                  <th>فاتورة</th>
                  <th>الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td>{p.supplier_name}</td>
                    <td>{p.invoice_no || '—'}</td>
                    <td>{money(p.total_cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-2">
          <form className="card" onSubmit={saveSupplier}>
            <h3 style={{ marginTop: 0 }}>مورد جديد</h3>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>الاسم</label>
              <input className="input" required value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>الهاتف</label>
              <input className="input" value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>العنوان</label>
              <input className="input" value={supplierForm.address} onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} />
            </div>
            <button className="btn" type="submit">
              حفظ
            </button>
          </form>
          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>مورد</th>
                  <th>هاتف</th>
                  <th>رصيد علينا</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.phone}</td>
                    <td>{money(s.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'shortages' && (
        <div className="card">
          <div className="toolbar" style={{ marginBottom: 12 }}>
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="اسم صنف ناقص..."
              value={shortageName}
              onChange={(e) => setShortageName(e.target.value)}
            />
            <button
              className="btn"
              onClick={() =>
                void (async () => {
                  if (!user || !shortageName.trim()) return
                  await window.pharmacy.addShortage({
                    product_name: shortageName.trim(),
                    requested_by: user.id
                  })
                  setShortageName('')
                  await load()
                })()
              }
            >
              إضافة لدفتر النواقص
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th>الصنف</th>
                <th>ملاحظات</th>
                <th>الحالة</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shortages.map((s) => (
                <tr key={s.id}>
                  <td>{s.product_name}</td>
                  <td>{s.notes}</td>
                  <td>
                    <span className="badge">{s.status}</span>
                  </td>
                  <td className="split">
                    <button className="btn secondary" onClick={() => void window.pharmacy.updateShortage(s.id, 'ordered').then(load)}>
                      طُلب
                    </button>
                    <button className="btn ghost" onClick={() => void window.pharmacy.updateShortage(s.id, 'closed').then(load)}>
                      إغلاق
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reorder' && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>اقتراحات إعادة الطلب (حسب حد الطلب)</h3>
          <table>
            <thead>
              <tr>
                <th>صنف</th>
                <th>مخزون</th>
                <th>حد</th>
                <th>مقترح</th>
                <th>تكلفة تقريبية</th>
              </tr>
            </thead>
            <tbody>
              {reorder.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td>
                    <span className="badge warn">{r.stock}</span>
                  </td>
                  <td>{r.reorder_point}</td>
                  <td>{r.suggest_qty}</td>
                  <td>{money(r.suggest_qty * r.cost_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { money } from '../lib/format'
import { useSession } from '../lib/session'

type Product = {
  id: number
  name: string
  barcode: string
  sale_price: number
  stock: number
}

type CartLine = {
  product_id: number
  name: string
  barcode: string
  quantity: number
  unit_price: number
  stock: number
}

type Customer = { id: number; name: string; balance: number }
type Held = { id: number; invoice_no: string; held_label: string | null; total: number }

export function PosPage() {
  const { user, shift } = useSession()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Product[]>([])
  const [cart, setCart] = useState<CartLine[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerId, setCustomerId] = useState<number | ''>('')
  const [payment, setPayment] = useState<'cash' | 'card' | 'credit'>('cash')
  const [paid, setPaid] = useState('')
  const [discount, setDiscount] = useState('0')
  const [heldLabel, setHeldLabel] = useState('')
  const [held, setHeld] = useState<Held[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [returnInvoice, setReturnInvoice] = useState('')
  const barcodeRef = useRef<HTMLInputElement>(null)

  const subtotal = useMemo(
    () => cart.reduce((s, l) => s + l.quantity * l.unit_price, 0),
    [cart]
  )
  const discountN = Number(discount) || 0
  const total = Math.max(0, subtotal - discountN)

  async function refreshHeld() {
    setHeld((await window.pharmacy.listHeld()) as Held[])
  }

  useEffect(() => {
    void (async () => {
      setCustomers((await window.pharmacy.listCustomers()) as Customer[])
      await refreshHeld()
      barcodeRef.current?.focus()
    })()
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      void (async () => {
        if (!query.trim()) {
          setResults([])
          return
        }
        setResults((await window.pharmacy.listProducts(query)) as Product[])
      })()
    }, 180)
    return () => clearTimeout(t)
  }, [query])

  function addProduct(p: Product) {
    setCart((prev) => {
      const existing = prev.find((x) => x.product_id === p.id)
      if (existing) {
        if (existing.quantity + 1 > p.stock) {
          setError('الكمية تتجاوز المخزون')
          return prev
        }
        return prev.map((x) =>
          x.product_id === p.id ? { ...x, quantity: x.quantity + 1 } : x
        )
      }
      if (p.stock <= 0) {
        setError('لا يوجد مخزون')
        return prev
      }
      return [
        ...prev,
        {
          product_id: p.id,
          name: p.name,
          barcode: p.barcode,
          quantity: 1,
          unit_price: p.sale_price,
          stock: p.stock
        }
      ]
    })
    setQuery('')
    setResults([])
    setError('')
    barcodeRef.current?.focus()
  }

  async function onBarcodeSubmit(e: FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    try {
      const p = (await window.pharmacy.findByBarcode(query.trim())) as Product | undefined
      if (p) addProduct(p)
      else setResults((await window.pharmacy.listProducts(query)) as Product[])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطأ')
    }
  }

  async function checkout(hold = false) {
    if (!user) return
    setError('')
    setMessage('')
    try {
      const paidN = hold ? 0 : Number(paid || total)
      const result = (await window.pharmacy.checkout({
        lines: cart.map((c) => ({
          product_id: c.product_id,
          quantity: c.quantity,
          unit_price: c.unit_price
        })),
        customer_id: customerId || null,
        user_id: user.id,
        shift_id: shift?.id ?? null,
        payment_method: payment,
        discount: discountN,
        paid: paidN,
        hold,
        held_label: hold ? heldLabel || 'معلّقة' : undefined
      })) as { sale: { invoice_no: string; total: number; change_due: number } }

      if (hold) {
        setMessage(`تم تعليق الفاتورة ${result.sale.invoice_no}`)
        await refreshHeld()
      } else {
        setMessage(
          `تم البيع ${result.sale.invoice_no} — الإجمالي ${money(result.sale.total)} — الباقي ${money(result.sale.change_due)}`
        )
      }
      setCart([])
      setPaid('')
      setDiscount('0')
      setHeldLabel('')
      setCustomerId('')
      barcodeRef.current?.focus()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل البيع')
    }
  }

  async function resume(id: number) {
    if (!user) return
    try {
      const paidN = Number(paid || 0)
      const sale = (await window.pharmacy.getSale(id)) as { sale: { total: number } }
      const amount = paidN || sale.sale.total
      await window.pharmacy.resumeHeld(id, {
        paid: amount,
        payment_method: payment,
        user_id: user.id
      })
      setMessage('تم إتمام الفاتورة المعلّقة')
      await refreshHeld()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الإتمام')
    }
  }

  async function doReturn() {
    if (!user || !returnInvoice.trim()) return
    try {
      const sales = (await window.pharmacy.listSales(200)) as Array<{ id: number; invoice_no: string }>
      const found = sales.find((s) => s.invoice_no === returnInvoice.trim())
      if (!found) throw new Error('الفاتورة غير موجودة')
      const detail = (await window.pharmacy.getSale(found.id)) as {
        items: Array<{ id: number; quantity: number; returned_qty: number }>
      }
      const items = detail.items
        .filter((i) => i.quantity - i.returned_qty > 0)
        .map((i) => ({ sale_item_id: i.id, quantity: i.quantity - i.returned_qty }))
      if (!items.length) throw new Error('لا يوجد ما يمكن إرجاعه')
      const res = (await window.pharmacy.returnSale({
        sale_id: found.id,
        user_id: user.id,
        reason: 'مرتجع من نقطة البيع',
        items
      })) as { totalRefund: number }
      setMessage(`تم المرتجع — استرداد ${money(res.totalRefund)}`)
      setReturnInvoice('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل المرتجع')
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>نقطة البيع</h2>
          <p>بحث بالباركود أو الاسم · تعليق فواتير · مرتجعات</p>
        </div>
        {!shift && <span className="badge warn">لا توجد وردية مفتوحة — يمكن البيع لكن يُفضّل فتح وردية</span>}
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      <div className="pos-layout">
        <div className="card">
          <form onSubmit={onBarcodeSubmit} className="toolbar" style={{ marginBottom: 12 }}>
            <input
              ref={barcodeRef}
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="امسح الباركود أو ابحث بالاسم..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="btn" type="submit">
              إضافة
            </button>
          </form>

          {!!results.length && (
            <table style={{ marginBottom: 12 }}>
              <thead>
                <tr>
                  <th>الصنف</th>
                  <th>باركود</th>
                  <th>سعر</th>
                  <th>مخزون</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {results.slice(0, 8).map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.barcode}</td>
                    <td>{money(p.sale_price)}</td>
                    <td>{p.stock}</td>
                    <td>
                      <button className="btn secondary" type="button" onClick={() => addProduct(p)}>
                        +
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="cart-lines">
            {cart.map((line) => (
              <div className="cart-line" key={line.product_id}>
                <div>
                  <strong>{line.name}</strong>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {line.barcode} · متاح {line.stock}
                  </div>
                </div>
                <input
                  className="input"
                  style={{ width: 70 }}
                  type="number"
                  min={1}
                  max={line.stock}
                  value={line.quantity}
                  onChange={(e) => {
                    const q = Math.max(1, Math.min(line.stock, Number(e.target.value) || 1))
                    setCart((prev) =>
                      prev.map((x) => (x.product_id === line.product_id ? { ...x, quantity: q } : x))
                    )
                  }}
                />
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <strong>{money(line.quantity * line.unit_price)}</strong>
                  <button
                    className="btn ghost"
                    type="button"
                    onClick={() => setCart((prev) => prev.filter((x) => x.product_id !== line.product_id))}
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
            {!cart.length && <div className="muted">السلة فارغة — ابدأ بالمسح أو البحث</div>}
          </div>
        </div>

        <div className="card">
          <div className="field" style={{ marginBottom: 10 }}>
            <label>العميل</label>
            <select
              className="select"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : '')}
            >
              <option value="">زبون نقدي</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.balance > 0 ? `(دين ${c.balance})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>طريقة الدفع</label>
            <select
              className="select"
              value={payment}
              onChange={(e) => setPayment(e.target.value as typeof payment)}
            >
              <option value="cash">نقدي</option>
              <option value="card">بطاقة</option>
              <option value="credit">آجل</option>
            </select>
          </div>
          <div className="grid grid-2">
            <div className="field">
              <label>خصم</label>
              <input className="input" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div className="field">
              <label>المدفوع</label>
              <input className="input" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={String(total)} />
            </div>
          </div>
          <div style={{ margin: '14px 0' }}>
            <div className="muted">المجموع الفرعي: {money(subtotal)}</div>
            <div style={{ fontSize: 28, fontWeight: 800 }}>الإجمالي: {money(total)}</div>
          </div>
          <div className="split">
            <button className="btn" disabled={!cart.length} onClick={() => void checkout(false)}>
              إتمام البيع
            </button>
            <button className="btn accent" disabled={!cart.length} onClick={() => void checkout(true)}>
              تعليق فاتورة
            </button>
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label>وسم التعليق</label>
            <input className="input" value={heldLabel} onChange={(e) => setHeldLabel(e.target.value)} placeholder="اسم الزبون / رقم" />
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '16px 0' }} />
          <h3 style={{ marginTop: 0 }}>فواتير معلّقة</h3>
          {held.map((h) => (
            <div key={h.id} className="split" style={{ marginBottom: 8, alignItems: 'center' }}>
              <span>
                {h.invoice_no} — {h.held_label || 'بدون وسم'} — {money(h.total)}
              </span>
              <button className="btn secondary" onClick={() => void resume(h.id)}>
                إتمام
              </button>
              <button className="btn ghost" onClick={() => void window.pharmacy.cancelHeld(h.id).then(refreshHeld)}>
                إلغاء
              </button>
            </div>
          ))}
          {!held.length && <div className="muted">لا توجد فواتير معلّقة</div>}

          <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '16px 0' }} />
          <h3 style={{ marginTop: 0 }}>مرتجع فاتورة</h3>
          <div className="split">
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="رقم الفاتورة مثل INV-1001"
              value={returnInvoice}
              onChange={(e) => setReturnInvoice(e.target.value)}
            />
            <button className="btn danger" onClick={() => void doReturn()}>
              إرجاع كامل
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

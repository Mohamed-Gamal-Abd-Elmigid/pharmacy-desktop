import { useEffect, useState } from 'react'
import { daysAgo, money, today } from '../lib/format'

export function ReportsPage() {
  const [from, setFrom] = useState(daysAgo(30))
  const [to, setTo] = useState(today())
  const [sales, setSales] = useState<{
    rows: Array<{ day: string; invoices: number; total: number }>
    byMethod: Array<{ payment_method: string; total: number; cnt: number }>
    topProducts: Array<{ name: string; qty: number; revenue: number }>
    summary: { sales_total: number; cogs: number; gross_profit: number; expenses: number; net: number }
  } | null>(null)
  const [stock, setStock] = useState<{ value: number; low: unknown[] } | null>(null)
  const [expiry, setExpiry] = useState<Array<{ product_name: string; batch_no: string; days_left: number; quantity: number }>>([])

  async function load() {
    setSales((await window.pharmacy.salesReport(from, to)) as NonNullable<typeof sales>)
    setStock((await window.pharmacy.stockReport()) as { value: number; low: unknown[] })
    const exp = (await window.pharmacy.expiryReport(90)) as {
      batches: Array<{ product_name: string; batch_no: string; days_left: number; quantity: number }>
    }
    setExpiry(exp.batches)
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>التقارير</h2>
          <p>مبيعات · ربح · مخزون · صلاحية</p>
        </div>
        <div className="toolbar">
          <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <button className="btn" onClick={() => void load()}>
            تحديث
          </button>
        </div>
      </div>

      {sales && (
        <>
          <div className="grid grid-4" style={{ marginBottom: 12 }}>
            <div className="card stat">
              <div className="label">المبيعات</div>
              <div className="value">{money(sales.summary.sales_total)}</div>
            </div>
            <div className="card stat">
              <div className="label">تكلفة البضاعة</div>
              <div className="value">{money(sales.summary.cogs)}</div>
            </div>
            <div className="card stat ok">
              <div className="label">مجمل الربح</div>
              <div className="value">{money(sales.summary.gross_profit)}</div>
            </div>
            <div className="card stat">
              <div className="label">صافي بعد المصروفات</div>
              <div className="value">{money(sales.summary.net)}</div>
            </div>
          </div>
          <div className="grid grid-2">
            <div className="card">
              <h3 style={{ marginTop: 0 }}>المبيعات يومياً</h3>
              <table>
                <thead>
                  <tr>
                    <th>اليوم</th>
                    <th>فواتير</th>
                    <th>الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.rows.map((r) => (
                    <tr key={r.day}>
                      <td>{r.day}</td>
                      <td>{r.invoices}</td>
                      <td>{money(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>أعلى الأصناف مبيعاً</h3>
              <table>
                <thead>
                  <tr>
                    <th>صنف</th>
                    <th>كمية</th>
                    <th>إيراد</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.topProducts.map((r) => (
                    <tr key={r.name}>
                      <td>{r.name}</td>
                      <td>{r.qty}</td>
                      <td>{money(r.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h4>حسب طريقة الدفع</h4>
              <ul>
                {sales.byMethod.map((m) => (
                  <li key={m.payment_method}>
                    {m.payment_method}: {m.cnt} فاتورة — {money(m.total)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}

      <div className="grid grid-2" style={{ marginTop: 12 }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>المخزون</h3>
          <p>
            قيمة المخزون التقريبية: <strong>{money(stock?.value ?? 0)}</strong>
          </p>
          <p className="muted">أصناف تحت حد الطلب: {stock?.low.length ?? 0}</p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>تقرير الصلاحية</h3>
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
              {expiry.slice(0, 15).map((b) => (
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
  )
}

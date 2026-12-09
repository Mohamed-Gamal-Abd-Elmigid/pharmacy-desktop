import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { money } from '../lib/format'

type Dash = {
  today: { invoices: number; total: number }
  lowCount: number
  expiryCount: number
  openShortages: number
  debtors: number
  low: Array<{ name: string; stock: number; reorder_point: number }>
  expiry: Array<{ product_name: string; batch_no: string; expiry_date: string; days_left: number }>
}

export function DashboardPage() {
  const [data, setData] = useState<Dash | null>(null)
  const [settings, setSettings] = useState<Record<string, string>>({})

  useEffect(() => {
    void (async () => {
      setData((await window.pharmacy.dashboard()) as Dash)
      setSettings(await window.pharmacy.getSettings())
    })()
  }, [])

  if (!data) return <div className="muted">جاري التحميل...</div>

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>{settings.pharmacy_name || 'الصيدلية'}</h2>
          <p>ملخص اليوم والتنبيهات — العمل أوفلاين بالكامل</p>
        </div>
        <div className="toolbar">
          <Link className="btn" to="/pos">
            فتح نقطة البيع
          </Link>
        </div>
      </div>

      <div className="grid grid-4">
        <div className="card stat ok">
          <div className="label">مبيعات اليوم</div>
          <div className="value">{money(data.today.total)}</div>
          <div className="muted">{data.today.invoices} فاتورة</div>
        </div>
        <div className="card stat warn">
          <div className="label">نواقص / حد إعادة الطلب</div>
          <div className="value">{data.lowCount}</div>
        </div>
        <div className="card stat danger">
          <div className="label">قرب انتهاء الصلاحية</div>
          <div className="value">{data.expiryCount}</div>
        </div>
        <div className="card stat">
          <div className="label">ديون العملاء</div>
          <div className="value">{money(data.debtors)}</div>
          <div className="muted">{data.openShortages} طلب في دفتر النواقص</div>
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>أصناف منخفضة المخزون</h3>
          <table>
            <thead>
              <tr>
                <th>الصنف</th>
                <th>المخزون</th>
                <th>حد الطلب</th>
              </tr>
            </thead>
            <tbody>
              {data.low.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>
                    <span className="badge warn">{r.stock}</span>
                  </td>
                  <td>{r.reorder_point}</td>
                </tr>
              ))}
              {!data.low.length && (
                <tr>
                  <td colSpan={3} className="muted">
                    لا توجد تنبيهات
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>تنبيهات الصلاحية</h3>
          <table>
            <thead>
              <tr>
                <th>الصنف</th>
                <th>تشغيلة</th>
                <th>متبقي</th>
              </tr>
            </thead>
            <tbody>
              {data.expiry.map((r) => (
                <tr key={`${r.product_name}-${r.batch_no}`}>
                  <td>{r.product_name}</td>
                  <td>{r.batch_no}</td>
                  <td>
                    <span className={`badge ${r.days_left < 30 ? 'danger' : 'warn'}`}>
                      {r.days_left} يوم
                    </span>
                  </td>
                </tr>
              ))}
              {!data.expiry.length && (
                <tr>
                  <td colSpan={3} className="muted">
                    لا توجد تشغيلات قريبة الانتهاء
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

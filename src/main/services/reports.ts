import { getDb } from '../db'
import { listBatches, lowStock } from './products'
import { accountsSummary } from './accounts'

export function salesReport(from: string, to: string) {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT date(created_at) AS day,
        COUNT(*) AS invoices,
        COALESCE(SUM(total),0) AS total,
        COALESCE(SUM(discount),0) AS discount
       FROM sales
       WHERE status IN ('completed','returned')
         AND date(created_at) BETWEEN date(?) AND date(?)
       GROUP BY date(created_at)
       ORDER BY day`
    )
    .all(from, to)

  const byMethod = db
    .prepare(
      `SELECT payment_method, COUNT(*) AS cnt, COALESCE(SUM(total),0) AS total
       FROM sales WHERE status IN ('completed','returned')
         AND date(created_at) BETWEEN date(?) AND date(?)
       GROUP BY payment_method`
    )
    .all(from, to)

  const topProducts = db
    .prepare(
      `SELECT p.name, SUM(si.quantity - si.returned_qty) AS qty, SUM(si.line_total) AS revenue
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       JOIN products p ON p.id = si.product_id
       WHERE s.status IN ('completed','returned')
         AND date(s.created_at) BETWEEN date(?) AND date(?)
       GROUP BY p.id ORDER BY qty DESC LIMIT 10`
    )
    .all(from, to)

  return { rows, byMethod, topProducts, summary: accountsSummary(from, to) }
}

export function profitReport(from: string, to: string) {
  return accountsSummary(from, to)
}

export function stockReport() {
  const db = getDb()
  const stock = db
    .prepare(
      `SELECT p.id, p.name, p.barcode, p.sale_price, p.cost_price, p.reorder_point,
        COALESCE(SUM(b.quantity),0) AS stock,
        COALESCE(SUM(b.quantity * b.cost_price),0) AS stock_value
       FROM products p
       LEFT JOIN batches b ON b.product_id = p.id
       WHERE p.active=1
       GROUP BY p.id
       ORDER BY p.name`
    )
    .all()
  const value = (stock as Array<{ stock_value: number }>).reduce((s, r) => s + r.stock_value, 0)
  return { stock, value, low: lowStock() }
}

export function expiryReport(days = 90) {
  return { batches: listBatches({ expiringDays: days }), days }
}

export function dashboard() {
  const db = getDb()
  const today = db
    .prepare(
      `SELECT COUNT(*) AS invoices, COALESCE(SUM(total),0) AS total
       FROM sales WHERE status='completed' AND date(created_at)=date('now')`
    )
    .get() as { invoices: number; total: number }

  const low = lowStock()
  const expiry = listBatches({ expiringDays: 90 })
  const openShortages = db
    .prepare(`SELECT COUNT(*) AS c FROM shortages WHERE status='open'`)
    .get() as { c: number }
  const debtors = db.prepare(`SELECT COALESCE(SUM(balance),0) AS d FROM customers`).get() as {
    d: number
  }

  return {
    today,
    lowCount: low.length,
    expiryCount: expiry.length,
    openShortages: openShortages.c,
    debtors: debtors.d,
    low: low.slice(0, 5),
    expiry: expiry.slice(0, 5)
  }
}

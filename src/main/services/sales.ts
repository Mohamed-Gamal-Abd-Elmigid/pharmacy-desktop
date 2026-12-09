import { getDb } from '../db'
import { pickBatchFifo } from './products'

export type CartLine = {
  product_id: number
  quantity: number
  unit_price: number
  discount?: number
}

function nextInvoiceNo(): string {
  const db = getDb()
  const prefix =
    (db.prepare(`SELECT value FROM settings WHERE key='invoice_prefix'`).get() as { value: string } | undefined)
      ?.value ?? 'INV'
  const row = db.prepare(`SELECT COUNT(*) AS c FROM sales`).get() as { c: number }
  return `${prefix}-${1000 + row.c + 1}`
}

export function listSales(limit = 100) {
  return getDb()
    .prepare(
      `SELECT s.*, c.name AS customer_name, u.display_name AS cashier_name
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       LEFT JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC LIMIT ?`
    )
    .all(limit)
}

export function getSale(id: number) {
  const db = getDb()
  const sale = db
    .prepare(
      `SELECT s.*, c.name AS customer_name, u.display_name AS cashier_name
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       LEFT JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`
    )
    .get(id)
  const items = db
    .prepare(
      `SELECT si.*, p.name AS product_name, p.barcode, b.batch_no, b.expiry_date
       FROM sale_items si
       JOIN products p ON p.id = si.product_id
       LEFT JOIN batches b ON b.id = si.batch_id
       WHERE si.sale_id = ?`
    )
    .all(id)
  return { sale, items }
}

export function listHeld() {
  return getDb()
    .prepare(
      `SELECT s.*, c.name AS customer_name FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       WHERE s.status = 'held' ORDER BY s.created_at DESC`
    )
    .all()
}

export function checkout(payload: {
  lines: CartLine[]
  customer_id?: number | null
  user_id: number
  shift_id?: number | null
  payment_method: 'cash' | 'card' | 'credit' | 'mixed'
  discount?: number
  paid: number
  notes?: string
  hold?: boolean
  held_label?: string
}) {
  const db = getDb()
  if (!payload.lines.length) throw new Error('السلة فارغة')

  const run = db.transaction(() => {
    let subtotal = 0
    const expanded: Array<{
      product_id: number
      batch_id: number
      quantity: number
      unit_price: number
      cost_price: number
      discount: number
      line_total: number
    }> = []

    for (const line of payload.lines) {
      const picks = pickBatchFifo(line.product_id, line.quantity)
      const lineDiscount = line.discount ?? 0
      for (const pick of picks) {
        const lineTotal = pick.quantity * line.unit_price - lineDiscount * (pick.quantity / line.quantity)
        subtotal += lineTotal
        expanded.push({
          product_id: line.product_id,
          batch_id: pick.batch_id,
          quantity: pick.quantity,
          unit_price: line.unit_price,
          cost_price: pick.cost_price,
          discount: 0,
          line_total: lineTotal
        })
      }
    }

    const discount = payload.discount ?? 0
    const total = Math.max(0, subtotal - discount)
    const status = payload.hold ? 'held' : 'completed'
    const paid = payload.hold ? 0 : payload.paid
    const changeDue = payload.hold ? 0 : Math.max(0, paid - total)

    if (!payload.hold && payload.payment_method === 'credit') {
      if (!payload.customer_id) throw new Error('اختر عميلاً للبيع الآجل')
      const cust = db.prepare(`SELECT * FROM customers WHERE id=?`).get(payload.customer_id) as {
        balance: number
        credit_limit: number
        name: string
      }
      if (cust.balance + total > cust.credit_limit && cust.credit_limit > 0) {
        throw new Error(`تجاوز حد الائتمان للعميل ${cust.name}`)
      }
    }

    const invoiceNo = nextInvoiceNo()
    const result = db
      .prepare(
        `INSERT INTO sales (invoice_no, customer_id, user_id, shift_id, status, payment_method,
          subtotal, discount, tax, total, paid, change_due, notes, held_label, completed_at)
         VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?,?,?)`
      )
      .run(
        invoiceNo,
        payload.customer_id ?? null,
        payload.user_id,
        payload.shift_id ?? null,
        status,
        payload.payment_method,
        subtotal,
        discount,
        total,
        paid,
        changeDue,
        payload.notes ?? null,
        payload.held_label ?? null,
        payload.hold ? null : new Date().toISOString().slice(0, 19).replace('T', ' ')
      )

    const saleId = Number(result.lastInsertRowid)
    const insertItem = db.prepare(
      `INSERT INTO sale_items (sale_id, product_id, batch_id, quantity, unit_price, cost_price, discount, line_total)
       VALUES (?,?,?,?,?,?,?,?)`
    )
    const decBatch = db.prepare(`UPDATE batches SET quantity = quantity - ? WHERE id = ?`)

    for (const e of expanded) {
      insertItem.run(
        saleId,
        e.product_id,
        e.batch_id,
        e.quantity,
        e.unit_price,
        e.cost_price,
        e.discount,
        e.line_total
      )
      if (!payload.hold) decBatch.run(e.quantity, e.batch_id)
    }

    if (!payload.hold && payload.payment_method === 'credit' && payload.customer_id) {
      db.prepare(`UPDATE customers SET balance = balance + ? WHERE id = ?`).run(total, payload.customer_id)
      db.prepare(`UPDATE customers SET loyalty_points = loyalty_points + ? WHERE id = ?`).run(
        Math.floor(total / 10),
        payload.customer_id
      )
    } else if (!payload.hold && payload.customer_id) {
      db.prepare(`UPDATE customers SET loyalty_points = loyalty_points + ? WHERE id = ?`).run(
        Math.floor(total / 10),
        payload.customer_id
      )
    }

    return getSale(saleId)
  })

  return run()
}

export function resumeHeld(saleId: number, payload: { paid: number; payment_method: string; user_id: number }) {
  const db = getDb()
  const run = db.transaction(() => {
    const sale = db.prepare(`SELECT * FROM sales WHERE id=? AND status='held'`).get(saleId) as
      | { id: number; total: number; customer_id: number | null }
      | undefined
    if (!sale) throw new Error('الفاتورة المعلّقة غير موجودة')
    const items = db.prepare(`SELECT * FROM sale_items WHERE sale_id=?`).all(saleId) as Array<{
      batch_id: number
      quantity: number
    }>
    const decBatch = db.prepare(`UPDATE batches SET quantity = quantity - ? WHERE id = ?`)
    for (const it of items) {
      const batch = db.prepare(`SELECT quantity FROM batches WHERE id=?`).get(it.batch_id) as { quantity: number }
      if (batch.quantity < it.quantity) throw new Error('المخزون غير كافٍ لإتمام الفاتورة المعلّقة')
      decBatch.run(it.quantity, it.batch_id)
    }
    const changeDue = Math.max(0, payload.paid - sale.total)
    db.prepare(
      `UPDATE sales SET status='completed', payment_method=?, paid=?, change_due=?, user_id=?,
        completed_at=datetime('now'), held_label=NULL WHERE id=?`
    ).run(payload.payment_method, payload.paid, changeDue, payload.user_id, saleId)
    return getSale(saleId)
  })
  return run()
}

export function cancelHeld(saleId: number) {
  const db = getDb()
  db.prepare(`UPDATE sales SET status='void' WHERE id=? AND status='held'`).run(saleId)
  return { ok: true }
}

export function returnSale(payload: {
  sale_id: number
  user_id: number
  reason?: string
  items: Array<{ sale_item_id: number; quantity: number }>
}) {
  const db = getDb()
  const run = db.transaction(() => {
    let totalRefund = 0
    const ret = db
      .prepare(`INSERT INTO sale_returns (sale_id, user_id, total_refund, reason) VALUES (?,?,0,?)`)
      .run(payload.sale_id, payload.user_id, payload.reason ?? null)
    const returnId = Number(ret.lastInsertRowid)

    for (const item of payload.items) {
      const si = db.prepare(`SELECT * FROM sale_items WHERE id=?`).get(item.sale_item_id) as {
        id: number
        quantity: number
        returned_qty: number
        unit_price: number
        batch_id: number
        line_total: number
      }
      const available = si.quantity - si.returned_qty
      if (item.quantity <= 0 || item.quantity > available) throw new Error('كمية المرتجع غير صالحة')
      const refund = (si.line_total / si.quantity) * item.quantity
      totalRefund += refund
      db.prepare(
        `INSERT INTO sale_return_items (return_id, sale_item_id, quantity, refund_amount) VALUES (?,?,?,?)`
      ).run(returnId, item.sale_item_id, item.quantity, refund)
      db.prepare(`UPDATE sale_items SET returned_qty = returned_qty + ? WHERE id=?`).run(
        item.quantity,
        item.sale_item_id
      )
      db.prepare(`UPDATE batches SET quantity = quantity + ? WHERE id=?`).run(item.quantity, si.batch_id)
    }

    db.prepare(`UPDATE sale_returns SET total_refund=? WHERE id=?`).run(totalRefund, returnId)
    const sale = db.prepare(`SELECT * FROM sales WHERE id=?`).get(payload.sale_id) as {
      customer_id: number | null
      payment_method: string
      total: number
    }
    if (sale.payment_method === 'credit' && sale.customer_id) {
      db.prepare(`UPDATE customers SET balance = MAX(0, balance - ?) WHERE id=?`).run(
        totalRefund,
        sale.customer_id
      )
    }
    db.prepare(`UPDATE sales SET status='returned' WHERE id=?`).run(payload.sale_id)
    return { returnId, totalRefund }
  })
  return run()
}

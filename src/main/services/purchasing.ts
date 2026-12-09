import { getDb } from '../db'

export function listSuppliers() {
  return getDb().prepare(`SELECT * FROM suppliers WHERE active=1 ORDER BY name`).all()
}

export function upsertSupplier(input: {
  id?: number
  name: string
  phone?: string
  address?: string
  notes?: string
}) {
  const db = getDb()
  if (input.id) {
    db.prepare(`UPDATE suppliers SET name=?, phone=?, address=?, notes=? WHERE id=?`).run(
      input.name,
      input.phone ?? null,
      input.address ?? null,
      input.notes ?? null,
      input.id
    )
    return input.id
  }
  const r = db
    .prepare(`INSERT INTO suppliers (name, phone, address, notes) VALUES (?,?,?,?)`)
    .run(input.name, input.phone ?? null, input.address ?? null, input.notes ?? null)
  return Number(r.lastInsertRowid)
}

export function listPurchases(limit = 50) {
  return getDb()
    .prepare(
      `SELECT p.*, s.name AS supplier_name, u.display_name AS user_name
       FROM purchases p
       LEFT JOIN suppliers s ON s.id = p.supplier_id
       LEFT JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC LIMIT ?`
    )
    .all(limit)
}

export function getPurchase(id: number) {
  const db = getDb()
  const purchase = db
    .prepare(
      `SELECT p.*, s.name AS supplier_name FROM purchases p
       LEFT JOIN suppliers s ON s.id = p.supplier_id WHERE p.id=?`
    )
    .get(id)
  const items = db
    .prepare(
      `SELECT pi.*, pr.name AS product_name FROM purchase_items pi
       JOIN products pr ON pr.id = pi.product_id WHERE pi.purchase_id=?`
    )
    .all(id)
  return { purchase, items }
}

export function receivePurchase(payload: {
  supplier_id: number
  invoice_no?: string
  notes?: string
  user_id: number
  paid?: number
  items: Array<{
    product_id: number
    batch_no: string
    expiry_date: string
    quantity: number
    cost_price: number
  }>
}) {
  const db = getDb()
  if (!payload.items.length) throw new Error('أضف أصنافاً للفاتورة')

  const run = db.transaction(() => {
    const total = payload.items.reduce((s, i) => s + i.quantity * i.cost_price, 0)
    const paid = payload.paid ?? total
    const r = db
      .prepare(
        `INSERT INTO purchases (supplier_id, invoice_no, status, total_cost, paid, notes, user_id, received_at)
         VALUES (?,?,'received',?,?,?,?,datetime('now'))`
      )
      .run(
        payload.supplier_id,
        payload.invoice_no ?? null,
        total,
        paid,
        payload.notes ?? null,
        payload.user_id
      )
    const purchaseId = Number(r.lastInsertRowid)
    const insertItem = db.prepare(
      `INSERT INTO purchase_items (purchase_id, product_id, batch_no, expiry_date, quantity, cost_price, line_total)
       VALUES (?,?,?,?,?,?,?)`
    )
    const findBatch = db.prepare(`SELECT id, quantity FROM batches WHERE product_id=? AND batch_no=?`)
    const updateBatch = db.prepare(
      `UPDATE batches SET quantity = quantity + ?, cost_price=?, expiry_date=? WHERE id=?`
    )
    const insertBatch = db.prepare(
      `INSERT INTO batches (product_id, batch_no, expiry_date, quantity, cost_price, purchase_item_id)
       VALUES (?,?,?,?,?,?)`
    )
    const updateProductCost = db.prepare(
      `UPDATE products SET cost_price=?, updated_at=datetime('now') WHERE id=?`
    )

    for (const item of payload.items) {
      const lineTotal = item.quantity * item.cost_price
      const ir = insertItem.run(
        purchaseId,
        item.product_id,
        item.batch_no,
        item.expiry_date,
        item.quantity,
        item.cost_price,
        lineTotal
      )
      const purchaseItemId = Number(ir.lastInsertRowid)
      const existing = findBatch.get(item.product_id, item.batch_no) as
        | { id: number; quantity: number }
        | undefined
      if (existing) {
        updateBatch.run(item.quantity, item.cost_price, item.expiry_date, existing.id)
      } else {
        insertBatch.run(
          item.product_id,
          item.batch_no,
          item.expiry_date,
          item.quantity,
          item.cost_price,
          purchaseItemId
        )
      }
      updateProductCost.run(item.cost_price, item.product_id)
    }

    const due = total - paid
    if (due > 0) {
      db.prepare(`UPDATE suppliers SET balance = balance + ? WHERE id=?`).run(due, payload.supplier_id)
    }

    return getPurchase(purchaseId)
  })

  return run()
}

export function listShortages() {
  return getDb()
    .prepare(
      `SELECT sh.*, u.display_name AS requester
       FROM shortages sh LEFT JOIN users u ON u.id = sh.requested_by
       ORDER BY CASE sh.status WHEN 'open' THEN 0 WHEN 'ordered' THEN 1 ELSE 2 END, sh.created_at DESC`
    )
    .all()
}

export function addShortage(input: {
  product_id?: number | null
  product_name: string
  notes?: string
  requested_by: number
}) {
  const r = getDb()
    .prepare(
      `INSERT INTO shortages (product_id, product_name, notes, requested_by) VALUES (?,?,?,?)`
    )
    .run(input.product_id ?? null, input.product_name, input.notes ?? null, input.requested_by)
  return Number(r.lastInsertRowid)
}

export function updateShortageStatus(id: number, status: 'open' | 'ordered' | 'closed') {
  const db = getDb()
  if (status === 'closed') {
    db.prepare(`UPDATE shortages SET status=?, closed_at=datetime('now') WHERE id=?`).run(status, id)
  } else {
    db.prepare(`UPDATE shortages SET status=? WHERE id=?`).run(status, id)
  }
  return { ok: true }
}

export function reorderSuggestions() {
  return getDb()
    .prepare(
      `SELECT p.id, p.name, p.barcode, p.reorder_point, p.cost_price, p.sale_price,
        COALESCE(SUM(b.quantity),0) AS stock,
        MAX(0, p.reorder_point * 2 - COALESCE(SUM(b.quantity),0)) AS suggest_qty
       FROM products p
       LEFT JOIN batches b ON b.product_id = p.id
       WHERE p.active = 1
       GROUP BY p.id
       HAVING stock <= p.reorder_point
       ORDER BY stock ASC`
    )
    .all()
}

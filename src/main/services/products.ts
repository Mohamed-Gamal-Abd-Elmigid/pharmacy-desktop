import { getDb } from '../db'

export type ProductInput = {
  name: string
  name_en?: string
  barcode?: string
  sku?: string
  category_id?: number | null
  unit?: string
  sale_price: number
  cost_price: number
  reorder_point?: number
  tax_rate?: number
  notes?: string
  active?: number
}

export function listProducts(q?: string) {
  const db = getDb()
  if (q && q.trim()) {
    const like = `%${q.trim()}%`
    return db
      .prepare(
        `SELECT p.*, c.name AS category_name,
          COALESCE((SELECT SUM(b.quantity) FROM batches b WHERE b.product_id = p.id), 0) AS stock
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.name LIKE ? OR IFNULL(p.name_en,'') LIKE ? OR IFNULL(p.barcode,'') LIKE ? OR IFNULL(p.sku,'') LIKE ?
         ORDER BY p.name`
      )
      .all(like, like, like, like)
  }
  return db
    .prepare(
      `SELECT p.*, c.name AS category_name,
        COALESCE((SELECT SUM(b.quantity) FROM batches b WHERE b.product_id = p.id), 0) AS stock
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ORDER BY p.name`
    )
    .all()
}

export function findByBarcode(barcode: string) {
  const db = getDb()
  return db
    .prepare(
      `SELECT p.*, c.name AS category_name,
        COALESCE((SELECT SUM(b.quantity) FROM batches b WHERE b.product_id = p.id), 0) AS stock
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.barcode = ? AND p.active = 1`
    )
    .get(barcode)
}

export function getProduct(id: number) {
  const db = getDb()
  const product = db
    .prepare(
      `SELECT p.*, c.name AS category_name,
        COALESCE((SELECT SUM(b.quantity) FROM batches b WHERE b.product_id = p.id), 0) AS stock
       FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`
    )
    .get(id)
  const batches = db
    .prepare(`SELECT * FROM batches WHERE product_id = ? ORDER BY expiry_date`)
    .all(id)
  return { product, batches }
}

export function upsertProduct(input: ProductInput & { id?: number }) {
  const db = getDb()
  if (input.id) {
    db.prepare(
      `UPDATE products SET name=?, name_en=?, barcode=?, sku=?, category_id=?, unit=?,
        sale_price=?, cost_price=?, reorder_point=?, tax_rate=?, notes=?, active=?,
        updated_at=datetime('now') WHERE id=?`
    ).run(
      input.name,
      input.name_en ?? null,
      input.barcode || null,
      input.sku ?? null,
      input.category_id ?? null,
      input.unit ?? 'علبة',
      input.sale_price,
      input.cost_price,
      input.reorder_point ?? 5,
      input.tax_rate ?? 0,
      input.notes ?? null,
      input.active ?? 1,
      input.id
    )
    return input.id
  }
  const r = db
    .prepare(
      `INSERT INTO products (name, name_en, barcode, sku, category_id, unit, sale_price, cost_price, reorder_point, tax_rate, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(
      input.name,
      input.name_en ?? null,
      input.barcode || null,
      input.sku ?? null,
      input.category_id ?? null,
      input.unit ?? 'علبة',
      input.sale_price,
      input.cost_price,
      input.reorder_point ?? 5,
      input.tax_rate ?? 0,
      input.notes ?? null
    )
  return Number(r.lastInsertRowid)
}

export function listCategories() {
  return getDb().prepare(`SELECT * FROM categories ORDER BY name`).all()
}

export function listBatches(opts?: { expiringDays?: number; lowOnly?: boolean }) {
  const db = getDb()
  const days = opts?.expiringDays ?? 90
  return db
    .prepare(
      `SELECT b.*, p.name AS product_name, p.barcode, p.reorder_point,
        CAST(julianday(b.expiry_date) - julianday('now') AS INTEGER) AS days_left
       FROM batches b
       JOIN products p ON p.id = b.product_id
       WHERE b.quantity > 0
         AND (julianday(b.expiry_date) - julianday('now') <= ?)
       ORDER BY b.expiry_date`
    )
    .all(days)
}

export function lowStock() {
  return getDb()
    .prepare(
      `SELECT p.*, COALESCE(SUM(b.quantity),0) AS stock
       FROM products p
       LEFT JOIN batches b ON b.product_id = p.id
       WHERE p.active = 1
       GROUP BY p.id
       HAVING stock <= p.reorder_point
       ORDER BY stock ASC`
    )
    .all()
}

export function pickBatchFifo(productId: number, qty: number) {
  const db = getDb()
  const batches = db
    .prepare(
      `SELECT * FROM batches WHERE product_id = ? AND quantity > 0 ORDER BY expiry_date ASC`
    )
    .all(productId) as Array<{ id: number; quantity: number; cost_price: number; batch_no: string }>

  let remaining = qty
  const picks: Array<{ batch_id: number; quantity: number; cost_price: number; batch_no: string }> = []
  for (const b of batches) {
    if (remaining <= 0) break
    const take = Math.min(b.quantity, remaining)
    picks.push({ batch_id: b.id, quantity: take, cost_price: b.cost_price, batch_no: b.batch_no })
    remaining -= take
  }
  if (remaining > 0) throw new Error('الكمية غير متوفرة في المخزون')
  return picks
}

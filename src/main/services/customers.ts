import { getDb } from '../db'

export function listCustomers(q?: string) {
  const db = getDb()
  if (q?.trim()) {
    const like = `%${q.trim()}%`
    return db
      .prepare(
        `SELECT * FROM customers WHERE active=1 AND (name LIKE ? OR IFNULL(phone,'') LIKE ?) ORDER BY name`
      )
      .all(like, like)
  }
  return db.prepare(`SELECT * FROM customers WHERE active=1 ORDER BY name`).all()
}

export function upsertCustomer(input: {
  id?: number
  name: string
  phone?: string
  address?: string
  notes?: string
  credit_limit?: number
}) {
  const db = getDb()
  if (input.id) {
    db.prepare(
      `UPDATE customers SET name=?, phone=?, address=?, notes=?, credit_limit=? WHERE id=?`
    ).run(
      input.name,
      input.phone ?? null,
      input.address ?? null,
      input.notes ?? null,
      input.credit_limit ?? 0,
      input.id
    )
    return input.id
  }
  const r = db
    .prepare(
      `INSERT INTO customers (name, phone, address, notes, credit_limit) VALUES (?,?,?,?,?)`
    )
    .run(
      input.name,
      input.phone ?? null,
      input.address ?? null,
      input.notes ?? null,
      input.credit_limit ?? 0
    )
  return Number(r.lastInsertRowid)
}

export function getCustomerDebtors() {
  return getDb()
    .prepare(`SELECT * FROM customers WHERE balance > 0 ORDER BY balance DESC`)
    .all()
}

export function receiveCustomerPayment(payload: {
  customer_id: number
  amount: number
  method?: string
  notes?: string
  user_id: number
}) {
  const db = getDb()
  if (payload.amount <= 0) throw new Error('المبلغ غير صالح')
  const run = db.transaction(() => {
    const cust = db.prepare(`SELECT balance FROM customers WHERE id=?`).get(payload.customer_id) as
      | { balance: number }
      | undefined
    if (!cust) throw new Error('العميل غير موجود')
    const amount = Math.min(payload.amount, cust.balance)
    db.prepare(
      `INSERT INTO customer_payments (customer_id, amount, method, notes, user_id) VALUES (?,?,?,?,?)`
    ).run(
      payload.customer_id,
      amount,
      payload.method ?? 'cash',
      payload.notes ?? null,
      payload.user_id
    )
    db.prepare(`UPDATE customers SET balance = balance - ? WHERE id=?`).run(amount, payload.customer_id)
    return db.prepare(`SELECT * FROM customers WHERE id=?`).get(payload.customer_id)
  })
  return run()
}

export function listCustomerPayments(customerId: number) {
  return getDb()
    .prepare(
      `SELECT cp.*, u.display_name AS user_name FROM customer_payments cp
       LEFT JOIN users u ON u.id = cp.user_id
       WHERE cp.customer_id=? ORDER BY cp.created_at DESC`
    )
    .all(customerId)
}

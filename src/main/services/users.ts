import { getDb } from '../db'

export function listUsers() {
  return getDb()
    .prepare(`SELECT id, username, display_name, role, active, created_at FROM users ORDER BY id`)
    .all()
}

export function login(username: string, pin: string) {
  const user = getDb()
    .prepare(
      `SELECT id, username, display_name, role, active FROM users WHERE username=? AND pin=? AND active=1`
    )
    .get(username, pin)
  if (!user) throw new Error('بيانات الدخول غير صحيحة')
  return user
}

export function upsertUser(input: {
  id?: number
  username: string
  display_name: string
  pin: string
  role: 'admin' | 'pharmacist' | 'cashier'
  active?: number
}) {
  const db = getDb()
  if (input.id) {
    db.prepare(
      `UPDATE users SET username=?, display_name=?, pin=?, role=?, active=? WHERE id=?`
    ).run(
      input.username,
      input.display_name,
      input.pin,
      input.role,
      input.active ?? 1,
      input.id
    )
    return input.id
  }
  const r = db
    .prepare(`INSERT INTO users (username, display_name, pin, role) VALUES (?,?,?,?)`)
    .run(input.username, input.display_name, input.pin, input.role)
  return Number(r.lastInsertRowid)
}

export function openShift(userId: number, openingCash: number) {
  const db = getDb()
  const open = db
    .prepare(`SELECT * FROM shifts WHERE user_id=? AND status='open'`)
    .get(userId)
  if (open) throw new Error('لديك وردية مفتوحة بالفعل')
  const r = db
    .prepare(`INSERT INTO shifts (user_id, opening_cash) VALUES (?,?)`)
    .run(userId, openingCash)
  return Number(r.lastInsertRowid)
}

export function getOpenShift(userId: number) {
  return getDb()
    .prepare(`SELECT * FROM shifts WHERE user_id=? AND status='open' ORDER BY id DESC LIMIT 1`)
    .get(userId)
}

export function closeShift(shiftId: number, closingCash: number, notes?: string) {
  const db = getDb()
  const shift = db.prepare(`SELECT * FROM shifts WHERE id=? AND status='open'`).get(shiftId) as
    | { id: number; user_id: number; opening_cash: number; opened_at: string }
    | undefined
  if (!shift) throw new Error('الوردية غير مفتوحة')

  const salesCash = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN payment_method IN ('cash','mixed') THEN paid - change_due ELSE 0 END),0) AS cash
       FROM sales WHERE shift_id=? AND status='completed'`
    )
    .get(shiftId) as { cash: number }

  const payments = db
    .prepare(
      `SELECT COALESCE(SUM(amount),0) AS amt FROM customer_payments
       WHERE user_id=? AND created_at >= ? AND method='cash'`
    )
    .get(shift.user_id, shift.opened_at) as { amt: number }

  const expected = shift.opening_cash + salesCash.cash + payments.amt
  const difference = closingCash - expected

  db.prepare(
    `UPDATE shifts SET closed_at=datetime('now'), closing_cash=?, expected_cash=?, difference=?, notes=?, status='closed'
     WHERE id=?`
  ).run(closingCash, expected, difference, notes ?? null, shiftId)

  return db.prepare(`SELECT * FROM shifts WHERE id=?`).get(shiftId)
}

export function listShifts(limit = 30) {
  return getDb()
    .prepare(
      `SELECT sh.*, u.display_name AS user_name FROM shifts sh
       JOIN users u ON u.id = sh.user_id
       ORDER BY sh.opened_at DESC LIMIT ?`
    )
    .all(limit)
}

export function rolePermissions(role: string) {
  const map: Record<string, string[]> = {
    admin: [
      'pos',
      'products',
      'purchases',
      'customers',
      'suppliers',
      'expenses',
      'reports',
      'shifts',
      'users',
      'backup',
      'settings'
    ],
    pharmacist: [
      'pos',
      'products',
      'purchases',
      'customers',
      'suppliers',
      'expenses',
      'reports',
      'shifts',
      'backup'
    ],
    cashier: ['pos', 'customers', 'shifts', 'reports']
  }
  return map[role] ?? ['pos']
}

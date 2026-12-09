import { getDb } from '../db'

export function listExpenses(limit = 100) {
  return getDb()
    .prepare(
      `SELECT e.*, u.display_name AS user_name FROM expenses e
       LEFT JOIN users u ON u.id = e.user_id
       ORDER BY e.expense_date DESC, e.id DESC LIMIT ?`
    )
    .all(limit)
}

export function addExpense(input: {
  category: string
  description?: string
  amount: number
  user_id: number
  expense_date?: string
}) {
  if (input.amount <= 0) throw new Error('المبلغ غير صالح')
  const r = getDb()
    .prepare(
      `INSERT INTO expenses (category, description, amount, user_id, expense_date) VALUES (?,?,?,?,?)`
    )
    .run(
      input.category,
      input.description ?? null,
      input.amount,
      input.user_id,
      input.expense_date ?? new Date().toISOString().slice(0, 10)
    )
  return Number(r.lastInsertRowid)
}

export function accountsSummary(from?: string, to?: string) {
  const db = getDb()
  const fromDate = from ?? '1970-01-01'
  const toDate = to ?? '2999-12-31'

  const sales = db
    .prepare(
      `SELECT COALESCE(SUM(total),0) AS sales_total,
              COALESCE(SUM(CASE WHEN payment_method!='credit' THEN paid ELSE 0 END),0) AS cash_in
       FROM sales WHERE status IN ('completed','returned')
         AND date(created_at) BETWEEN date(?) AND date(?)`
    )
    .get(fromDate, toDate) as { sales_total: number; cash_in: number }

  const cogs = db
    .prepare(
      `SELECT COALESCE(SUM(si.cost_price * (si.quantity - si.returned_qty)),0) AS cogs
       FROM sale_items si JOIN sales s ON s.id = si.sale_id
       WHERE s.status IN ('completed','returned')
         AND date(s.created_at) BETWEEN date(?) AND date(?)`
    )
    .get(fromDate, toDate) as { cogs: number }

  const expenses = db
    .prepare(
      `SELECT COALESCE(SUM(amount),0) AS expense_total FROM expenses
       WHERE date(expense_date) BETWEEN date(?) AND date(?)`
    )
    .get(fromDate, toDate) as { expense_total: number }

  const debts = db.prepare(`SELECT COALESCE(SUM(balance),0) AS debtors FROM customers`).get() as {
    debtors: number
  }
  const supplierDebt = db.prepare(`SELECT COALESCE(SUM(balance),0) AS creditors FROM suppliers`).get() as {
    creditors: number
  }

  const grossProfit = sales.sales_total - cogs.cogs
  const net = grossProfit - expenses.expense_total

  return {
    sales_total: sales.sales_total,
    cash_in: sales.cash_in,
    cogs: cogs.cogs,
    gross_profit: grossProfit,
    expenses: expenses.expense_total,
    net,
    debtors: debts.debtors,
    creditors: supplierDebt.creditors
  }
}

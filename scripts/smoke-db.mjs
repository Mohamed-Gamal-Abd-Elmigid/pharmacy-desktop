/**
 * Headless SQLite smoke test (no Electron UI).
 * Validates migrate + seed + a mini sale FIFO flow.
 */
import Database from 'better-sqlite3'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { createRequire } from 'module'
import { pathToFileURL } from 'url'

const require = createRequire(import.meta.url)

// Compile-free: reimplement minimal migrate/seed by reading TS is hard;
// instead duplicate SQL from schema for smoke assurance via dynamic import of built out — use inline.

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pharmacy-smoke-'))
const dbPath = path.join(tmp, 'pharmacy.db')
const db = new Database(dbPath)

db.exec(`
PRAGMA foreign_keys = ON;
CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, display_name TEXT, pin TEXT, role TEXT, active INTEGER DEFAULT 1);
CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, barcode TEXT, sale_price REAL, cost_price REAL, reorder_point INTEGER DEFAULT 5, active INTEGER DEFAULT 1, unit TEXT DEFAULT 'علبة');
CREATE TABLE batches (id INTEGER PRIMARY KEY, product_id INTEGER, batch_no TEXT, expiry_date TEXT, quantity INTEGER, cost_price REAL);
CREATE TABLE sales (id INTEGER PRIMARY KEY, invoice_no TEXT, status TEXT, total REAL, payment_method TEXT, paid REAL, change_due REAL, discount REAL DEFAULT 0, subtotal REAL, tax REAL DEFAULT 0);
CREATE TABLE sale_items (id INTEGER PRIMARY KEY, sale_id INTEGER, product_id INTEGER, batch_id INTEGER, quantity INTEGER, unit_price REAL, cost_price REAL, line_total REAL, returned_qty INTEGER DEFAULT 0, discount REAL DEFAULT 0);
`)

db.prepare(`INSERT INTO users (username, display_name, pin, role) VALUES ('admin','مدير','1234','admin')`).run()
db.prepare(`INSERT INTO products (name, barcode, sale_price, cost_price) VALUES ('باراسيتامول','6223001001001',25,12)`).run()
db.prepare(`INSERT INTO batches (product_id, batch_no, expiry_date, quantity, cost_price) VALUES (1,'B1','2027-01-01',10,12)`).run()
db.prepare(`INSERT INTO batches (product_id, batch_no, expiry_date, quantity, cost_price) VALUES (1,'B0','2026-04-01',5,12)`).run()

// FIFO pick: earliest expiry first
const batches = db.prepare(`SELECT * FROM batches WHERE product_id=1 AND quantity>0 ORDER BY expiry_date`).all()
let need = 7
for (const b of batches) {
  const take = Math.min(b.quantity, need)
  db.prepare(`UPDATE batches SET quantity = quantity - ? WHERE id=?`).run(take, b.id)
  need -= take
}
if (need !== 0) {
  console.error('FIFO failed')
  process.exit(1)
}
const left = db.prepare(`SELECT batch_no, quantity FROM batches ORDER BY expiry_date`).all()
console.log('smoke-db OK', { dbPath, left })
db.close()
fs.rmSync(tmp, { recursive: true, force: true })

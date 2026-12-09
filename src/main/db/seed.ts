import type Database from 'better-sqlite3'

export function seedIfEmpty(db: Database.Database): void {
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }
  if (userCount.c > 0) return

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO users (username, display_name, pin, role) VALUES
       ('admin', 'مدير النظام', '1234', 'admin'),
       ('pharma', 'الصيدلي أحمد', '1111', 'pharmacist'),
       ('cashier', 'كاشير سارة', '2222', 'cashier')`
    ).run()

    db.prepare(
      `INSERT INTO categories (name, name_en) VALUES
       ('مسكنات', 'Analgesics'),
       ('مضادات حيوية', 'Antibiotics'),
       ('فيتامينات', 'Vitamins'),
       ('جهاز هضمي', 'Digestive'),
       ('عناية شخصية', 'Personal Care'),
       ('أطفال', 'Pediatrics')`
    ).run()

    const products = [
      ['باراسيتامول 500 مجم', 'Paracetamol 500mg', '6223001001001', 'PAR500', 1, 'علبة', 25, 12, 10],
      ['إيبوبروفين 400 مجم', 'Ibuprofen 400mg', '6223001001002', 'IBU400', 1, 'علبة', 35, 18, 8],
      ['أموكسيسيلين 500 مجم', 'Amoxicillin 500mg', '6223001002001', 'AMX500', 2, 'علبة', 55, 28, 5],
      ['أوجمنتين 1 جم', 'Augmentin 1g', '6223001002002', 'AUG1G', 2, 'علبة', 120, 75, 4],
      ['فيتامين د3 5000', 'Vitamin D3 5000', '6223001003001', 'VITD5', 3, 'علبة', 90, 45, 6],
      ['مالتي فيتامين', 'Multivitamin', '6223001003002', 'MULTI', 3, 'علبة', 75, 40, 6],
      ['أوميبرازول 20 مجم', 'Omeprazole 20mg', '6223001004001', 'OME20', 4, 'علبة', 48, 22, 8],
      ['موتيليوم', 'Motilium', '6223001004002', 'MOTIL', 4, 'علبة', 42, 20, 5],
      ['شامبو طبي', 'Medicated Shampoo', '6223001005001', 'SHAMP', 5, 'زجاجة', 65, 30, 4],
      ['كريم مرطب', 'Moisturizer Cream', '6223001005002', 'CREAM', 5, 'أنبوبة', 55, 25, 5],
      ['شراب أطفال خافض حرارة', 'Pediatric Syrup', '6223001006001', 'PEDSYR', 6, 'زجاجة', 38, 18, 7],
      ['نقط أنف أطفال', 'Baby Nasal Drops', '6223001006002', 'NASAL', 6, 'زجاجة', 28, 12, 5],
      ['أسبرين 75 مجم', 'Aspirin 75mg', '6223001001003', 'ASP75', 1, 'علبة', 22, 10, 10],
      ['سيبروفلوكساسين 500', 'Ciprofloxacin 500', '6223001002003', 'CIP500', 2, 'علبة', 70, 35, 4],
      ['زنك + فيتامين سي', 'Zinc + Vitamin C', '6223001003003', 'ZINCVC', 3, 'علبة', 60, 28, 6]
    ] as const

    const insertProduct = db.prepare(
      `INSERT INTO products (name, name_en, barcode, sku, category_id, unit, sale_price, cost_price, reorder_point)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )

    for (const p of products) insertProduct.run(...p)

    const insertBatch = db.prepare(
      `INSERT INTO batches (product_id, batch_no, expiry_date, quantity, cost_price)
       VALUES (?, ?, ?, ?, ?)`
    )

    // Stock with varied expiry (some soon for alerts)
    const batchPlan: Array<[number, string, string, number, number]> = [
      [1, 'B2401', '2027-06-01', 80, 12],
      [1, 'B2412', '2026-04-15', 15, 12], // near expiry
      [2, 'B2501', '2027-01-01', 40, 18],
      [3, 'B2502', '2026-12-20', 25, 28],
      [4, 'B2503', '2027-08-01', 12, 75],
      [5, 'B2504', '2028-01-01', 30, 45],
      [6, 'B2505', '2027-05-01', 20, 40],
      [7, 'B2506', '2026-05-10', 8, 22], // near expiry + low
      [8, 'B2507', '2027-03-01', 18, 20],
      [9, 'B2508', '2027-09-01', 10, 30],
      [10, 'B2509', '2027-07-01', 14, 25],
      [11, 'B2510', '2026-06-01', 22, 18],
      [12, 'B2511', '2027-02-01', 16, 12],
      [13, 'B2512', '2027-11-01', 50, 10],
      [14, 'B2513', '2026-03-20', 6, 35], // near expiry + low
      [15, 'B2514', '2027-04-01', 24, 28]
    ]
    for (const b of batchPlan) insertBatch.run(...b)

    db.prepare(
      `INSERT INTO suppliers (name, phone, address, balance) VALUES
       ('شركة الدواء المتحدة', '01001234567', 'القاهرة — مدينة نصر', 0),
       ('فارما تريد', '01119876543', 'الجيزة — المهندسين', 1500),
       ('مصر للمستحضرات', '01223456789', 'الإسكندرية', 0)`
    ).run()

    db.prepare(
      `INSERT INTO customers (name, phone, address, credit_limit, balance, loyalty_points) VALUES
       ('محمد علي', '01005551234', 'المعادي', 2000, 350, 120),
       ('فاطمة حسن', '01112223344', 'مدينة نصر', 1000, 0, 45),
       ('أحمد محمود', '01221112233', 'الهرم', 500, 120, 10),
       ('نقدي / زبون عابر', '', '', 0, 0, 0)`
    ).run()

    db.prepare(
      `INSERT INTO shortages (product_id, product_name, notes, status, requested_by) VALUES
       (4, 'أوجمنتين 1 جم', 'طلب متكرر من الزبائن', 'open', 2),
       (NULL, 'إنسولين قلم', 'غير متوفر حالياً', 'open', 1)`
    ).run()

    db.prepare(
      `INSERT INTO expenses (category, description, amount, user_id, expense_date) VALUES
       ('إيجار', 'إيجار المحل — الشهر الحالي', 8000, 1, date('now','start of month')),
       ('كهرباء', 'فاتورة كهرباء', 650, 1, date('now','-3 days')),
       ('مستلزمات', 'أكياس وورق حراري', 220, 2, date('now','-1 days'))`
    ).run()

    db.prepare(
      `INSERT INTO settings (key, value) VALUES
       ('pharmacy_name', 'صيدلية النور'),
       ('pharmacy_phone', '0223456789'),
       ('pharmacy_address', 'شارع الثورة — القاهرة'),
       ('currency', 'ج.م'),
       ('expiry_alert_days', '90'),
       ('backup_local_path', ''),
       ('drive_backup_enabled', '0'),
       ('drive_folder_hint', 'Google Drive → صيدلية-نسخ-احتياطي (اختياري مشفّر)'),
       ('invoice_prefix', 'INV'),
       ('locale', 'ar')`
    ).run()

    // Sample completed sale for reports
    db.prepare(
      `INSERT INTO sales (invoice_no, customer_id, user_id, status, payment_method, subtotal, discount, tax, total, paid, change_due, completed_at)
       VALUES ('INV-1001', 2, 3, 'completed', 'cash', 85, 0, 0, 85, 100, 15, datetime('now','-1 days'))`
    ).run()
    db.prepare(
      `INSERT INTO sale_items (sale_id, product_id, batch_id, quantity, unit_price, cost_price, line_total)
       VALUES (1, 1, 1, 2, 25, 12, 50), (1, 7, 8, 1, 48, 22, 48)`
    ).run()
    db.prepare(`UPDATE batches SET quantity = quantity - 2 WHERE id = 1`).run()
    db.prepare(`UPDATE batches SET quantity = quantity - 1 WHERE id = 8`).run()
  })

  tx()
}

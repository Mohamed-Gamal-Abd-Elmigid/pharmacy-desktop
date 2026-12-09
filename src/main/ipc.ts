import { ipcMain } from 'electron'
import * as products from './services/products'
import * as sales from './services/sales'
import * as purchasing from './services/purchasing'
import * as customers from './services/customers'
import * as accounts from './services/accounts'
import * as users from './services/users'
import * as reports from './services/reports'
import * as backup from './services/backup'

function handle(channel: string, fn: (...args: unknown[]) => unknown) {
  ipcMain.handle(channel, async (_event, ...args) => {
    try {
      const result = await fn(...args)
      return { ok: true, data: result }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return { ok: false, error: message }
    }
  })
}

export function registerIpc(): void {
  handle('auth:login', (username, pin) => users.login(String(username), String(pin)))
  handle('users:list', () => users.listUsers())
  handle('users:upsert', (input) => users.upsertUser(input as never))
  handle('users:permissions', (role) => users.rolePermissions(String(role)))
  handle('shifts:open', (userId, cash) => users.openShift(Number(userId), Number(cash)))
  handle('shifts:current', (userId) => users.getOpenShift(Number(userId)))
  handle('shifts:close', (shiftId, cash, notes) =>
    users.closeShift(Number(shiftId), Number(cash), notes as string | undefined)
  )
  handle('shifts:list', () => users.listShifts())

  handle('products:list', (q) => products.listProducts(q as string | undefined))
  handle('products:get', (id) => products.getProduct(Number(id)))
  handle('products:upsert', (input) => products.upsertProduct(input as never))
  handle('products:barcode', (code) => products.findByBarcode(String(code)))
  handle('products:categories', () => products.listCategories())
  handle('products:low', () => products.lowStock())
  handle('products:expiry', (days) => products.listBatches({ expiringDays: Number(days ?? 90) }))

  handle('sales:list', (limit) => sales.listSales(Number(limit ?? 100)))
  handle('sales:get', (id) => sales.getSale(Number(id)))
  handle('sales:held', () => sales.listHeld())
  handle('sales:checkout', (payload) => sales.checkout(payload as never))
  handle('sales:resumeHeld', (id, payload) => sales.resumeHeld(Number(id), payload as never))
  handle('sales:cancelHeld', (id) => sales.cancelHeld(Number(id)))
  handle('sales:return', (payload) => sales.returnSale(payload as never))

  handle('suppliers:list', () => purchasing.listSuppliers())
  handle('suppliers:upsert', (input) => purchasing.upsertSupplier(input as never))
  handle('purchases:list', () => purchasing.listPurchases())
  handle('purchases:get', (id) => purchasing.getPurchase(Number(id)))
  handle('purchases:receive', (payload) => purchasing.receivePurchase(payload as never))
  handle('shortages:list', () => purchasing.listShortages())
  handle('shortages:add', (input) => purchasing.addShortage(input as never))
  handle('shortages:status', (id, status) =>
    purchasing.updateShortageStatus(Number(id), status as never)
  )
  handle('reorder:list', () => purchasing.reorderSuggestions())

  handle('customers:list', (q) => customers.listCustomers(q as string | undefined))
  handle('customers:upsert', (input) => customers.upsertCustomer(input as never))
  handle('customers:debtors', () => customers.getCustomerDebtors())
  handle('customers:pay', (payload) => customers.receiveCustomerPayment(payload as never))
  handle('customers:payments', (id) => customers.listCustomerPayments(Number(id)))

  handle('expenses:list', () => accounts.listExpenses())
  handle('expenses:add', (input) => accounts.addExpense(input as never))
  handle('accounts:summary', (from, to) =>
    accounts.accountsSummary(from as string | undefined, to as string | undefined)
  )

  handle('reports:dashboard', () => reports.dashboard())
  handle('reports:sales', (from, to) => reports.salesReport(String(from), String(to)))
  handle('reports:profit', (from, to) => reports.profitReport(String(from), String(to)))
  handle('reports:stock', () => reports.stockReport())
  handle('reports:expiry', (days) => reports.expiryReport(Number(days ?? 90)))

  handle('settings:get', () => backup.getSettings())
  handle('settings:set', (key, value) => backup.setSetting(String(key), String(value)))
  handle('backup:local', (customPath) => backup.backupLocal(customPath as string | undefined))
  handle('backup:restore', () => backup.restoreLocal())
  handle('backup:encrypted', (password) => backup.backupEncryptedToFolder(String(password), true))
  handle('backup:restoreEncrypted', () => backup.restoreEncrypted())
  handle('backup:restoreEncryptedWithPassword', (filePath, password) =>
    backup.restoreEncryptedWithPassword(String(filePath), String(password))
  )
  handle('backup:log', () => backup.listBackupLog())
}

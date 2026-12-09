import { contextBridge, ipcRenderer } from 'electron'

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }

async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  const res = (await ipcRenderer.invoke(channel, ...args)) as ApiResult<T>
  if (!res.ok) throw new Error(res.error)
  return res.data
}

const api = {
  login: (username: string, pin: string) => invoke('auth:login', username, pin),
  listUsers: () => invoke('users:list'),
  upsertUser: (input: unknown) => invoke('users:upsert', input),
  permissions: (role: string) => invoke<string[]>('users:permissions', role),
  openShift: (userId: number, cash: number) => invoke('shifts:open', userId, cash),
  currentShift: (userId: number) => invoke('shifts:current', userId),
  closeShift: (shiftId: number, cash: number, notes?: string) =>
    invoke('shifts:close', shiftId, cash, notes),
  listShifts: () => invoke('shifts:list'),

  listProducts: (q?: string) => invoke('products:list', q),
  getProduct: (id: number) => invoke('products:get', id),
  upsertProduct: (input: unknown) => invoke('products:upsert', input),
  findByBarcode: (code: string) => invoke('products:barcode', code),
  listCategories: () => invoke('products:categories'),
  lowStock: () => invoke('products:low'),
  expiryBatches: (days?: number) => invoke('products:expiry', days),

  listSales: (limit?: number) => invoke('sales:list', limit),
  getSale: (id: number) => invoke('sales:get', id),
  listHeld: () => invoke('sales:held'),
  checkout: (payload: unknown) => invoke('sales:checkout', payload),
  resumeHeld: (id: number, payload: unknown) => invoke('sales:resumeHeld', id, payload),
  cancelHeld: (id: number) => invoke('sales:cancelHeld', id),
  returnSale: (payload: unknown) => invoke('sales:return', payload),

  listSuppliers: () => invoke('suppliers:list'),
  upsertSupplier: (input: unknown) => invoke('suppliers:upsert', input),
  listPurchases: () => invoke('purchases:list'),
  getPurchase: (id: number) => invoke('purchases:get', id),
  receivePurchase: (payload: unknown) => invoke('purchases:receive', payload),
  listShortages: () => invoke('shortages:list'),
  addShortage: (input: unknown) => invoke('shortages:add', input),
  updateShortage: (id: number, status: string) => invoke('shortages:status', id, status),
  reorderList: () => invoke('reorder:list'),

  listCustomers: (q?: string) => invoke('customers:list', q),
  upsertCustomer: (input: unknown) => invoke('customers:upsert', input),
  debtors: () => invoke('customers:debtors'),
  customerPay: (payload: unknown) => invoke('customers:pay', payload),
  customerPayments: (id: number) => invoke('customers:payments', id),

  listExpenses: () => invoke('expenses:list'),
  addExpense: (input: unknown) => invoke('expenses:add', input),
  accountsSummary: (from?: string, to?: string) => invoke('accounts:summary', from, to),

  dashboard: () => invoke('reports:dashboard'),
  salesReport: (from: string, to: string) => invoke('reports:sales', from, to),
  profitReport: (from: string, to: string) => invoke('reports:profit', from, to),
  stockReport: () => invoke('reports:stock'),
  expiryReport: (days?: number) => invoke('reports:expiry', days),

  getSettings: () => invoke<Record<string, string>>('settings:get'),
  setSetting: (key: string, value: string) => invoke('settings:set', key, value),
  backupLocal: (path?: string) => invoke('backup:local', path),
  restoreLocal: () => invoke('backup:restore'),
  backupEncrypted: (password: string) => invoke('backup:encrypted', password),
  restoreEncrypted: () => invoke<{ needsPassword: boolean; path: string }>('backup:restoreEncrypted'),
  restoreEncryptedWithPassword: (filePath: string, password: string) =>
    invoke('backup:restoreEncryptedWithPassword', filePath, password),
  backupLog: () => invoke('backup:log')
}

contextBridge.exposeInMainWorld('pharmacy', api)

export type PharmacyApi = typeof api

export function money(n: number | null | undefined, suffix = 'ج.م'): string {
  const v = Number(n ?? 0)
  return `${v.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ${suffix}`
}

export function today(): string {
  return new Date().toISOString().slice(0, 10)
}

export function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

export function roleLabel(role: string): string {
  if (role === 'admin') return 'مدير'
  if (role === 'pharmacist') return 'صيدلي'
  if (role === 'cashier') return 'كاشير'
  return role
}

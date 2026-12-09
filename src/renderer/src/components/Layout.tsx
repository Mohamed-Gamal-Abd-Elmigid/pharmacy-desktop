import { NavLink, Outlet } from 'react-router-dom'
import { useSession } from '../lib/session'
import { roleLabel } from '../lib/format'

const links = [
  { to: '/', label: 'لوحة التحكم', perm: 'pos' },
  { to: '/pos', label: 'نقطة البيع', perm: 'pos' },
  { to: '/products', label: 'الأصناف والمخزون', perm: 'products' },
  { to: '/purchases', label: 'المشتريات والموردين', perm: 'purchases' },
  { to: '/customers', label: 'العملاء والديون', perm: 'customers' },
  { to: '/expenses', label: 'المصروفات', perm: 'expenses' },
  { to: '/shifts', label: 'الورديات', perm: 'shifts' },
  { to: '/reports', label: 'التقارير', perm: 'reports' },
  { to: '/users', label: 'المستخدمون', perm: 'users' },
  { to: '/backup', label: 'النسخ الاحتياطي', perm: 'backup' }
]

export function Layout() {
  const { user, permissions, shift, logout } = useSession()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <h1>صيدلية برو</h1>
          <p>نظام صيدلية أوفلاين</p>
        </div>
        <nav>
          {links
            .filter((l) => permissions.includes(l.perm) || permissions.includes('settings'))
            .map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <span className="dot" />
                {l.label}
              </NavLink>
            ))}
        </nav>
        <div className="sidebar-foot">
          <div>{user?.display_name}</div>
          <div className="muted" style={{ color: 'rgba(255,255,255,0.7)' }}>
            {roleLabel(user?.role ?? '')}
            {shift ? ' · وردية مفتوحة' : ''}
          </div>
          <button className="btn secondary" style={{ marginTop: 8, width: '100%' }} onClick={logout}>
            تسجيل الخروج
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}

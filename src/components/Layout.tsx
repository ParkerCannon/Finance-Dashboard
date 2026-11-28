import { NavLink, Outlet } from 'react-router-dom'

const navigation = [
  { to: '/', label: 'Dashboard', icon: '◧', end: true },
  { to: '/income', label: 'Income', icon: '$', end: false },
  { to: '/expenses', label: 'Expenses', icon: '≡', end: false },
  { to: '/emergency-fund', label: 'Emergency Fund', icon: '◈', end: false },
  { to: '/calculators', label: 'Calculators', icon: '∑', end: false },
  { to: '/settings', label: 'Settings', icon: '⚙', end: false },
]

export function Layout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">FT</div>
          <div>
            <strong>Finance ThinkDash</strong>
            <span>Local finance planner</span>
          </div>
        </div>

        <nav className="nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="privacy-dot" />
          <div>
            <strong>Local only</strong>
            <span>Your data stays in this browser.</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Personal finance workspace</span>
            <h1>Plan with clarity.</h1>
          </div>
          <span className="local-badge">No bank connections</span>
        </header>
        <Outlet />
      </main>
    </div>
  )
}

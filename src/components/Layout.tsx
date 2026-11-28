import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getParentPath } from '../lib/navigation'

const navigation = [
  { to: '/', label: 'Dashboard', icon: '◧', end: true },
  { to: '/income', label: 'Income', icon: '$', end: false },
  { to: '/expenses', label: 'Expenses', icon: '≡', end: false },
  { to: '/emergency-fund', label: 'Emergency Fund', icon: '◈', end: false },
  { to: '/calculators', label: 'Calculators', icon: '∑', end: false },
  { to: '/fx', label: 'FX', icon: '⇄', end: false },
  { to: '/settings', label: 'Settings', icon: '⚙', end: false },
]

export function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const parentPath = getParentPath(location.pathname)
  const isDashboard = location.pathname === '/'

  const handleBack = () => navigate(parentPath)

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
            <strong>Local data only</strong>
            <span>Your data stays here; FX rates are fetched on demand.</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-heading">
            {isDashboard ? null : (
              <button
                className="back-button"
                type="button"
                onClick={handleBack}
                aria-label="Go back"
              >
                ← Back
              </button>
            )}
            <div>
              <span className="eyebrow">Personal finance workspace</span>
              <h1>Plan with clarity.</h1>
            </div>
          </div>
          <span className="local-badge">No bank connections</span>
        </header>
        <div className="page-transition" key={location.pathname}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}

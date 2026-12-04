import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getParentPath } from '../lib/navigation'

type NavItem =
  | { kind: 'link'; to: string; label: string; icon: string; end: boolean }
  | {
      kind: 'group'
      id: string
      label: string
      icon: string
      matchPrefix: string
      items: Array<{ to: string; label: string; end: boolean }>
    }

const navigation: NavItem[] = [
  { kind: 'link', to: '/', label: 'Dashboard', icon: '◧', end: true },
  { kind: 'link', to: '/income', label: 'Income', icon: '$', end: false },
  { kind: 'link', to: '/expenses', label: 'Expenses', icon: '≡', end: false },
  { kind: 'link', to: '/emergency-fund', label: 'Emergency Fund', icon: '◈', end: false },
  {
    kind: 'group',
    id: 'calculators',
    label: 'Calculators',
    icon: '∑',
    matchPrefix: '/calculators',
    items: [
      { to: '/calculators', label: 'Remaining income allocation', end: true },
      { to: '/calculators/mortgage', label: 'Mortgage calculator', end: false },
      { to: '/calculators/loan', label: 'Loan calculator', end: false },
      { to: '/calculators/discretionary-savings', label: 'Discretionary savings', end: false },
      { to: '/calculators/compound-interest', label: 'Compound interest', end: false },
    ],
  },
  { kind: 'link', to: '/fx', label: 'FX', icon: '⇄', end: false },
  { kind: 'link', to: '/settings', label: 'Settings', icon: '⚙', end: false },
]

export function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const parentPath = getParentPath(location.pathname)
  const isDashboard = location.pathname === '/'
  const [manualOverrides, setManualOverrides] = useState<Record<string, boolean>>({})

  const handleBack = () => navigate(parentPath)

  const toggleGroup = (id: string, isCurrentlyOpen: boolean) => {
    setManualOverrides((current) => ({
      ...current,
      [id]: !isCurrentlyOpen,
    }))
  }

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
          {navigation.map((item) => {
            if (item.kind === 'link') {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  <span className="nav-icon">{item.icon}</span>
                  {item.label}
                </NavLink>
              )
            }

            const isGroupActive = location.pathname.startsWith(item.matchPrefix)
            const isOpen = manualOverrides[item.id] ?? isGroupActive
            const submenuId = `nav-group-${item.id}`
            return (
              <div key={item.id} className={`nav-group${isGroupActive ? ' active' : ''}`}>
                <button
                  type="button"
                  className={`nav-link nav-group-toggle${isGroupActive ? ' active' : ''}`}
                  aria-expanded={isOpen}
                  aria-controls={submenuId}
                  onClick={() => toggleGroup(item.id, isOpen)}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span className="nav-label">{item.label}</span>
                  <span className="nav-caret" aria-hidden="true">
                    {isOpen ? '▾' : '▸'}
                  </span>
                </button>
                {isOpen ? (
                  <div id={submenuId} className="nav-submenu">
                    {item.items.map((subItem) => (
                      <NavLink
                        key={subItem.to}
                        to={subItem.to}
                        end={subItem.end}
                        className={({ isActive }) =>
                          `nav-link nav-sublink${isActive ? ' active' : ''}`
                        }
                      >
                        {subItem.label}
                      </NavLink>
                    ))}
                  </div>
                ) : null}
              </div>
            )
          })}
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

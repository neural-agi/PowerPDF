import {
  ChevronLeft,
  ChevronRight,
  FileImage,
  LockKeyhole,
  ShieldCheck,
  Settings,
} from 'lucide-react'
import { androidBuild, productName } from '../app/platform'
import { toolGroups } from '../app/tools'

interface SidebarProps {
  route: string
  collapsed: boolean
  toggle: () => void
}

export function Sidebar({ route, collapsed, toggle }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand-row">
        <a
          href="#/compress"
          className="brand"
          aria-label={`${productName} home`}
          title={productName}
        >
          {androidBuild ? (
            <FileImage size={30} aria-hidden="true" />
          ) : (
            <img src="/icons/icon-48.png" width="34" height="34" alt="" />
          )}
          <span className="sidebar-label">{productName}</span>
        </a>
        <button
          type="button"
          className="icon-button desktop-toggle"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          aria-controls="tool-navigation"
          onClick={toggle}
        >
          {collapsed ? (
            <ChevronRight size={17} aria-hidden="true" />
          ) : (
            <ChevronLeft size={17} aria-hidden="true" />
          )}
        </button>
      </div>

      <nav id="tool-navigation" aria-label="Tools">
        {toolGroups.map((group) => (
          <div className="nav-group" key={group.label}>
            <p className="nav-caption sidebar-label">{group.label}</p>
            <ul aria-label={group.label}>
              {group.tools.map(({ path, label, icon: Icon }) => (
                <li key={path}>
                  <a
                    className="nav-link"
                    href={`#/${path}`}
                    aria-label={label}
                    aria-current={route === path ? 'page' : undefined}
                    title={label}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span className="sidebar-label">{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="sidebar-footer">
        <a
          className="nav-link"
          href="#/settings"
          title="Settings and help"
          aria-label="Settings and help"
          aria-current={route === 'settings' ? 'page' : undefined}
        >
          <Settings size={18} aria-hidden="true" />
          <span className="sidebar-label">Settings and help</span>
        </a>
        <a
          className="nav-link"
          href="#/privacy"
          title="Privacy policy"
          aria-label="Privacy policy"
          aria-current={route === 'privacy' ? 'page' : undefined}
        >
          <ShieldCheck size={18} aria-hidden="true" />
          <span className="sidebar-label">Privacy policy</span>
        </a>
        <p className="local-note sidebar-label">
          <LockKeyhole size={14} aria-hidden="true" /> Runs on your device
        </p>
      </div>
    </aside>
  )
}

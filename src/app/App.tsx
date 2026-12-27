import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Monitor } from 'lucide-react'
import { Sidebar } from '../components/Sidebar'
import { ImageCompressor } from '../features/images/ImageCompressor'
import { ImageResizer } from '../features/images/ImageResizer'
import { ImageConverter } from '../features/images/ImageConverter'
import { useTheme } from '../hooks/useTheme'
import { useAndroidShell } from '../hooks/useAndroidShell'
import { themes, parseTheme } from '../types/theme'
import { Privacy } from './Privacy'
import { Settings } from './Settings'
import { androidBuild, productName } from './platform'
import { toolGroups, tools } from './tools'

const PdfWorkspace = lazy(() =>
  import('../features/pdf/PdfWorkspace').then((module) => ({ default: module.PdfWorkspace })),
)

function getRoute() {
  if (!location.hash.startsWith('#/')) return 'compress'
  const route = location.hash.slice(2)
  return route === 'privacy' || route === 'settings' || tools.some((tool) => tool.path === route)
    ? route
    : 'compress'
}

export function App() {
  const [route, setRoute] = useState(getRoute)
  const [collapsed, setCollapsed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const previousRoute = useRef(route)
  const { theme, chooseTheme } = useTheme()
  useAndroidShell(theme)
  const tool = tools.find((item) => item.path === route)
  const title = tool?.label ?? (route === 'settings' ? 'Settings and help' : 'Privacy policy')
  const group = toolGroups.find((item) => item.tools.some((entry) => entry.path === route))

  useEffect(() => {
    function handleHashChange() {
      setRoute(getRoute())
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    document.title = `${title} · ${productName}`
    if (previousRoute.current !== route) {
      previousRoute.current = route
      heading.current?.focus()
    }
  }, [route, title])

  return (
    <div
      className={`shell${androidBuild ? ' android-shell' : ''} ${collapsed ? 'sidebar-collapsed' : ''}`}
      onDragOver={(event) => {
        if (!event.defaultPrevented && event.dataTransfer.types.includes('Files')) {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'none'
        }
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length) event.preventDefault()
      }}
    >
      <a
        className="skip-link"
        href="#workspace-title"
        onClick={(event) => {
          event.preventDefault()
          heading.current?.focus()
        }}
      >
        Skip to workspace
      </a>
      <Sidebar route={route} collapsed={collapsed} toggle={() => setCollapsed((value) => !value)} />
      <div className="work-area">
        <header className="topbar">
          <span className="section-label">{group?.label ?? productName}</span>
          <label className="theme-control">
            <Monitor size={17} aria-hidden="true" />
            <span className="sr-only">Theme</span>
            <select value={theme} onChange={(event) => chooseTheme(parseTheme(event.target.value))}>
              {themes.map((value) => (
                <option key={value} value={value}>
                  {value[0]?.toUpperCase()}
                  {value.slice(1)}
                </option>
              ))}
            </select>
          </label>
        </header>
        <main className="workspace">
          <div className="workspace-heading">
            <h1 ref={heading} id="workspace-title" tabIndex={-1}>
              {title}
            </h1>
            {tool && <p>{tool.description}</p>}
          </div>
          {route === 'compress' && <ImageCompressor />}
          {route === 'resize' && <ImageResizer />}
          {route === 'convert' && <ImageConverter />}
          {route === 'privacy' && <Privacy />}
          {route === 'settings' && <Settings theme={theme} chooseTheme={chooseTheme} />}
          <Suspense fallback={<p role="status">Opening PDF tools…</p>}>
            {route === 'merge-pdf' && <PdfWorkspace key={route} tool="merge" />}
            {route === 'split-pdf' && <PdfWorkspace key={route} tool="split" />}
            {route === 'images-to-pdf' && <PdfWorkspace key={route} tool="images" />}
          </Suspense>
        </main>
      </div>
    </div>
  )
}

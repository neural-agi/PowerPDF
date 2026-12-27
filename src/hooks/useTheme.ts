import { useEffect, useState } from 'react'
import { parseTheme, type Theme } from '../types/theme'

// Retained for compatibility with preferences saved before the ByteTrim rebrand.
const themeKey = 'pixelpress-theme'

function readTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(themeKey))
  } catch {
    return 'system'
  }
}

export function useTheme() {
  const [theme, setTheme] = useState(readTheme)

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    document.documentElement.dataset.theme = theme
    if (meta) meta.content = theme === 'system' ? 'light dark' : theme
  }, [theme])

  useEffect(() => {
    function syncTheme(event: StorageEvent) {
      if (event.storageArea === localStorage && (event.key === themeKey || event.key === null)) {
        setTheme(parseTheme(event.newValue))
      }
    }
    window.addEventListener('storage', syncTheme)
    return () => window.removeEventListener('storage', syncTheme)
  }, [])

  function chooseTheme(value: Theme) {
    setTheme(value)
    try {
      if (value === 'system') localStorage.removeItem(themeKey)
      else localStorage.setItem(themeKey, value)
    } catch {
      // Keep the current session preference even if storage is unavailable.
    }
  }

  return { theme, chooseTheme }
}

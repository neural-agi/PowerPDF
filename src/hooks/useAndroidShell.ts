import { useEffect } from 'react'
import type { Theme } from '../types/theme'

export function useAndroidShell(theme: Theme) {
  useEffect(() => {
    if (import.meta.env.MODE !== 'android') return
    const listener = import('@capacitor/app')
      .then(({ App }) =>
        App.addListener('backButton', ({ canGoBack }) => {
          const dialog = document.querySelector<HTMLDialogElement>('dialog:modal')
          if (dialog) dialog.close()
          else if (canGoBack) history.back()
          else if (location.hash && location.hash !== '#/compress') location.replace('#/compress')
          else void App.minimizeApp().catch(() => {})
        }),
      )
      .catch(() => undefined)
    return () => {
      void listener.then((handle) => handle?.remove()).catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (import.meta.env.MODE !== 'android') return
    let disposed = false
    const listener = Promise.all([import('@capacitor/core'), import('@capacitor/app')])
      .then(([{ SystemBars, SystemBarsStyle }, { App }]) => {
        if (disposed) return
        const style =
          theme === 'system'
            ? SystemBarsStyle.Default
            : theme === 'dark'
              ? SystemBarsStyle.Dark
              : SystemBarsStyle.Light
        const sync = () => {
          void SystemBars.setStyle({ style }).catch(() => {})
        }
        sync()
        return App.addListener('appStateChange', ({ isActive }) => {
          if (isActive && !disposed) sync()
        })
      })
      .catch(() => undefined)
    return () => {
      disposed = true
      void listener.then((handle) => handle?.remove()).catch(() => {})
    }
  }, [theme])
}

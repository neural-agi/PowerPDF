import { describe, expect, it } from 'vitest'
import { parseTheme } from '../types/theme'

describe('theme preference', () => {
  it.each(['light', 'dark', 'system'] as const)('accepts %s', (theme) => {
    expect(parseTheme(theme)).toBe(theme)
  })

  it('uses the system theme when the preference is unavailable or invalid', () => {
    expect(parseTheme(null)).toBe('system')
    expect(parseTheme('sepia')).toBe('system')
  })
})

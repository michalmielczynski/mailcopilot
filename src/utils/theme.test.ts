// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest'
import { applyOmarchyPalette, clearOmarchyTokens, parseThemeSetting, resolveTheme } from './theme'

const PALETTE = {
  mode: 'dark' as const,
  colors: {
    background: '#00110b',
    dark_background: '#00110b',
    darker_background: '#000c06',
    lighter_background: '#0c1d17',
    foreground: '#e6f6f0',
    muted: '#59856d',
    selection: '#1f302a',
    accent: '#d1ffb0',
    green: '#00a86b',
    red: '#ff3370',
    yellow: '#d1ffb0',
  },
}

afterEach(() => {
  clearOmarchyTokens()
  delete document.documentElement.dataset.theme
})

describe('parseThemeSetting', () => {
  it('accepts the four saved values and clamps anything else to light', () => {
    expect(parseThemeSetting('omarchy')).toBe('omarchy')
    expect(parseThemeSetting('system')).toBe('system')
    expect(parseThemeSetting('dark')).toBe('dark')
    expect(parseThemeSetting(undefined)).toBe('light')
    expect(parseThemeSetting('neon')).toBe('light')
  })
})

describe('resolveTheme', () => {
  it('maps system through the caller-provided OS flag', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('applyOmarchyPalette', () => {
  it('paints the palette over the built-in tokens on <html>', () => {
    applyOmarchyPalette(PALETTE)
    const style = document.documentElement.style
    expect(style.getPropertyValue('--bg')).toBe('#00110b')
    expect(style.getPropertyValue('--fg')).toBe('#e6f6f0')
    expect(style.getPropertyValue('--btn-primary-bg')).toBe('#d1ffb0')
    expect(style.getPropertyValue('--sidebar-bg')).toBe('#000c06')
    expect(style.getPropertyValue('--input-bg')).toBe('#0c1d17')
  })

  it('derives alpha tokens from the palette instead of shipping preset blues', () => {
    applyOmarchyPalette(PALETTE)
    const style = document.documentElement.style
    expect(style.getPropertyValue('--border')).toBe('rgba(31, 48, 42, 0.55)')
    expect(style.getPropertyValue('--mail-selected-bg')).toBe('rgba(209, 255, 176, 0.22)')
    expect(style.getPropertyValue('--btn-bg-hover')).toBe('rgba(31, 48, 42, 0.9)')
  })

  it('sets data-theme and color-scheme from the palette mode, not from a guess', () => {
    applyOmarchyPalette(PALETTE)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    applyOmarchyPalette({ ...PALETTE, mode: 'light' })
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('leaves a missing key un-overridden rather than writing an empty value', () => {
    const withoutMuted: Record<string, string> = { ...PALETTE.colors }
    delete withoutMuted.muted
    applyOmarchyPalette({ ...PALETTE, colors: withoutMuted })
    // No property written → the stylesheet's own --muted (per data-theme) wins.
    expect(document.documentElement.style.getPropertyValue('--muted')).toBe('')
  })

  it('clearOmarchyTokens releases every painted token (switch back to a preset)', () => {
    applyOmarchyPalette(PALETTE)
    clearOmarchyTokens()
    const style = document.documentElement.style
    expect(style.getPropertyValue('--bg')).toBe('')
    expect(style.getPropertyValue('--btn-primary-bg')).toBe('')
    expect(style.getPropertyValue('--border')).toBe('')
    expect(style.getPropertyValue('--mail-selected-bg')).toBe('')
  })

  it('blends the primary hover toward the foreground instead of hardcoding a blue', () => {
    applyOmarchyPalette(PALETTE)
    // accent #d1ffb0 pulled 25% toward fg #e6f6f0
    expect(document.documentElement.style.getPropertyValue('--btn-primary-hover')).toBe('rgb(214, 253, 192)')
  })
})

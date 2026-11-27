/**
 * Resolution of the saved `theme` setting into the concrete palette the
 * renderer paints.
 *
 * 'light' and 'dark' are literal. 'system' follows the OS palette, which on
 * Linux is GTK/gsettings — i.e. exactly what Omarchy writes when its theme
 * changes. The renderer cannot read that palette itself, so main answers it
 * two ways: a synchronous snapshot in `window.api.initialTheme` (argv,
 * correct before first paint) and a live push on `theme:systemChanged`.
 * `systemIsDark` is the renderer-side memory of that signal, defaulting to
 * the snapshot so a window never flashes the wrong palette while the IPC
 * answer is in flight.
 */
export type ThemeSetting = 'light' | 'dark' | 'system' | 'omarchy'
export type ResolvedTheme = 'light' | 'dark'

export function parseThemeSetting(raw: unknown): ThemeSetting {
  return raw === 'dark' || raw === 'system' || raw === 'omarchy' ? raw : 'light'
}

export function systemIsDark(): boolean {
  return (window as unknown as { api?: { initialTheme?: string } }).api?.initialTheme === 'dark'
}

export function resolveTheme(setting: ThemeSetting, systemDark: boolean = systemIsDark()): ResolvedTheme {
  // 'omarchy' resolves through the palette itself (applyOmarchyPalette);
  // this is its degraded form for callers that only ever speak light/dark.
  if (setting === 'system' || setting === 'omarchy') return systemDark ? 'dark' : 'light'
  return setting
}

export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

/* ---------------------------------------------------------------------------
 * 'omarchy': the desktop theme's own palette, painted over the built-in
 * tokens instead of picking one of them.
 *
 * main reads colors.toml from the current Omarchy theme and hands us the
 * flat map; here it becomes CSS custom properties set INLINE on <html>,
 * which outrank both `:root` and `:root[data-theme=…]` blocks. Setting
 * `data-theme` to the palette's own `mode` matters beyond the attribute:
 * everything we do NOT override (shadow hues, scrollbars, per-widget alpha
 * recipes) then derives on the correct side of light/dark.
 *
 * `clearOmarchyTokens` is load-bearing: inline properties outlive the
 * setting, so switching back to Light/Dark/System without removing them
 * would leave the app wearing the desktop's colours.
 * ------------------------------------------------------------------------ */

export type OmarchyPalette = { mode: ResolvedTheme; colors: Record<string, string> }

const OMARCHY_TOKENS = [
  '--bg', '--fg', '--muted', '--border',
  '--panel-bg', '--sidebar-bg', '--input-bg', '--input-bg-focus',
  '--btn-bg', '--btn-bg-hover', '--btn-border',
  '--btn-primary-bg', '--btn-primary-hover', '--btn-primary-fg',
  '--mail-selected-bg', '--mail-unread-bg',
  '--titlebar-bg', '--titlebar-btn-hover',
  '--error-fg', '--warn-fg', '--success-fg',
  '--mailcopilot-border', '--mailcopilot-panel-bg',
] as const

/** #rgb / #rrggbb / #rrggbbaa → rgba() with a given alpha; null on anything else. */
function withAlpha(hex: string | undefined, alpha: number): string | null {
  if (!hex) return null
  const m = /^#([0-9a-f]{3,8})$/i.exec(hex.trim())
  if (!m) return null
  let s = m[1]
  if (s.length === 3) s = s.split('').map(c => c + c).join('')
  const r = parseInt(s.slice(0, 2), 16)
  const g = parseInt(s.slice(2, 4), 16)
  const b = parseInt(s.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Blend two hex colours (t=0 → a, t=1 → b); null if either is not plain hex. */
function blend(a: string | undefined, b: string | undefined, t: number): string | null {
  if (!a || !b) return null
  const pa = /^#([0-9a-f]{6})$/i.exec(a.trim()), pb = /^#([0-9a-f]{6})$/i.exec(b.trim())
  if (!pa || !pb) return null
  const ch = (i: number): number =>
    Math.round(parseInt(pa[1].slice(i, i + 2), 16) * (1 - t) + parseInt(pb[1].slice(i, i + 2), 16) * t)
  return `rgb(${ch(0)}, ${ch(2)}, ${ch(4)})`
}

export function applyOmarchyPalette(palette: OmarchyPalette): void {
  const c = palette.colors
  const style = document.documentElement.style
  const fg = c.foreground ?? c.bright_foreground
  const bg = c.background ?? (palette.mode === 'dark' ? c.dark_background ?? c.darker_background : c.background)
  const accent = c.accent ?? c.green
  const panel = withAlpha(fg, 0.06)
  const put = (name: string, value: string | null | undefined): void => {
    if (value) style.setProperty(name, value)
    else style.removeProperty(name)
  }

  put('--bg', bg)
  put('--fg', fg)
  put('--muted', c.muted)
  put('--border', withAlpha(c.selection ?? fg, 0.55))
  put('--panel-bg', panel)
  put('--sidebar-bg', c.darker_background ?? withAlpha(fg, 0.04))
  put('--input-bg', c.lighter_background ?? withAlpha(fg, 0.08))
  put('--input-bg-focus', c.lighter_background ?? withAlpha(fg, 0.12))
  put('--btn-bg', withAlpha(c.selection ?? fg, 0.5))
  put('--btn-bg-hover', withAlpha(c.selection ?? fg, 0.9))
  put('--btn-border', withAlpha(c.selection ?? fg, 0.7))
  put('--btn-primary-bg', accent)
  // Hover = accent pulled toward the text colour: legible on every palette
  // without guessing which "bright_*" key the theme actually ships.
  put('--btn-primary-hover', blend(accent, fg, 0.25) ?? accent)
  put('--btn-primary-fg', bg ?? (palette.mode === 'dark' ? '#ffffff' : '#0f172a'))
  put('--mail-selected-bg', withAlpha(accent, 0.22))
  put('--mail-unread-bg', withAlpha(accent, 0.08))
  put('--titlebar-bg', panel)
  put('--titlebar-btn-hover', withAlpha(fg, 0.12))
  put('--error-fg', c.bright_red ?? c.red)
  put('--warn-fg', c.bright_yellow ?? c.yellow)
  put('--success-fg', c.bright_green ?? c.green)
  put('--mailcopilot-border', withAlpha(c.selection ?? fg, 0.55))
  put('--mailcopilot-panel-bg', panel)

  document.documentElement.dataset.theme = palette.mode
  style.colorScheme = palette.mode
}

export function clearOmarchyTokens(): void {
  for (const token of OMARCHY_TOKENS) document.documentElement.style.removeProperty(token)
}

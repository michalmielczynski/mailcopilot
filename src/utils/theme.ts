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
export type ThemeSetting = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export function parseThemeSetting(raw: unknown): ThemeSetting {
  return raw === 'dark' || raw === 'system' ? raw : 'light'
}

export function systemIsDark(): boolean {
  return (window as unknown as { api?: { initialTheme?: string } }).api?.initialTheme === 'dark'
}

export function resolveTheme(setting: ThemeSetting, systemDark: boolean = systemIsDark()): ResolvedTheme {
  if (setting === 'system') return systemDark ? 'dark' : 'light'
  return setting
}

export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

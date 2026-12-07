// Ochre (https://ochreui.dev), MIT License, Copyright (c) 2026 Ochre. Keep this notice in copies of this file.
import { DOCUMENT, PLATFORM_ID, Service, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type UiThemeMode = 'light' | 'dark' | 'system';
export type UiDensity = 'comfortable' | 'compact';
export type UiLook = 'flat' | 'tray';

const STORAGE_KEY = 'ochre-theme';

interface Stored {
  mode: UiThemeMode;
  density: UiDensity;
  look: UiLook;
}

/**
 * Applies the three Ochre scopes to <html>: data-ui-theme, data-ui-density and data-ui-look.
 * Remembers the choice in localStorage. Safe to inject on the server (it does nothing there).
 *
 *   readonly theme = inject(UiTheme);
 *   theme.mode.set('dark');
 */
@Service()
export class UiTheme {
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly saved = this.load();

  /** 'system' follows the operating system setting. */
  readonly mode = signal<UiThemeMode>(this.saved.mode);
  readonly density = signal<UiDensity>(this.saved.density);
  readonly look = signal<UiLook>(this.saved.look);

  constructor() {
    effect(() => {
      const root = this.doc.documentElement;
      const mode = this.mode();
      // Attributes, not dataset: the server-side DOM has no dataset.
      if (mode === 'system') root.removeAttribute('data-ui-theme');
      else root.setAttribute('data-ui-theme', mode);
      root.setAttribute('data-ui-density', this.density());
      root.setAttribute('data-ui-look', this.look());
      if (this.browser) {
        const value: Stored = { mode, density: this.density(), look: this.look() };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      }
    });
  }

  /** Flips between light and dark. From 'system' it picks the opposite of what is showing now. */
  toggle(): void {
    const showingDark =
      this.mode() === 'dark' ||
      (this.mode() === 'system' && this.browser && matchMedia('(prefers-color-scheme: dark)').matches);
    this.mode.set(showingDark ? 'light' : 'dark');
  }

  private load(): Stored {
    const fallback: Stored = { mode: 'system', density: 'comfortable', look: 'flat' };
    if (!this.browser) return fallback;
    try {
      return { ...fallback, ...(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Stored>) };
    } catch {
      return fallback;
    }
  }
}

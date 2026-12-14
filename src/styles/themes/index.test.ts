import { describe, it, expect } from 'vitest';
import { themes, getTheme } from './index';
import { residentGlass } from './resident-glass';

/**
 * Regression test for the bug fixed in the icon/tokens/typography PR:
 * `.dash-topbar-time` used to fall back to `var(--accent, var(--color-blue-full))`,
 * which meant any theme that forgot to set an explicit `accent` silently got
 * a blue clock regardless of its actual palette. The fallback was removed
 * ONLY after confirming every theme sets `accent` explicitly — this test
 * keeps that guarantee true as new themes get added.
 */
describe('themes — accent color contract', () => {
  it('every theme defines a non-empty colors.accent', () => {
    for (const theme of themes) {
      expect(theme.colors.accent, `theme "${theme.id}" is missing an accent color`).toBeTruthy();
      expect(theme.colors.accent).toMatch(/^#[0-9a-fA-F]{3,8}$/);
    }
  });

  it('every theme defines all required base colors', () => {
    for (const theme of themes) {
      expect(theme.colors.background, `theme "${theme.id}" background`).toBeTruthy();
      expect(theme.colors.surface, `theme "${theme.id}" surface`).toBeTruthy();
      expect(theme.colors.text, `theme "${theme.id}" text`).toBeTruthy();
      expect(theme.colors.textSecondary, `theme "${theme.id}" textSecondary`).toBeTruthy();
      expect(theme.colors.gridLines, `theme "${theme.id}" gridLines`).toBeTruthy();
      expect(theme.colors.headerBg, `theme "${theme.id}" headerBg`).toBeTruthy();
      expect(theme.colors.todayHighlight, `theme "${theme.id}" todayHighlight`).toBeTruthy();
      expect(theme.colors.shadow, `theme "${theme.id}" shadow`).toBeTruthy();
    }
  });

  it('has at least the 9 registered themes including Resident Glass', () => {
    expect(themes.length).toBeGreaterThanOrEqual(9);
  });

  it('registers resident-glass right after skylight and resolves it via getTheme', () => {
    const skylightIndex = themes.findIndex((t) => t.id === 'skylight');
    const glassIndex = themes.findIndex((t) => t.id === 'resident-glass');
    expect(skylightIndex).toBeGreaterThanOrEqual(0);
    expect(glassIndex).toBe(skylightIndex + 1);
    expect(getTheme('resident-glass')).toBe(residentGlass);
    expect(residentGlass.name).toBe('Resident Glass');
    expect(residentGlass.colors.accentForeground).toBe('#160F24');
    expect(residentGlass.colors.brandText).toBe('#CDA6FF');
  });

  it('falls back to skylight for an unknown theme id', () => {
    expect(getTheme('does-not-exist').id).toBe('skylight');
  });

  it('every theme id is unique', () => {
    const ids = themes.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every theme defines exactly 6 eventColors (one per family-member slot)', () => {
    for (const theme of themes) {
      expect(theme.eventColors, `theme "${theme.id}"`).toHaveLength(6);
    }
  });

  it('every theme sets all three font roles (display/body/mono)', () => {
    for (const theme of themes) {
      expect(theme.fonts.display, `theme "${theme.id}" display font`).toBeTruthy();
      expect(theme.fonts.body, `theme "${theme.id}" body font`).toBeTruthy();
      expect(theme.fonts.mono, `theme "${theme.id}" mono font`).toBeTruthy();
    }
  });
});

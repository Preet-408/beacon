import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const dashboardCss = readFileSync(path.resolve(__dirname, 'dashboard.css'), 'utf8');
const beaconCss = readFileSync(path.resolve(__dirname, 'beacon.css'), 'utf8');
const mealsCss = readFileSync(path.resolve(__dirname, 'meals.css'), 'utf8');
const themeBaseCss = readFileSync(path.resolve(__dirname, 'theme-base.css'), 'utf8');

describe('Resident Glass dashboard layout regression guards (R23A)', () => {
  it('widens the desktop right rail and uses minmax(0, 1fr) so chores stay readable without pushing tracks wider', () => {
    expect(dashboardCss).toMatch(/\.dashboard\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+clamp\(320px,\s*28vw,\s*340px\);/s);
  });

  it('prevents non-last right-rail cards (collapsed MENU) from flex-shrinking under tall task lists', () => {
    expect(dashboardCss).toMatch(/\.dash-sidebar-stack-item\s*\{[^}]*flex:\s*0 0 auto;/s);
    expect(themeBaseCss).toMatch(/\[data-theme-id="resident-glass"\]\s+\.dash-sidebar-stack-item:not\(:last-child\)[^}]*flex:\s*0 0 auto;/s);
    expect(mealsCss).toMatch(/\.dash-sidebar-section--menu\s*\{[^}]*min-height:\s*52px;/s);
    expect(mealsCss).toMatch(/\.dash-menu-empty-cta\s*\{[^}]*flex-shrink:\s*0;/s);
  });

  it('renders compact Resident Glass monogram badges and 2-line task titles in the right rail', () => {
    expect(themeBaseCss).toMatch(/\[data-theme-id="resident-glass"\]\s+\.task-checklist-assignee\s*\{[^}]*width:\s*26px;[^}]*height:\s*26px;/s);
    expect(themeBaseCss).toMatch(/\[data-theme-id="resident-glass"\]\s+\.task-checklist-avatar-emoji,\s*\[data-theme-id="resident-glass"\]\s+\.task-checklist-assignee-name\s*\{[^}]*display:\s*none;/s);
    expect(themeBaseCss).toMatch(/\[data-theme-id="resident-glass"\]\s+\.task-checklist-avatar-monogram\s*\{[^}]*display:\s*inline-flex;/s);
    expect(themeBaseCss).toMatch(/\[data-theme-id="resident-glass"\]\s+\.dash-sidebar-section\s+\.task-checklist-name\s*\{[^}]*white-space:\s*normal;[^}]*-webkit-line-clamp:\s*2;/s);
  });

  it('prevents mobile horizontal right-edge overflow on <=768px and keeps the header quick-add button inside the viewport', () => {
    expect(beaconCss).toMatch(/@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*!important;/);
    expect(beaconCss).toMatch(/\.beacon--compact\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*!important;/s);
    expect(dashboardCss).toMatch(/@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*\.dashboard\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);[^}]*width:\s*100%;[^}]*max-width:\s*100%;[^}]*min-width:\s*0;[^}]*box-sizing:\s*border-box;[^}]*overflow-x:\s*hidden;/s);
    expect(dashboardCss).toMatch(/@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*\.dash-family-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);[^}]*width:\s*100%;[^}]*max-width:\s*100%;[^}]*min-width:\s*0;/s);
    expect(dashboardCss).toMatch(/@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*\.dash-topbar-weather\s*\{[^}]*max-width:\s*calc\(100%\s*-\s*52px\);/s);
  });

  it('gives the Resident Glass mobile bottom bar active Today pill generous vertical padding so labels clear the rim', () => {
    expect(themeBaseCss).toMatch(/\[data-theme-id="resident-glass"\]\s+\.mobile-tab\s*\{[^}]*min-height:\s*48px;[^}]*padding:\s*8px 12px;/s);
  });
});

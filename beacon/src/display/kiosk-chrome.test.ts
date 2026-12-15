import { describe, expect, it } from 'vitest';
import { resolveWallChromeVisibility, type WallChromeInput } from './kiosk-chrome';

function input(overrides: Partial<WallChromeInput> = {}): WallChromeInput {
  return {
    kioskMode: false,
    kioskNavRevealed: false,
    kioskRevealGesture: true,
    guestActive: false,
    showWallAdminControls: false,
    advancedDashboard: true,
    magicImport: true,
    voiceButton: true,
    ...overrides,
  };
}

describe('resolveWallChromeVisibility', () => {
  it('hides Edit Dashboard, Import, and the command keyboard on the wall display by default', () => {
    const result = resolveWallChromeVisibility(input());
    expect(result.navUnlocked).toBe(true);
    expect(result.showEditDashboardToggle).toBe(false);
    expect(result.showFloatingImport).toBe(false);
    expect(result.showCalendarImport).toBe(false);
    expect(result.showVoiceKeyboard).toBe(false);
    // Parents can still open Edit Dashboard and Import from Settings → Display.
    expect(result.canEditDashboard).toBe(true);
    expect(result.canOpenImportModal).toBe(true);
  });

  it('hides every admin and voice control when Kiosk Mode is locked, even if admin controls are opted in', () => {
    const result = resolveWallChromeVisibility(input({
      kioskMode: true,
      kioskNavRevealed: false,
      showWallAdminControls: true,
    }));
    expect(result.navUnlocked).toBe(false);
    expect(result.showEditDashboardToggle).toBe(false);
    expect(result.canEditDashboard).toBe(false);
    expect(result.showFloatingImport).toBe(false);
    expect(result.showCalendarImport).toBe(false);
    expect(result.canOpenImportModal).toBe(false);
    expect(result.showVoiceControl).toBe(false);
    expect(result.showVoiceKeyboard).toBe(false);
  });

  it('reveals admin controls after a parent unlocks Kiosk Mode with the hidden corner gesture / PIN', () => {
    const result = resolveWallChromeVisibility(input({
      kioskMode: true,
      kioskNavRevealed: true,
      kioskRevealGesture: true,
      showWallAdminControls: false,
    }));
    expect(result.navUnlocked).toBe(true);
    expect(result.showEditDashboardToggle).toBe(true);
    expect(result.canEditDashboard).toBe(true);
    expect(result.showFloatingImport).toBe(true);
    expect(result.showCalendarImport).toBe(true);
    expect(result.canOpenImportModal).toBe(true);
    expect(result.showVoiceControl).toBe(true);
    expect(result.showVoiceKeyboard).toBe(true);
  });

  it('keeps Kiosk Mode fully locked when the reveal gesture is disabled', () => {
    const result = resolveWallChromeVisibility(input({
      kioskMode: true,
      kioskNavRevealed: true,
      kioskRevealGesture: false,
      showWallAdminControls: true,
    }));
    expect(result.navUnlocked).toBe(false);
    expect(result.showEditDashboardToggle).toBe(false);
    expect(result.canEditDashboard).toBe(false);
    expect(result.showFloatingImport).toBe(false);
    expect(result.canOpenImportModal).toBe(false);
    expect(result.showVoiceControl).toBe(false);
    expect(result.showVoiceKeyboard).toBe(false);
  });

  it('blocks every admin control and voice command while Guest Mode is active', () => {
    const result = resolveWallChromeVisibility(input({
      guestActive: true,
      showWallAdminControls: true,
      kioskMode: false,
    }));
    expect(result.showEditDashboardToggle).toBe(false);
    expect(result.canEditDashboard).toBe(false);
    expect(result.showFloatingImport).toBe(false);
    expect(result.showCalendarImport).toBe(false);
    expect(result.canOpenImportModal).toBe(false);
    expect(result.showVoiceControl).toBe(false);
    expect(result.showVoiceKeyboard).toBe(false);
  });

  it('shows opt-in dashboard admin controls when enabled in Settings → Display and respects feature flags', () => {
    const allOn = resolveWallChromeVisibility(input({ showWallAdminControls: true }));
    expect(allOn.showEditDashboardToggle).toBe(true);
    expect(allOn.showFloatingImport).toBe(true);
    expect(allOn.showCalendarImport).toBe(true);
    expect(allOn.showVoiceControl).toBe(true);
    expect(allOn.showVoiceKeyboard).toBe(true);

    const featuresOff = resolveWallChromeVisibility(input({
      showWallAdminControls: true,
      advancedDashboard: false,
      magicImport: false,
      voiceButton: false,
    }));
    expect(featuresOff.showEditDashboardToggle).toBe(false);
    expect(featuresOff.canEditDashboard).toBe(false);
    expect(featuresOff.showFloatingImport).toBe(false);
    expect(featuresOff.canOpenImportModal).toBe(false);
    expect(featuresOff.showVoiceControl).toBe(false);
    expect(featuresOff.showVoiceKeyboard).toBe(false);
  });
});

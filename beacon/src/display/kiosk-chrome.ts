/**
 * Wall / kiosk chrome policy for admin-only dashboard controls.
 *
 * Kids walking up to a wall display should not see layout editing, Magic
 * Import, or the command keyboard button. Those controls stay off the
 * dashboard by default (Settings → Display → Dashboard admin controls),
 * stay hidden whenever Kiosk Mode is locked (until the parent unlocks via
 * HiddenCornerGesture + family PIN), and stay hidden in Guest Mode.
 * Parents can still launch Edit Dashboard and Magic Import directly from
 * Settings → Display.
 */
import { kioskNavVisible } from './hidden-gesture';
import { guestCanSee } from './guest-mode';

export interface WallChromeInput {
  /** Settings → Display → Kiosk Mode. */
  kioskMode: boolean;
  /** True only after the hidden corner gesture (+ family PIN if set) revealed nav. */
  kioskNavRevealed: boolean;
  /** Settings → Display → Reveal navigation gesture. */
  kioskRevealGesture: boolean;
  /** True while Guest Mode is active. */
  guestActive: boolean;
  /** Settings → Display → Dashboard admin controls (defaults to false). */
  showWallAdminControls: boolean;
  /** Settings → Appearance → Advanced Dashboard. */
  advancedDashboard: boolean;
  /** Settings → Display → Magic Import. */
  magicImport: boolean;
  /** Settings → Display → Voice button. */
  voiceButton: boolean;
}

export interface WallChromeVisibility {
  /** True when kiosk navigation is unlocked (or kiosk mode is off). */
  navUnlocked: boolean;
  /** Whether the floating "Edit Dashboard" button shows on the dashboard. */
  showEditDashboardToggle: boolean;
  /** Whether dashboard edit mode is permitted (e.g. launched from Settings). */
  canEditDashboard: boolean;
  /** Whether the floating bottom-left "Import" button shows on the dashboard. */
  showFloatingImport: boolean;
  /** Whether the Calendar header "Import" button shows. */
  showCalendarImport: boolean;
  /** Whether MagicImportModal is allowed to stay open (e.g. launched from Settings). */
  canOpenImportModal: boolean;
  /** Whether VoiceAssist mounts at all. */
  showVoiceControl: boolean;
  /** Whether the command keyboard button inside VoiceAssist is shown. */
  showVoiceKeyboard: boolean;
}

export function resolveWallChromeVisibility(input: WallChromeInput): WallChromeVisibility {
  const navUnlocked = kioskNavVisible(
    input.kioskMode,
    input.kioskRevealGesture,
    input.kioskNavRevealed,
  );

  // Admin buttons on the main surface require:
  // 1. Not in guest mode
  // 2. Kiosk nav unlocked (either kiosk is off, or parent unlocked via PIN/gesture)
  // 3. Either the parent explicitly opted into on-screen admin buttons in Settings,
  //    or the parent just unlocked kiosk mode via the hidden corner gesture + PIN.
  const wallAdminAllowed = !input.guestActive
    && navUnlocked
    && (input.showWallAdminControls || (input.kioskMode && input.kioskNavRevealed));

  const canEditDashboard = input.advancedDashboard
    && !input.guestActive
    && navUnlocked
    && guestCanSee(input.guestActive, 'editDashboard');

  const canImport = input.magicImport
    && !input.guestActive
    && navUnlocked
    && guestCanSee(input.guestActive, 'magicImport');

  const canVoice = input.voiceButton
    && !input.guestActive
    && navUnlocked
    && guestCanSee(input.guestActive, 'voiceCommand');

  return {
    navUnlocked,
    showEditDashboardToggle: canEditDashboard && wallAdminAllowed,
    canEditDashboard,
    showFloatingImport: canImport && wallAdminAllowed,
    showCalendarImport: canImport && wallAdminAllowed,
    canOpenImportModal: canImport,
    showVoiceControl: canVoice,
    showVoiceKeyboard: canVoice && wallAdminAllowed,
  };
}

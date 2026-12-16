import type { DesktopNavStyle } from '../components/Sidebar';

export interface EmbeddedWindowLike {
  self?: unknown;
  top?: unknown;
  parent?: unknown;
  location?: { pathname?: string; search?: string };
}

/**
 * Returns true when Beacon is running inside Home Assistant — either via an
 * ingress URL path (`/ingress/` or `hassio_ingress`) or embedded inside an
 * iframe (HA ingress panel, `panel_iframe`, or Lovelace webpage card).
 */
export function isEmbeddedInHa(win?: EmbeddedWindowLike): boolean {
  const target = win ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target) return false;

  const pathname = target.location?.pathname ?? '';
  if (pathname.includes('/ingress/') || pathname.includes('hassio_ingress')) {
    return true;
  }

  try {
    if (target.self !== undefined && target.top !== undefined && target.self !== target.top) {
      return true;
    }
  } catch {
    // Cross-origin access to window.top throws SecurityError only inside an iframe.
    return true;
  }

  try {
    if (target.self !== undefined && target.parent !== undefined && target.self !== target.parent) {
      return true;
    }
  } catch {
    return true;
  }

  return false;
}

export interface DesktopNavStyleInput {
  /** Running inside Home Assistant (ingress URL or embedded iframe). */
  isIngress: boolean;
  /** Settings → Display → Kiosk Mode (wall-kiosk display). */
  kioskMode: boolean;
  /** Settings → Appearance → Sidebar Position. */
  sidebarPosition: 'left' | 'right' | 'bottom';
}

/**
 * Chooses Beacon's desktop navigation presentation:
 * - Inside Home Assistant (ingress/iframe) or wall-kiosk mode, collapse the
 *   vertical icon rail into a compact top pill bar so ~280px is not lost beside
 *   Home Assistant's own sidebar.
 * - Standalone top-level browsers keep the classic icon rail (and `bottom`
 *   keeps the bottom tab bar).
 */
export function resolveDesktopNavStyle(input: DesktopNavStyleInput): DesktopNavStyle {
  if (input.sidebarPosition === 'bottom') return 'rail';
  if (input.isIngress || input.kioskMode) return 'pill-bar';
  return 'rail';
}

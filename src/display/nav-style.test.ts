import { describe, expect, it } from 'vitest';
import { isEmbeddedInHa, resolveDesktopNavStyle } from './nav-style';

describe('isEmbeddedInHa', () => {
  it('returns false in a top-level standalone browser window', () => {
    const selfRef = {};
    expect(
      isEmbeddedInHa({
        self: selfRef,
        top: selfRef,
        parent: selfRef,
        location: { pathname: '/' },
      }),
    ).toBe(false);
  });

  it('detects HA ingress URL paths', () => {
    const selfRef = {};
    expect(
      isEmbeddedInHa({
        self: selfRef,
        top: selfRef,
        parent: selfRef,
        location: { pathname: '/api/hassio_ingress/abc123/' },
      }),
    ).toBe(true);
    expect(
      isEmbeddedInHa({
        self: selfRef,
        top: selfRef,
        parent: selfRef,
        location: { pathname: '/ingress/beacon' },
      }),
    ).toBe(true);
  });

  it('detects embedded iframes including cross-origin frames that throw on window.top', () => {
    const selfRef = {};
    const topRef = {};
    expect(
      isEmbeddedInHa({
        self: selfRef,
        top: topRef,
        parent: topRef,
        location: { pathname: '/' },
      }),
    ).toBe(true);

    const crossOrigin = {
      self: selfRef,
      get top(): unknown {
        throw new DOMException('Blocked cross-origin frame access', 'SecurityError');
      },
      location: { pathname: '/' },
    };
    expect(isEmbeddedInHa(crossOrigin)).toBe(true);
  });
});

describe('resolveDesktopNavStyle', () => {
  it('collapses the left rail into a compact top pill bar inside HA ingress or iframe', () => {
    expect(
      resolveDesktopNavStyle({ isIngress: true, kioskMode: false, sidebarPosition: 'left' }),
    ).toBe('pill-bar');
    expect(
      resolveDesktopNavStyle({ isIngress: true, kioskMode: false, sidebarPosition: 'right' }),
    ).toBe('pill-bar');
  });

  it('collapses the rail into a top pill bar in wall-kiosk mode', () => {
    expect(
      resolveDesktopNavStyle({ isIngress: false, kioskMode: true, sidebarPosition: 'left' }),
    ).toBe('pill-bar');
  });

  it('keeps the classic icon rail in standalone non-kiosk browsers', () => {
    expect(
      resolveDesktopNavStyle({ isIngress: false, kioskMode: false, sidebarPosition: 'left' }),
    ).toBe('rail');
  });

  it('keeps bottom tab bar layout when sidebarPosition is bottom', () => {
    expect(
      resolveDesktopNavStyle({ isIngress: true, kioskMode: true, sidebarPosition: 'bottom' }),
    ).toBe('rail');
  });
});

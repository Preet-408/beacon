import type { Theme } from './index';

export const residentGlass: Theme = {
  id: 'resident-glass',
  name: 'Resident Glass',
  colors: {
    background: '#0E0E17',
    surface: 'rgba(28,24,48,.42)',
    text: '#F4F2FF',
    textSecondary: '#B8B2D6',
    gridLines: 'rgba(165,155,210,.16)',
    accent: '#B57BFF',
    accentForeground: '#160F24',
    brandText: '#CDA6FF',
    headerBg: 'rgba(16,14,26,.72)',
    todayHighlight: 'rgba(181,123,255,.10)',
    shadow: 'inset 1px 1px 0 rgba(255,255,255,.14), 0 10px 28px -12px rgba(0,0,0,.55)',
  },
  eventColors: [
    '#7FB3FF', // sky blue
    '#5EE0C8', // mint teal
    '#B57BFF', // lavender
    '#FFB86B', // warm amber
    '#FF8FC8', // soft pink
    '#67D7F0', // bright cyan
  ],
  fonts: {
    display: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif",
    body: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif",
    mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
};

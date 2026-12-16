/**
 * Single source of truth for kid/person color mapping across calendars,
 * family members, and rendered events.
 *
 * Gurbaaz ("Baaz") -> blue (#3b82f6)
 * Gurnaaz ("Naaz") -> pink (#ec4899)
 */

export const GURBAAZ_COLOR = '#3b82f6';
export const GURNAAZ_COLOR = '#ec4899';

export interface PersonColorRule {
  canonicalName: string;
  aliases: readonly string[];
  color: string;
}

export const KID_COLOR_RULES: readonly PersonColorRule[] = [
  {
    canonicalName: 'Gurbaaz',
    aliases: ['gurbaaz', 'baaz', 'baazi'],
    color: GURBAAZ_COLOR,
  },
  {
    canonicalName: 'Gurnaaz',
    aliases: ['gurnaaz', 'naaz', 'naazi'],
    color: GURNAAZ_COLOR,
  },
];

export interface ColorMemberRef {
  name?: string;
  color: string;
  role?: 'parent' | 'child';
  calendar_entity?: string;
  additional_calendar_entities?: string[];
}

export interface ColorEventRef {
  title: string;
  calendarId: string;
  calendarName: string;
  color: string;
  sourceCalendarIds?: string[];
}

function hasTokenMatch(normalizedText: string, alias: string): boolean {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`);
  return re.test(normalizedText);
}

/**
 * Matches a calendar id, calendar name, member name, or event title against
 * known kid aliases. Returns null when zero or multiple kids match (ambiguous).
 */
export function matchPersonColorRule(text?: string | null): PersonColorRule | null {
  if (!text) return null;
  const normalized = text.toLowerCase();
  const matches = KID_COLOR_RULES.filter((rule) =>
    rule.aliases.some((alias) => hasTokenMatch(normalized, alias)),
  );
  return matches.length === 1 ? matches[0] : null;
}

/**
 * Returns the canonical hex color for a known kid/person name or calendar label,
 * or null if the text does not uniquely identify a known kid.
 */
export function resolvePersonColor(text?: string | null): string | null {
  return matchPersonColorRule(text)?.color ?? null;
}

/**
 * Resolves a family member's display color, enforcing canonical kid colors
 * even if stored member data still carries a default swatch.
 */
export function resolveMemberColor(member: Pick<ColorMemberRef, 'name' | 'color'>): string {
  return resolvePersonColor(member.name) ?? member.color;
}

/**
 * Resolves a compact 1–2 letter monogram for Resident Glass avatar badges,
 * matching Home's family circles (Gurbaaz -> B, Gurnaaz -> N, Navi -> Nv,
 * Family -> F).
 */
export function resolveMemberMonogram(name?: string | null): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return '?';
  const kidRule = matchPersonColorRule(trimmed);
  if (kidRule?.canonicalName === 'Gurbaaz') return 'B';
  if (kidRule?.canonicalName === 'Gurnaaz') return 'N';
  if (trimmed.toLowerCase() === 'navi') return 'Nv';
  return trimmed.charAt(0).toUpperCase();
}

/**
 * Normalizes a list of family members so canonical kid colors apply everywhere.
 */
export function normalizeMembersColors<T extends Pick<ColorMemberRef, 'name' | 'color'>>(
  members: T[],
): T[] {
  return members.map((member) => {
    const resolved = resolveMemberColor(member);
    return resolved === member.color ? member : { ...member, color: resolved };
  });
}

/**
 * Finds the family member linked to any of the candidate calendar entity IDs.
 */
export function findMemberForCalendar<T extends ColorMemberRef>(
  calendarIds: string | string[],
  members: readonly T[] = [],
): T | undefined {
  const ids = Array.isArray(calendarIds) ? calendarIds : [calendarIds];
  for (const id of ids) {
    const member = members.find(
      (m) => m.calendar_entity === id || m.additional_calendar_entities?.includes(id),
    );
    if (member) return member;
  }
  return undefined;
}

/**
 * Resolves the display color for an event across all render surfaces:
 * 1. Explicit user calendar color override (Settings -> Calendar)
 * 2. Kid-specific calendar id or calendar name (Gurbaaz/Baaz -> blue, Gurnaaz/Naaz -> pink)
 * 3. Linked family member (with canonical kid override)
 * 4. If the event is on an unlinked/shared calendar (e.g. Family Hub) and its
 *    title unambiguously names one kid, use that kid's canonical color
 * 5. Otherwise keep the event's own color
 */
export function resolveEventColor(
  event: ColorEventRef,
  options?: {
    calendarColors?: Record<string, string>;
    members?: readonly ColorMemberRef[];
  },
): string {
  const userColor = options?.calendarColors?.[event.calendarId];
  if (userColor) return userColor;

  const kidCalendarColor =
    resolvePersonColor(event.calendarId) ?? resolvePersonColor(event.calendarName);
  if (kidCalendarColor) return kidCalendarColor;

  const linkedMember = findMemberForCalendar(
    event.sourceCalendarIds?.length ? event.sourceCalendarIds : [event.calendarId],
    options?.members,
  );
  if (linkedMember) {
    return resolveMemberColor(linkedMember);
  }

  const titleKidColor = resolvePersonColor(event.title);
  if (titleKidColor) return titleKidColor;

  return event.color;
}

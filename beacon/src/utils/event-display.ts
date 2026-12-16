import { matchPersonColorRule } from './calendar-colors';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeCalendarLabel(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/\bcalendar\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns the display-name aliases associated with a family member column
 * (the member's own name plus any canonical kid aliases), longest-first.
 */
export function memberNameAliases(memberName?: string | null): string[] {
  const trimmed = (memberName ?? '').trim();
  if (!trimmed) return [];

  const seen = new Set<string>();
  const aliases: string[] = [];
  const push = (candidate: string) => {
    const clean = candidate.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    aliases.push(clean);
  };

  push(trimmed);
  const rule = matchPersonColorRule(trimmed);
  if (rule) {
    push(rule.canonicalName);
    for (const alias of rule.aliases) {
      push(alias);
    }
  }

  return aliases.sort((a, b) => b.length - a.length);
}

/**
 * Strips redundant leading member prefixes (e.g. `Baazi - `, `Naaz - `) and
 * trailing member tags (e.g. `(Gurnaaz)`, `(Gurbaaz)`) when an event is already
 * rendered inside that member's column or beside their name.
 */
export function formatMemberEventTitle(title: string, memberName?: string | null): string {
  const aliases = memberNameAliases(memberName);
  if (aliases.length === 0) return title;

  const pattern = aliases.map(escapeRegex).join('|');
  const leadingRe = new RegExp(
    `^(?:\\[\\s*(?:${pattern})\\s*\\]|\\(\\s*(?:${pattern})\\s*\\)|(?:${pattern}))\\s*[-–—:]\\s*`,
    'i',
  );
  const trailingRe = new RegExp(
    `\\s*(?:\\(\\s*(?:${pattern})\\s*\\)|\\[\\s*(?:${pattern})\\s*\\]|[-–—:]\\s*(?:${pattern}))\\s*$`,
    'i',
  );

  let current = title.trim();
  for (let i = 0; i < 4; i++) {
    const next = current.replace(leadingRe, '').replace(trailingRe, '').trim();
    if (next === current) break;
    current = next;
  }

  return current.length > 0 ? current : title;
}

/**
 * Returns true when an event card's calendar eyebrow merely repeats the column's
 * member name or alias (e.g. `BAAZ` inside `GURBAAZ`, `NAAZ` inside `GURNAAZ`),
 * while keeping distinct source calendars like `FAMILY HUB` or `Soccer Team`.
 */
export function isRedundantCalendarLabel(
  calendarName?: string | null,
  memberName?: string | null,
): boolean {
  const normalizedCal = normalizeCalendarLabel(calendarName ?? '');
  if (!normalizedCal) return true;
  const aliases = memberNameAliases(memberName);
  if (aliases.length === 0) return false;

  const normalizedAliases = new Set(aliases.map((alias) => normalizeCalendarLabel(alias)));
  return normalizedAliases.has(normalizedCal);
}

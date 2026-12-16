import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { CalendarEvent, getFullColor } from '../types';
import { FamilyMember } from '../types/family';
import {
  findMemberForCalendar,
  matchPersonColorRule,
  resolveEventColor,
} from '../utils/calendar-colors';
import { deduplicateEvents } from '../utils/event-dedupe';
import { formatMemberEventTitle } from '../utils/event-display';

interface NextUpCardProps {
  events: CalendarEvent[];
  members: FamilyMember[];
  timeFormat: '12h' | '24h';
}

/** Hero card: the next timed event that hasn't ended, and who it's for. */
export function NextUpCard({ events, members, timeFormat }: NextUpCardProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const deduped = deduplicateEvents(events, { members });
  const upcoming = deduped
    .filter((e) => !e.allDay && new Date(e.end).getTime() > now)
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  if (upcoming.length === 0) return null;

  const first = upcoming[0];
  const firstStartMs = new Date(first.start).getTime();
  const sameStart = upcoming.filter((e) => new Date(e.start).getTime() === firstStartMs);

  const who = (e: CalendarEvent) => {
    const calIds = e.sourceCalendarIds?.length ? e.sourceCalendarIds : [e.calendarId];
    const linked = findMemberForCalendar(calIds, members);
    if (linked) return linked.name;
    return (
      matchPersonColorRule(e.calendarId)?.canonicalName ??
      matchPersonColorRule(e.calendarName)?.canonicalName ??
      matchPersonColorRule(e.title)?.canonicalName
    );
  };

  const eventAccent = (e: CalendarEvent) =>
    getFullColor(resolveEventColor(e, { members }));

  const accents = sameStart.map(eventAccent);
  const sharedAccent = accents.every((c) => c === accents[0]) ? accents[0] : undefined;

  const start = new Date(first.start);
  const inProgress = start.getTime() <= now;
  const mins = Math.max(0, Math.round((start.getTime() - now) / 60000));
  const when = inProgress
    ? 'Happening now'
    : mins < 60
      ? `in ${mins} min`
      : format(start, timeFormat === '24h' ? 'HH:mm' : 'h:mm a');

  return (
    <div
      className="next-up-card"
      style={sharedAccent ? { borderLeft: `4px solid ${sharedAccent}` } : undefined}
    >
      <div className="next-up-label">Next up · {when}</div>
      {sameStart.map((e, idx) => {
        const accent = accents[idx];
        const person = who(e);
        const displayTitle = person ? formatMemberEventTitle(e.title, person) : e.title;
        return (
          <div key={e.id} className="next-up-title">
            <span
              className="next-up-dot"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <span>{displayTitle}</span>
            {person && (
              <span className="next-up-who" style={{ color: accent }}>
                {' '}— {person}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

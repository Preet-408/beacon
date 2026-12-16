import type { CSSProperties } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarEvent, getPastelColor, getFullColor } from '../types';
import { localDayKey } from '../api/date-keys';
import { eventLocalDayRange } from '../utils/month-grid';
import { useTranslation } from '../i18n';

interface EventCardProps {
  event: CalendarEvent;
  onClick?: (event: CalendarEvent) => void;
}

export function EventCard({ event, onClick }: EventCardProps) {
  const { t, dateLocale } = useTranslation();
  const pastel = getPastelColor(event.color);
  const full = getFullColor(event.color);
  const isPast = event.allDay
    ? (() => {
        const range = eventLocalDayRange(event);
        const todayKey = localDayKey();
        return Boolean(range && todayKey && range.lastInclusiveKey < todayKey);
      })()
    : parseISO(event.end).getTime() < Date.now();

  const timeLabel = event.allDay
    ? t('common.allDay')
    : `${format(parseISO(event.start), 'h:mm a', { locale: dateLocale })} - ${format(parseISO(event.end), 'h:mm a', { locale: dateLocale })}`;

  return (
    <div
      className={`event-card ${onClick ? 'event-card--clickable' : ''} ${isPast ? 'event-card--past' : ''}`}
      style={{
        backgroundColor: pastel,
        borderLeft: `4px solid ${full}`,
        '--event-accent': full,
      } as CSSProperties}
      onClick={onClick ? () => onClick(event) : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(event); } } : undefined}
    >
      <span className="event-card-calendar">{event.calendarName}</span>
      <span className="event-card-title">{event.title}</span>
      {event.location && <span className="event-card-location">{event.location}</span>}
      <span className="event-card-time">{timeLabel}</span>
    </div>
  );
}

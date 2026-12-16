import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextUpCard } from './NextUpCard';
import { CalendarEvent } from '../types';
import { FamilyMember } from '../types/family';
import { GURBAAZ_COLOR, GURNAAZ_COLOR } from '../utils/calendar-colors';

function makeFutureEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'evt-1',
    title: 'Soccer',
    start: '2999-01-01T16:00:00',
    end: '2999-01-01T17:00:00',
    allDay: false,
    calendarId: 'calendar.baaz',
    calendarName: 'Baaz',
    color: '#10b981',
    ...overrides,
  };
}

const MEMBERS: FamilyMember[] = [
  {
    id: 'm-1',
    name: 'Gurbaaz',
    avatar: '👦',
    color: '#10b981', // deliberately stale to verify canonical blue
    role: 'child',
    calendar_entity: 'calendar.baaz',
  },
  {
    id: 'm-2',
    name: 'Gurnaaz',
    avatar: '👧',
    color: '#3b82f6', // deliberately stale to verify canonical pink
    role: 'child',
    calendar_entity: 'calendar.naaz',
  },
];

describe('NextUpCard', () => {
  it('renders canonical Gurbaaz blue and Gurnaaz pink indicators and deduplicates duplicate copies', () => {
    const events: CalendarEvent[] = [
      makeFutureEvent({
        id: 'hub-copy',
        title: 'Soccer',
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        color: '#10b981',
      }),
      makeFutureEvent({
        id: 'baaz-copy',
        title: 'Soccer',
        calendarId: 'calendar.baaz',
        calendarName: 'Baaz',
        color: '#10b981',
      }),
    ];

    const { container } = render(
      <NextUpCard events={events} members={MEMBERS} timeFormat="12h" />,
    );

    expect(screen.getAllByText('Soccer')).toHaveLength(1);
    expect(screen.getByText(/Gurbaaz/)).toBeInTheDocument();

    const card = container.querySelector('.next-up-card') as HTMLElement;
    expect(card.style.borderLeft).toBe('4px solid rgb(59, 130, 246)'); // GURBAAZ_COLOR
    const dot = container.querySelector('.next-up-dot') as HTMLElement;
    expect(dot.style.backgroundColor).toBe('rgb(59, 130, 246)');
  });

  it('renders Gurnaaz in pink when her event is next up', () => {
    const events: CalendarEvent[] = [
      makeFutureEvent({
        id: 'naaz-1',
        title: 'Ballet',
        calendarId: 'calendar.naaz',
        calendarName: 'Naaz',
        color: GURBAAZ_COLOR,
      }),
    ];

    const { container } = render(
      <NextUpCard events={events} members={MEMBERS} timeFormat="12h" />,
    );

    expect(screen.getByText('Ballet')).toBeInTheDocument();
    expect(screen.getByText(/Gurnaaz/)).toBeInTheDocument();
    const dot = container.querySelector('.next-up-dot') as HTMLElement;
    expect(dot.style.backgroundColor).toBe('rgb(236, 72, 153)'); // GURNAAZ_COLOR #ec4899
    expect(GURNAAZ_COLOR).toBe('#ec4899');
  });

  it('strips redundant child-name prefix when the child name is shown beside the title', () => {
    render(
      <NextUpCard
        events={[
          makeFutureEvent({
            id: 'baaz-dress',
            title: 'Baazi - Dress-up: Jingle Bell Rock',
            calendarId: 'calendar.baaz',
            calendarName: 'Baaz',
          }),
        ]}
        members={MEMBERS}
        timeFormat="12h"
      />,
    );

    expect(screen.getByText('Dress-up: Jingle Bell Rock')).toBeInTheDocument();
    expect(screen.getByText(/Gurbaaz/)).toBeInTheDocument();
  });
});

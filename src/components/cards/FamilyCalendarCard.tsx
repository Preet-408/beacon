import { DashboardCardProps } from '../../types/dashboard-cards';
import { EventCard } from '../EventCard';
import { readBoolean } from './card-config';
import { useTranslation } from '../../i18n';
import { resolveMemberColor, resolveMemberMonogram } from '../../utils/calendar-colors';

/** Per-member calendar grid (default layout's main content). */
export function FamilyCalendarCard({ config, context }: DashboardCardProps) {
  const { t } = useTranslation();
  const { members, byMember, other, todayEvents, onEventClick, selectedMemberFilter, toggleMemberFilter, isViewingToday, eventsLoading } = context;
  const emptyLabel = eventsLoading
    ? t('dashboard.eventsLoading')
    : (isViewingToday ? t('dashboard.nothingScheduledToday') : t('dashboard.nothingScheduledThisDay'));
  const showOther = readBoolean(config, 'show_other', true);

  const hasMemberCalendars = members.some(
    (m) => m.calendar_entity || (m.additional_calendar_entities?.length ?? 0) > 0,
  );

  if (!hasMemberCalendars) {
    // Fallback: flat event list when no members have calendars assigned
    return (
      <div className="dash-events-fallback">
        <div className="dashboard-events-scroll">
          {todayEvents.length === 0 ? (
            <div className="dashboard-empty" aria-busy={eventsLoading || undefined}>
              {eventsLoading ? t('dashboard.eventsLoading') : t('dashboard.nothingScheduledOpen')}
            </div>
          ) : (
            <div className="dashboard-events-list">
              {todayEvents.map((event) => (
                <EventCard key={event.id} event={event} onClick={onEventClick} />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="dash-family-grid" style={{ '--member-count': members.length } as React.CSSProperties}>
      {members.map((member) => {
        const memberEvents = byMember.get(member.id) || [];
        const isSelected = selectedMemberFilter === member.id;
        const memberColor = resolveMemberColor(member);
        const monogram = resolveMemberMonogram(member.name);
        const isFamilyDefaultBlue =
          member.name.trim().toLowerCase() === 'family' && memberColor.toLowerCase() === '#3b82f6';
        return (
          <section
            key={member.id}
            className={`dash-member-col ${isSelected ? 'dash-member-col--selected' : ''} ${isFamilyDefaultBlue ? 'dash-member-col--family-default' : ''}`}
            style={{ '--member-accent': memberColor } as React.CSSProperties}
          >
            <button
              type="button"
              className="dash-member-header dash-member-header--clickable"
              onClick={() => toggleMemberFilter(member.id)}
              aria-pressed={isSelected}
              aria-label={t('dashboard.filterChoresFor', { name: member.name })}
            >
              <span
                className="dash-member-avatar"
                style={{ backgroundColor: memberColor + '22', borderColor: memberColor }}
              >
                <span className="dash-member-avatar-emoji" aria-hidden="true">{member.avatar}</span>
                <span className="dash-member-avatar-monogram" aria-hidden="true">{monogram}</span>
              </span>
              <span className="dash-member-name" style={{ color: memberColor }}>
                {member.name}
              </span>
            </button>
            <div className="dash-member-events">
              {memberEvents.length === 0 ? (
                <div className="dash-member-empty" aria-busy={eventsLoading || undefined}>
                  {emptyLabel}
                </div>
              ) : (
                memberEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    columnMemberName={member.name}
                    hideCalendarLabel={member.name.trim().toLowerCase() === 'family'
                      && event.calendarName?.trim().toLowerCase() === 'family hub'
                      && [member.calendar_entity, ...(member.additional_calendar_entities ?? [])].includes(event.calendarId)}
                    onClick={onEventClick}
                  />
                ))
              )}
            </div>
          </section>
        );
      })}
      {showOther && other.length > 0 && (
        <section className="dash-member-col dash-member-col--other">
          <div className="dash-member-header">
            <span className="dash-member-avatar" style={{ backgroundColor: 'var(--bg-hover)', borderColor: 'var(--border)' }}>
              📅
            </span>
            <span className="dash-member-name">{t('dashboard.other')}</span>
          </div>
          <div className="dash-member-events">
            {other.map((event) => (
              <EventCard key={event.id} event={event} onClick={onEventClick} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

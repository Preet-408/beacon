import { useState, type CSSProperties } from 'react';
import { Chore, FamilyMember } from '../types/family';
import { hapticMedium, hapticSuccess } from '../hooks/useHaptics';
import { useTranslation } from '../i18n';
import { resolveMemberColor, resolveMemberMonogram } from '../utils/calendar-colors';

interface TaskChecklistProps {
  chores: Chore[];
  completedIds: Set<string>;
  onToggle: (choreId: string) => void;
  members?: FamilyMember[];
  /** Chore ids whose latest completion was checked off by a guest. */
  guestCheckedIds?: ReadonlySet<string>;
  /** Optional cap on initially visible rows, with an inline expand/collapse toggle. */
  maxVisible?: number;
}

function AssigneeBadges({ chore, members }: { chore: Chore; members: FamilyMember[] }) {
  if (!members.length || !chore.assigned_to?.length) return null;
  const assignees = chore.assigned_to
    .map((id) => members.find((m) => m.id === id))
    .filter((m): m is FamilyMember => Boolean(m));
  if (assignees.length === 0) return null;
  return (
    <span className="task-checklist-assignees">
      {assignees.map((m) => {
        const memberColor = resolveMemberColor(m);
        const monogram = resolveMemberMonogram(m.name);
        return (
          <span
            key={m.id}
            className="task-checklist-assignee"
            title={m.name}
            aria-label={m.name}
            style={{
              backgroundColor: `${memberColor}22`,
              borderColor: memberColor,
              '--member-accent': memberColor,
            } as CSSProperties}
          >
            <span className="task-checklist-avatar" aria-hidden="true">
              <span className="task-checklist-avatar-emoji">{m.avatar}</span>
              <span className="task-checklist-avatar-monogram">{monogram}</span>
            </span>
            <span className="task-checklist-assignee-name" style={{ color: memberColor }}>
              {m.name}
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function TaskChecklist({
  chores,
  completedIds,
  onToggle,
  members = [],
  guestCheckedIds,
  maxVisible,
}: TaskChecklistProps) {
  const { t } = useTranslation();
  const [animatingId, setAnimatingId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const handleToggle = (choreId: string) => {
    if (!completedIds.has(choreId)) {
      setAnimatingId(choreId);
      setTimeout(() => setAnimatingId(null), 400);
      hapticMedium();
      // Check if this completes all tasks
      if (incomplete.length === 1) hapticSuccess();
    }
    onToggle(choreId);
  };

  const incomplete = chores.filter((c) => !completedIds.has(c.id));
  const completed = chores.filter((c) => completedIds.has(c.id));

  if (chores.length === 0) {
    return (
      <div className="task-checklist-empty">
        {t('taskChecklist.empty')}
      </div>
    );
  }

  if (incomplete.length === 0) {
    return (
      <div className="task-checklist-done">
        {t('taskChecklist.allDone')}
      </div>
    );
  }

  const ordered = [...incomplete, ...completed];
  const hasOverflow = typeof maxVisible === 'number' && maxVisible > 0 && ordered.length > maxVisible;
  const visibleChores = hasOverflow && !expanded ? ordered.slice(0, maxVisible) : ordered;
  const hiddenCount = hasOverflow ? ordered.length - visibleChores.length : 0;

  return (
    <>
      <ul className="task-checklist">
        {visibleChores.map((chore) => {
          const done = completedIds.has(chore.id);
          return (
            <li
              key={chore.id}
              className={`task-checklist-item${done ? ' task-checklist-item--done' : ''}`}
            >
              <button
                type="button"
                className={`task-checkbox ${done ? 'task-checkbox--checked' : animatingId === chore.id ? 'task-checkbox--completing' : ''}`}
                onClick={() => handleToggle(chore.id)}
                aria-label={done
                  ? t('taskChecklist.undo', { name: chore.name })
                  : t('taskChecklist.complete', { name: chore.name })}
              >
                <span className="task-checkbox-box">
                  {done && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </span>
              </button>
              <span className={`task-checklist-label${done ? ' task-checklist-label--done' : ''}`}>
                {chore.icon && <span className="task-checklist-icon">{chore.icon}</span>}
                <span className="task-checklist-name" title={chore.name}>{chore.name}</span>
                {done && guestCheckedIds?.has(chore.id) && (
                  <span className="guest-checked-label">{t('chores.checkedOffByGuest')}</span>
                )}
              </span>
              <AssigneeBadges chore={chore} members={members} />
            </li>
          );
        })}
      </ul>
      {hasOverflow && (
        <button
          type="button"
          className="task-checklist-more"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          {expanded
            ? t('weatherView.collapse')
            : t('calendar.moreEvents', { count: hiddenCount })}
        </button>
      )}
    </>
  );
}

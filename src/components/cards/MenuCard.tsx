import { useState } from 'react';
import { mealieEntryCoversDay } from '../../api/mealie';
import { DashboardCardProps } from '../../types/dashboard-cards';
import { MEAL_TYPES, MealType } from '../../types/meals';
import { useTranslation } from '../../i18n';
import { MealSlotEditor } from '../meals/MealSlotEditor';
import { MealieMealRow } from '../meals/MealieMealRow';
import { CardScrollArea } from './CardScrollArea';

const MEAL_ICONS: Record<MealType, string> = {
  Breakfast: '🌅',
  Lunch: '☀️',
  Dinner: '🌙',
  Snack: '🍎',
};

/** Sidebar "Menu" section — today's meal plan, collapsed to a compact CTA on empty days. */
export function MenuCard({ context }: DashboardCardProps) {
  const { t } = useTranslation();
  const { todaysMenu, mealPlan, onPlanMeals, mealieMeals = [], mealieUnavailable = false } = context;
  const [editing, setEditing] = useState<MealType | null>(null);
  const [expandedEmpty, setExpandedEmpty] = useState(false);

  const mealTypeLabel = (mealType: MealType) => t(`meals.${mealType.toLowerCase()}` as 'meals.breakfast');
  const hasTodaysMeals = todaysMenu.meals.length > 0
    || mealieMeals.some((entry) => mealieEntryCoversDay(entry, todaysMenu.date));
  const showSlots = hasTodaysMeals || expandedEmpty;

  return (
    <section className={`dash-sidebar-section dash-sidebar-section--menu${showSlots ? '' : ' dash-sidebar-section--menu-empty'}`}>
      <h3 className="dash-sidebar-heading">{t('dashboard.menu')}</h3>
      {!showSlots ? (
        <>
          <button
            type="button"
            className="dash-menu-empty-cta"
            onClick={() => setExpandedEmpty(true)}
          >
            <span className="dash-menu-empty-cta-icon" aria-hidden="true">🍽️</span>
            <span className="dash-menu-empty-cta-label">{t('meals.planToday')}</span>
            <span className="dash-menu-empty-cta-arrow" aria-hidden="true">›</span>
          </button>
          {mealieUnavailable && (
            <p className="meals-mealie-note">{t('meals.mealieUnavailable')}</p>
          )}
        </>
      ) : (
        <>
          <CardScrollArea>
            <ul className="dash-menu-list">
              {MEAL_TYPES.map((mealType) => {
                const meal = todaysMenu.meals.find((entry) => entry.meal_type === mealType);
                const overlays = mealieMeals.filter((entry) => (
                  entry.meal_type === mealType && mealieEntryCoversDay(entry, todaysMenu.date)
                ));
                const open = editing === mealType;
                return (
                  <li key={mealType} className="dash-menu-item">
                    <button
                      type="button"
                      className="dash-menu-button"
                      onClick={() => setEditing(open ? null : mealType)}
                      aria-label={meal
                        ? `${t('meals.editMeal')} ${mealTypeLabel(mealType)} ${meal.name}`
                        : `${t('meals.addMeal')} ${mealTypeLabel(mealType)}`}
                    >
                      <span className="dash-menu-icon">{MEAL_ICONS[mealType]}</span>
                      <span className="dash-menu-info">
                        <span className="dash-menu-type">{mealTypeLabel(mealType)}</span>
                        <span className={`dash-menu-name${meal ? '' : ' dash-menu-name--empty'}`}>
                          {meal?.name || t('meals.addMeal')}
                        </span>
                      </span>
                    </button>
                    {overlays.map((overlay, index) => (
                      <MealieMealRow
                        key={`${overlay.date}-${overlay.name}-${overlay.mealie_url ?? index}`}
                        name={overlay.name}
                        url={overlay.mealie_url}
                      />
                    ))}
                    {open && mealPlan && (
                      <MealSlotEditor
                        date={todaysMenu.date}
                        mealType={mealType}
                        entry={meal}
                        recipes={mealPlan.recipes}
                        onSave={mealPlan.upsertMeal}
                        onDelete={meal
                          ? () => mealPlan.deleteMeal({
                            date: todaysMenu.date,
                            meal_type: mealType,
                            id: meal.id,
                          })
                          : undefined}
                        onSaveRecipe={mealPlan.saveRecipe}
                        onAddIngredients={mealPlan.addIngredients}
                        onClose={() => setEditing(null)}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
            {mealieUnavailable && (
              <p className="meals-mealie-note">{t('meals.mealieUnavailable')}</p>
            )}
          </CardScrollArea>
          {onPlanMeals && (
            <button type="button" className="dash-menu-plan" onClick={onPlanMeals}>
              {t('meals.planWeek')}
            </button>
          )}
        </>
      )}
    </section>
  );
}

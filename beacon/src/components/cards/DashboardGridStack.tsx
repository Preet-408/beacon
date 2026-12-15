import { useEffect, useRef, useState } from 'react';
import { GridStack, GridStackNode, GridStackWidget } from 'gridstack';
import 'gridstack/dist/gridstack.min.css';
import { cardRegistry } from './registry';
import { CardPickerModal } from './CardPickerModal';
import { CardConfigModal } from './CardConfigModal';
import { DashboardCard, DashboardCardContext, DashboardRegion } from '../../types/dashboard-cards';

interface DashboardGridStackProps {
  region: DashboardRegion;
  cards: DashboardCard[];
  context: DashboardCardContext;
  editMode: boolean;
  onChange: (cards: DashboardCard[]) => void;
  /** Render the region as a natural-height vertical stack in view mode (used by compact layout). */
  stackFlow?: boolean;
}

const MAIN_GRID_COLUMNS = 24;
const SIDEBAR_GRID_COLUMNS = 12;
const DEFAULT_W = MAIN_GRID_COLUMNS;
const DEFAULT_H = 10;
const MARGIN = 8;
/** Viewport width (px) at or below which dashboard regions stack in normal document flow. */
export const MOBILE_STACK_BREAKPOINT = 768;
/** The main region is treated as 16 logical rows tall, so h:16 always means
 * "fill the available height" regardless of viewport size (see the
 * ResizeObserver below, which keeps cellHeight in sync with this). */
const TOTAL_ROWS = 16;

function matchesCompactViewport(maxWidth: number): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(`(max-width: ${maxWidth}px)`).matches;
  }
  return window.innerWidth <= maxWidth;
}

function useCompactViewport(maxWidth: number = MOBILE_STACK_BREAKPOINT): boolean {
  const [compact, setCompact] = useState(() => matchesCompactViewport(maxWidth));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(`(max-width: ${maxWidth}px)`);
    const update = () => setCompact(mql.matches);
    update();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', update);
      return () => mql.removeEventListener('change', update);
    }
    mql.addListener(update);
    return () => mql.removeListener(update);
  }, [maxWidth]);

  return compact;
}

/**
 * cellHeight (px) so that `rows` rows fill `height`.
 * GridStack v13 insets `--gs-item-margin-*` inside each cell rather than
 * adding gaps between rows, so total grid height is `rows * cellHeight`.
 * Floor to 0.01px so sub-pixel rounding never overflows into a scrollbar.
 */
export function cellHeightFor(height: number, rows: number): number {
  if (rows <= 0) return 1;
  const raw = Math.floor((height / rows) * 100) / 100;
  return Math.max(1, raw);
}

/** Width/height (in grid units) to seed a newly added card with, based on its registry default size. */
export function defaultSpanFor(region: DashboardRegion, size: DashboardCard['size']): { w: number; h: number } {
  if (region === 'topbar') return { w: 12, h: 2 };
  if (region === 'sidebar') return { w: SIDEBAR_GRID_COLUMNS, h: size === 'lg' ? 10 : 8 };
  if (size === 'sm') return { w: 6, h: 4 };
  if (size === 'md') return { w: 12, h: 8 };
  return { w: MAIN_GRID_COLUMNS, h: TOTAL_ROWS };
}

/**
 * Orders right-rail cards in viewing mode using any saved GridStack vertical
 * order (`layout.y`, then `layout.x`), keeping unpositioned cards after
 * positioned ones in their original array order.
 */
export function orderSidebarCards(cards: DashboardCard[]): DashboardCard[] {
  return cards
    .map((card, index) => ({ card, index }))
    .sort((a, b) => {
      const ay = a.card.layout?.y ?? Number.MAX_SAFE_INTEGER;
      const by = b.card.layout?.y ?? Number.MAX_SAFE_INTEGER;
      if (ay !== by) return ay - by;
      const ax = a.card.layout?.x ?? Number.MAX_SAFE_INTEGER;
      const bx = b.card.layout?.x ?? Number.MAX_SAFE_INTEGER;
      if (ax !== bx) return ax - bx;
      return a.index - b.index;
    })
    .map(({ card }) => card);
}

/**
 * Non-edit natural-height stack for a dashboard region. Renders cards in a
 * flex column ordered by saved GridStack position (`layout.y`, then `layout.x`)
 * so cards size to their content instead of being clipped by fixed GridStack
 * cell heights or collapsing to 0px inside auto-height mobile grid rows.
 */
function RegionCardStack({
  region,
  cards,
  context,
}: {
  region: DashboardRegion;
  cards: DashboardCard[];
  context: DashboardCardContext;
}) {
  const ordered = orderSidebarCards(cards);
  return (
    <div className={`dash-${region}-stack`} data-region={region}>
      {ordered.map((c) => {
        const definition = cardRegistry[c.type];
        if (!definition) return null;
        const Component = definition.component;
        return (
          <div key={c.id} className={`dash-${region}-stack-item`} data-card-type={c.type}>
            <Component config={c.config} context={context} />
          </div>
        );
      })}
    </div>
  );
}

/**
 * Wraps GridStack (https://gridstackjs.com/) for dashboard regions: a real
 * drag-and-resize dashboard grid, replacing the old dnd-kit + manual
 * resize-handle approach.
 *
 * In viewing mode (`!editMode`):
 * - `sidebar` and `topbar` render as natural-height flex stacks so right-rail
 *   cards and wrapped mobile weather pills are never clipped by fixed row spans.
 * - `main` switches to a natural-height flex stack on phone/narrow viewports
 *   (<= 768px) and compact layout so per-member calendar columns render in full
 *   above Menu and Tasks instead of collapsing inside GridStack's absolute grid.
 */
export function DashboardGridStack(props: DashboardGridStackProps) {
  const isCompactViewport = useCompactViewport();
  if (!props.editMode) {
    if (props.region === 'sidebar' || props.region === 'topbar') {
      return <RegionCardStack region={props.region} cards={props.cards} context={props.context} />;
    }
    if (props.region === 'main' && (isCompactViewport || props.stackFlow)) {
      return <RegionCardStack region="main" cards={props.cards} context={props.context} />;
    }
  }
  return <GridStackRegion {...props} />;
}

/**
 * React renders each card's `.grid-stack-item` / content normally (it's
 * just JSX — no manual DOM/root management); GridStack only progressively
 * *enhances* those already-rendered elements via `makeWidget()`, and we
 * track which ids have been enhanced in `madeWidgetIds`.
 */
function GridStackRegion({ region, cards, context, editMode, onChange }: DashboardGridStackProps) {
  const columnCount = region === 'sidebar' ? SIDEBAR_GRID_COLUMNS : MAIN_GRID_COLUMNS;
  const rowCount = region === 'topbar' ? 2 : TOTAL_ROWS;
  const growsWithContent = region === 'topbar';
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<GridStack | null>(null);
  const lastCellHeightRef = useRef<number | null>(null);
  const itemElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const madeWidgetIds = useRef<Set<string>>(new Set());
  const cardsRef = useRef(cards);
  /** Always the latest onChange — the GridStack 'change' listener is registered
   * once (mount-only effect) so it must not close over a stale prop. */
  const onChangeRef = useRef(onChange);
  /** w/h to seed a just-added card with (set by handleAdd, consumed once when it's turned into a widget). */
  const pendingSizeRef = useRef<Map<string, { w: number; h: number }>>(new Map());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [configuringId, setConfiguringId] = useState<string | null>(null);

  cardsRef.current = cards;
  onChangeRef.current = onChange;

  const setItemRef = (id: string, el: HTMLDivElement | null) => {
    if (el) {
      itemElsRef.current.set(id, el);
    } else {
      itemElsRef.current.delete(id);
    }
  };

  const removeCard = (id: string) => {
    const grid = gridRef.current;
    const el = itemElsRef.current.get(id);
    // Unregister from GridStack's engine while the element is still attached
    // (removeDOM: false — React removes the actual node on the next render).
    if (grid && el && madeWidgetIds.current.has(id)) {
      grid.removeWidget(el, false, false);
      madeWidgetIds.current.delete(id);
    }
    onChange(cardsRef.current.filter((c) => c.id !== id));
  };

  const syncPositions = (nodes: GridStackNode[]) => {
    const next = cardsRef.current.map((c) => {
      const node = nodes.find((n) => n.id === c.id);
      if (!node) return c;
      return { ...c, layout: { x: node.x ?? 0, y: node.y ?? 0, w: node.w ?? 1, h: node.h ?? 1 } };
    });
    // Registered once inside the mount-only effect below, so it must read
    // the latest onChange via the ref rather than closing over the prop.
    onChangeRef.current(next);
  };

  // Mount GridStack once.
  useEffect(() => {
    if (!containerRef.current) return;
    const measuredHeight = wrapperRef.current?.clientHeight || containerRef.current.clientHeight;
    const initialCellHeight = growsWithContent
      ? 48
      : measuredHeight
        ? cellHeightFor(measuredHeight, rowCount)
        : 40;
    lastCellHeightRef.current = initialCellHeight;

    const grid = GridStack.init(
      {
        column: columnCount,
        cellHeight: initialCellHeight,
        margin: MARGIN,
        float: true,
        staticGrid: !editMode,
        draggable: { handle: '.dash-card-edit-drag' },
        // We register every `.grid-stack-item` ourselves via makeWidget()
        // (see the sync effect below) so both initial and later-added cards
        // go through the same path — disable GridStack's own auto-scan of
        // existing DOM children on init to avoid double-registering them.
        auto: false,
      },
      containerRef.current,
    );
    if (!grid) return;
    gridRef.current = grid;

    grid.on('change', (_event, nodes) => syncPositions(nodes as GridStackNode[]));

    const observeTarget = wrapperRef.current ?? containerRef.current;
    const resizeObserver = growsWithContent || typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver((entries) => {
          const height = entries[0]?.contentRect.height;
          if (!height) return;
          const next = cellHeightFor(height, rowCount);
          if (lastCellHeightRef.current !== null && Math.abs(next - lastCellHeightRef.current) < 0.5) {
            return;
          }
          lastCellHeightRef.current = next;
          grid.cellHeight(next);
        });
    if (resizeObserver && observeTarget) resizeObserver.observe(observeTarget);

    return () => {
      resizeObserver?.disconnect();
      grid.destroy(false);
      gridRef.current = null;
      lastCellHeightRef.current = null;
      madeWidgetIds.current.clear();
    };
    // Only ever set up once — editMode/card changes are handled by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lock/unlock dragging & resizing.
  useEffect(() => {
    gridRef.current?.setStatic(!editMode);
  }, [editMode]);

  // Turn any newly-rendered `.grid-stack-item` element into a GridStack
  // widget. Runs after every render (cheap — guarded by madeWidgetIds), since
  // a plain dependency array can't express "this card's DOM ref just became
  // available", which happens on the very next render after it's added.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const currentIds = new Set(cards.map((c) => c.id));
    // React removes the prior view's DOM before this effect runs, but GridStack
    // retains its nodes until explicitly told otherwise. Leaving them behind
    // makes a subsequently selected view collide with invisible widgets.
    grid.engine.nodes
      .filter((node) => node.id && !currentIds.has(node.id))
      .forEach((node) => {
        if (node.el) grid.removeWidget(node.el, false, false);
        madeWidgetIds.current.delete(node.id!);
      });
    cards.forEach((c) => {
      if (madeWidgetIds.current.has(c.id)) return;
      const el = itemElsRef.current.get(c.id);
      if (!el) return;
      const sizeHint = pendingSizeRef.current.get(c.id);
      pendingSizeRef.current.delete(c.id);
      const widget: GridStackWidget = {
        id: c.id,
        x: c.layout?.x,
        y: c.layout?.y,
        w: sizeHint?.w ?? c.layout?.w ?? defaultSpanFor(region, c.size).w ?? DEFAULT_W,
        h: sizeHint?.h ?? c.layout?.h ?? defaultSpanFor(region, c.size).h ?? DEFAULT_H,
        autoPosition: !c.layout,
      };
      grid.makeWidget(el, widget);
      madeWidgetIds.current.add(c.id);
      // Existing cards (e.g. the default full-height family calendar) may
      // already occupy all the visible space — scroll new ones into view.
      if (sizeHint) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  const handleAdd = (type: string) => {
    const definition = cardRegistry[type];
    if (!definition) return;
    const newCard: DashboardCard = {
      id: `${type}-${Date.now()}`,
      type,
      size: definition.defaultSize,
      config: { ...definition.defaultConfig },
    };
    pendingSizeRef.current.set(newCard.id, defaultSpanFor(region, definition.defaultSize));
    onChange([...cardsRef.current, newCard]);
    setPickerOpen(false);
  };

  const handleConfigSave = (config: Record<string, unknown>) => {
    if (!configuringId) return;
    onChange(cardsRef.current.map((c) => (c.id === configuringId ? { ...c, config } : c)));
    setConfiguringId(null);
  };

  const configuringCard = cards.find((c) => c.id === configuringId) ?? null;

  return (
    <div ref={wrapperRef} className={`dash-gridstack-wrapper dash-gridstack-wrapper--${region}`}>
      <div className="grid-stack" ref={containerRef}>
        {cards.map((c) => {
          const definition = cardRegistry[c.type];
          if (!definition) return null;
          const Component = definition.component;
          return (
            <div key={c.id} className="grid-stack-item" ref={(el) => setItemRef(c.id, el)}>
              <div className="grid-stack-item-content">
                <div className="dash-gridstack-item-inner">
                  <Component config={c.config} context={context} />
                  {editMode && (
                    <div className="dash-card-edit-toolbar dash-card-edit-toolbar--overlay">
                      <button
                        type="button"
                        className="dash-card-edit-btn dash-card-edit-drag"
                        aria-label="Drag to move"
                        title="Drag to move"
                      >
                        ⠿
                      </button>
                      {(definition.configFields?.length ?? 0) > 0 && (
                        <button
                          type="button"
                          className="dash-card-edit-btn"
                          onClick={() => setConfiguringId(c.id)}
                          aria-label="Configure card"
                        >
                          ⚙
                        </button>
                      )}
                      <button
                        type="button"
                        className="dash-card-edit-btn dash-card-edit-remove"
                        onClick={() => removeCard(c.id)}
                        aria-label="Remove card"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {editMode && (
        <button type="button" className="dash-card-add-float" onClick={() => setPickerOpen(true)}>
          + Add Card
        </button>
      )}
      {pickerOpen && (
        <CardPickerModal region={region} onPick={handleAdd} onClose={() => setPickerOpen(false)} />
      )}
      {configuringCard && (
        <CardConfigModal card={configuringCard} onSave={handleConfigSave} onClose={() => setConfiguringId(null)} />
      )}
    </div>
  );
}

import * as React from 'react';
import styles from './hud.module.css';
import { MenuButton } from './GameMenu';

/** A relic or potion as the HUD shows it: its icon, and its name and what it does in its tooltip. */
export type HudItem = { key: string; name: string; description: string; icon: string };

/** What the HUD holds besides HP: the run's gold, potions and relics. */
export type HudBag = {
  gold: number;
  potions: HudItem[];
  /** Every potion slot shows, empty ones hollow. */
  potionSlots: number;
  relics: HudItem[];
};

/**
 * The HUD along the bottom of the screen, under the message box (in Battle,
 * under the controls), the same on every screen of a run: the relics' bar,
 * then health (a bar and numbers, no label), gold, the potions' icons and the
 * menu button. Only HP and the menu show without a `bag` (a test fight from
 * the main menu). Tapping a relic or potion shows its tooltip until anything
 * else is tapped; a potion's has Drink when `onDrink` is given. Things just
 * gotten pop in (`fresh` keys), and the gold pulses when `goldKey` changes.
 * The menu button is dimmed while the menu can't open (`menu.disabled`: a
 * story, a round under way).
 */
export const Hud = ({ hp, bag, menu, hpKey, hpClassName, goldKey, fresh, onDrink, drinkLabel }: {
  /** `held`: how much of `value` is about to go (Grit, in Battle), shown grey at the bar's end. */
  hp: { label: string; value: number; max: number; held?: number };
  bag?: HudBag;
  menu: { open: boolean; onToggle: () => void; labels: { open: string; close: string }; disabled: boolean };
  /** A new key replays the health's animation (`hpClassName`), e.g. on each hurt. */
  hpKey?: string;
  hpClassName?: string;
  /** A new key pulses the gold. */
  goldKey?: string | number;
  /** Item keys just gotten: they pop in. */
  fresh?: ReadonlySet<string>;
  /** Drinks the potion at this index; Drink shows in its tooltip only with this. */
  onDrink?: (index: number) => void;
  drinkLabel?: string;
}): React.JSX.Element => {
  const share = hp.max ? Math.min(100, Math.max(0, (hp.value / hp.max) * 100)) : 0;
  const heldShare = hp.max ? Math.min(share, ((hp.held ?? 0) / hp.max) * 100) : 0;
  const [open, setOpen] = React.useState<string | null>(null);

  // a tooltip stays up until something else is tapped
  React.useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest(`[data-hud-item="${open}"]`) || target?.closest(`.${styles.tooltip}`)) return;
      setOpen(null);
    };
    document.addEventListener('pointerdown', close, true);
    return () => document.removeEventListener('pointerdown', close, true);
  }, [open]);

  // an item that's gone (drunk) takes its tooltip with it
  const keys = bag ? [...bag.potions, ...bag.relics].map((item) => item.key) : [];
  const shown = open && keys.includes(open) ? open : null;

  const icon = (item: HudItem, index: number, kind: 'potion' | 'relic') => (
    <span key={item.key} className={styles.itemWrap}>
      <button
        data-hud-item={item.key}
        className={`${styles.icon} ${shown === item.key ? styles.iconOpen : ''} ${fresh?.has(item.key) ? styles.fresh : ''}`}
        onClick={() => setOpen(shown === item.key ? null : item.key)}
        aria-label={item.name}
      >
        {item.icon}
      </button>
      {shown === item.key && (
        <span className={`${styles.tooltip} ${kind === 'relic' ? styles.tooltipLeft : styles.tooltipRight}`} role="tooltip">
          <span className={styles.tooltipName}>{item.name}</span>
          <span className={styles.tooltipText}>{item.description}</span>
          {kind === 'potion' && onDrink && (
            <button
              className={styles.drink}
              onClick={() => {
                setOpen(null);
                onDrink(index);
              }}
            >
              {drinkLabel}
            </button>
          )}
        </span>
      )}
    </span>
  );

  return (
    <div className={styles.wrap}>
      {bag && bag.relics.length > 0 && (
        <div className={styles.relics}>{bag.relics.map((relic, i) => icon(relic, i, 'relic'))}</div>
      )}
      <div className={styles.hud}>
        {/* both keys are counters: prefixed, or two that match leave a second bar behind */}
        <div key={`hp-${hpKey}`} className={`${styles.hp} ${hpClassName ?? ''}`} aria-label={`${hp.label} ${hp.value}/${hp.max}`}>
          <span className={styles.track}>
            <span className={styles.fill} style={{ width: `${share - heldShare}%` }} />
            {heldShare > 0 && <span className={styles.held} style={{ width: `${heldShare}%` }} />}
          </span>
          <span>{hp.value}/{hp.max}</span>
        </div>
        {bag && <span key={`gold-${goldKey}`} className={`${styles.gold} ${goldKey ? styles.goldPulse : ''}`}>{bag.gold}g</span>}
        {bag && (
          <span className={styles.potions}>
            {bag.potions.map((potion, i) => icon(potion, i, 'potion'))}
            {Array.from({ length: Math.max(0, bag.potionSlots - bag.potions.length) }, (_, i) => (
              <span key={`empty-${i}`} className={styles.emptySlot} aria-hidden />
            ))}
          </span>
        )}
        <MenuButton inline open={menu.open} onToggle={menu.onToggle} labels={menu.labels} disabled={menu.disabled} />
      </div>
    </div>
  );
};

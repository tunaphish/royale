import * as React from 'react';
import styles from './hud.module.css';
import { MenuButton } from './GameMenu';

/**
 * The HUD along the bottom of the screen, under the message box (in Battle,
 * under the controls), the same on every screen of a run: health, gold, the day and slot, and the menu button.
 * Gold and the day show only when given (a test fight from the main menu has
 * neither). The menu button is dimmed while the menu can't open (`menu.disabled`:
 * a story, a round under way).
 */
export const Hud = ({ hp, gold, when, menu, hpKey, hpClassName }: {
  hp: { label: string; value: number; max: number };
  gold?: string;
  when?: string;
  menu: { open: boolean; onToggle: () => void; labels: { open: string; close: string }; disabled: boolean };
  /** A new key replays the health's animation (`hpClassName`), e.g. on each hurt in Battle. */
  hpKey?: string;
  hpClassName?: string;
}): React.JSX.Element => {
  const share = hp.max ? Math.min(100, Math.max(0, (hp.value / hp.max) * 100)) : 0;
  return (
    <div className={styles.hud}>
      <div key={hpKey} className={`${styles.hp} ${hpClassName ?? ''}`} aria-label={`${hp.label} ${hp.value}/${hp.max}`}>
        <span>{hp.label}</span>
        <span className={styles.track}>
          <span className={styles.fill} style={{ width: `${share}%` }} />
        </span>
        <span>{hp.value}/{hp.max}</span>
      </div>
      {gold && <span className={styles.item}>{gold}</span>}
      {when && <span className={styles.item}>{when}</span>}
      <MenuButton inline open={menu.open} onToggle={menu.onToggle} labels={menu.labels} disabled={menu.disabled} />
    </div>
  );
};

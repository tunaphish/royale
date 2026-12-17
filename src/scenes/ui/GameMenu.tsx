import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './gameMenu.module.css';
import type { Settings } from '../../state/saves';
import { Choice, ChoiceList } from './Choices';
import { SettingsPanel } from './SettingsPanel';

/**
 * The game's menu, the same in every scene that has one (the duel week): a button in the corner
 * opens it in the message box, tabs along the top, the open tab below; the
 * gold shows in the stage's corner while it's open (`RewardView`). Each scene
 * fills its own tabs; Settings (with the way out) is the same everywhere.
 */

/**
 * Opens and closes the menu (tap it again to close), with one thing worth a
 * glance: the day, the next bell (`when`; left out where a HUD shows it).
 * In the screen's corner, or `inline` in a HUD row.
 */
export const MenuButton = ({ open, when, onToggle, labels, inline = false, disabled = false }: {
  open: boolean;
  when?: string;
  onToggle: () => void;
  labels: { open: string; close: string };
  inline?: boolean;
  disabled?: boolean;
}): React.JSX.Element => (
  <button
    className={`${styles.menuButton} ${inline ? styles.inline : ''} ${open ? styles.active : ''}`}
    onClick={onToggle}
    disabled={disabled}
    aria-label={open ? labels.close : labels.open}
  >
    {when && <span className={styles.when}>{when}</span>}
    <span className={styles.icon}>{open ? '✕' : '☰'}</span>
  </button>
);

/** The tabs along the top of the menu. */
export const MenuTabs = <Tab extends string>({ tabs, names, current, onPick }: {
  tabs: readonly Tab[];
  names: Record<Tab, string>;
  current: Tab;
  onPick: (tab: Tab) => void;
}): React.JSX.Element => (
  <div className={styles.tabs} role="tablist">
    {tabs.map((id) => (
      <button key={id} role="tab" aria-selected={id === current} className={`${styles.tab} ${id === current ? styles.activeTab : ''}`} onClick={() => onPick(id)}>
        {names[id]}
      </button>
    ))}
  </div>
);

/** The settings tab: the shared settings, and saving and quitting to the main menu. */
export const SettingsTab = observer(({ settings, onChange, quit, onQuit }: {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
  quit: string;
  onQuit: () => void;
}) => (
  <SettingsPanel settings={settings} onChange={onChange}>
    <ChoiceList>
      <Choice onPick={onQuit}>{quit}</Choice>
    </ChoiceList>
  </SettingsPanel>
));

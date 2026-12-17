import * as React from 'react';
import styles from './choices.module.css';
import { playUiSound } from './uiSound';

/**
 * The one look for every choice in the game: dialogue choices, where to go,
 * what to do there, continuing, going back. A list of rows, each with a "›"
 * that lights up on hover or tap.
 */
export const ChoiceList = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
  <div className={styles.list} role="list">{children}</div>
);

type ChoiceProps = {
  onPick: () => void;
  children: React.ReactNode;
  /** Grey text after the label: "(free)", "×2", "(closed)". */
  note?: React.ReactNode;
  /** A line under the label: what picking it does (an event's outcome). */
  detail?: React.ReactNode;
  /** Small things on the right: who's at a place. */
  aside?: React.ReactNode;
  /** Stands out, in yellow: a star ready to play. */
  highlight?: boolean;
  /** Shown but can't be picked: a closed place. */
  disabled?: boolean;
  /** More to do on hover; the hover sound plays by itself. */
  onHover?: () => void;
};

export const Choice = ({ onPick, children, note, detail, aside, highlight, disabled, onHover }: ChoiceProps): React.JSX.Element => (
  <button
    role="listitem"
    className={[styles.choice, highlight ? styles.highlight : ''].join(' ')}
    disabled={disabled}
    onClick={onPick}
    onMouseEnter={disabled ? undefined : () => {
      playUiSound('choice-hover');
      onHover?.();
    }}
  >
    <span className={styles.marker} aria-hidden>›</span>
    <span className={styles.label}>
      {children}
      {note && <span className={styles.note}> {note}</span>}
      {detail && <span className={styles.detail}>{detail}</span>}
    </span>
    {aside && <span className={styles.aside}>{aside}</span>}
  </button>
);

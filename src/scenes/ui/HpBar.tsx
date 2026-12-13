import * as React from 'react';
import styles from './hpBar.module.css';

/** A labelled health bar, the same in Battle (both fighters) and the royale's menu. */
export const HpBar = ({ label, value, max }: { label: string; value: number; max: number }): React.JSX.Element => (
  <div className={styles.bar}>
    <span className={styles.label}>{label}</span>
    <span className={styles.track}>
      <span className={styles.fill} style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
    </span>
    <span className={styles.value}>{value}</span>
  </div>
);

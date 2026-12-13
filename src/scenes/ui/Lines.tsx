import * as React from 'react';
import styles from './lines.module.css';

/** Lines of text in the box outside a story (a list's heading), styled like a story's; `dim` for what's past. Choices are `Choices`. */
export const Lines = ({ lines, dim }: { lines: readonly string[]; dim?: boolean }): React.JSX.Element | null =>
  lines.length === 0 ? null : (
    <div className={`${styles.lines} ${dim ? styles.dim : ''}`}>
      {lines.map((line, i) => <div key={i}>{line}</div>)}
    </div>
  );

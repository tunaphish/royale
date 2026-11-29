import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './school.module.css';
import type { School } from './School';
import { imageUrl } from '../../assets/manifest';
import { dispositionBand } from '../../model/disposition';
import { BAND_NAMES, studentName } from '../../model/schoolText';

/** Every School view takes the scene. */
export type Props = { school: School };

/** Lines of text in the box, styled like a story's. Choices are `ui/Choices`. */
export const Lines = ({ lines, dim }: { lines: string[]; dim?: boolean }) => (
  <div className={`${styles.lines} ${dim ? styles.dimLines : ''}`}>
    {lines.map((line, i) => <div key={i}>{line}</div>)}
  </div>
);


/** A student's face, ringed in the color of how they feel about the player. */
export const Face = observer(({ school, student }: Props & { student: string }) => {
  const band = dispositionBand(school.state.disposition(student));
  const art = imageUrl(`characters/${student}`);
  const name = studentName(student);
  return art
    ? <img className={`${styles.face} ${styles[band]}`} src={art} alt={name} title={`${name}: ${BAND_NAMES[band]}`} />
    : <span className={`${styles.faceName} ${styles[band]}`}>{name}</span>;
});


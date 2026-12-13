import * as React from 'react';
import { motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';
import styles from './worldMap.module.css';

/** A place on a map: where it is (fractions of the map), its name, and what shows under it (faces). */
export type MapSpot = {
  id: string;
  name: string;
  at: readonly [number, number];
  /** Shown but can't be picked: closed, out of reach. */
  disabled?: boolean;
  /** Dimmed (closed): by default, whatever is disabled. */
  muted?: boolean;
  /** The scene's own look for it (dark, the final place). */
  className?: string;
  /** Under the name: who's there. */
  aside?: React.ReactNode;
};

/** How far the map zooms in on a picked place. */
const ZOOM = 1.8;

/**
 * A map drawn over the stage, the same in School (the campus) and the royale
 * (the Old Campus): the scene's art in a 100×100 box, its places as markers
 * with names. Picking one zooms to it; the scene plays a line about it that
 * asks "Go here?". Picking another moves the map on; picking none goes back
 * to the whole map.
 */
export const WorldMap = observer(({ spots, picked, onPick, art }: {
  spots: readonly MapSpot[];
  picked?: string | null;
  onPick: (id: string) => void;
  /** Drawn under the places, in a `0 0 100 100` box stretched to the map. */
  art: React.ReactNode;
}) => {
  const spot = spots.find((s) => s.id === picked);
  // always the same shape of transform: animating to 'none' makes framer-motion end at scale(0), and the map would vanish
  const [zoom, x, y] = spot ? [ZOOM, (0.5 - spot.at[0]) * 100, (0.5 - spot.at[1]) * 100] : [1, 0, 0];
  return (
    <div className={styles.map}>
      <motion.div className={styles.world} animate={{ transform: `scale(${zoom}) translate(${x}%, ${y}%)` }} transition={{ duration: 0.6, ease: 'easeInOut' }}>
        <svg className={styles.art} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>{art}</svg>
        {spots.map(({ id, name, at, disabled, muted = disabled, className, aside }) => (
          <button
            key={id}
            className={[styles.spot, picked === id ? styles.picked : '', muted ? styles.closed : '', className ?? ''].join(' ')}
            style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }}
            onClick={() => onPick(id)}
            disabled={disabled}
          >
            <span className={styles.marker} />
            <span className={styles.label}>{name}</span>
            {aside && <span className={styles.aside}>{aside}</span>}
          </button>
        ))}
      </motion.div>
    </div>
  );
});

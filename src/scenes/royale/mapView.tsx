import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './royale.module.css';
import type { TravelView } from '../../model/royale/view';
import type { Props } from './RoyaleView';

/** The map's drawing box: square, like the stage on a phone. The top is left for the status. */
const W = 100;
const H = 72;
const PAD = 8;
const TOP = 6;
const R = 2.4;

const spot = ([x, y]: [number, number]) => ({ x: PAD + x * (W - 2 * PAD), y: TOP + y * (H - TOP - PAD - 4) });

/**
 * The Old Campus, in the travel menu, as the view model has it
 * (`TravelView.map`): places and the passages between them (lit, dark, or
 * secret ones the player knows), dark wings, the wing going dark at the next
 * bell, the final place once the last bell has rung, and the player. Places
 * one passage away can be tapped to go there.
 */
export const MapView = observer(({ royale, map }: Props & { map: TravelView['map'] }) => {
  const canPick = royale.store.canPick;
  return (
    <svg className={styles.map} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
      {map.passages.map((passage) => {
        const p = spot(passage.from);
        const q = spot(passage.to);
        const classes = [
          styles.link,
          passage.dark ? styles.linkDark : '',
          passage.secret ? styles.linkSecret : '',
          passage.near ? styles.linkNear : '',
        ].join(' ');
        return <line key={passage.id} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={classes} />;
      })}
      {map.places.map((place) => {
        const { x, y } = spot(place.at);
        const way = place.passage;
        const canGo = !!way && canPick;
        const classes = [
          styles.node,
          place.dark ? styles.dark : styles.lit,
          place.goingDark ? styles.goingDark : '',
          place.final ? styles.final : '',
          canGo ? styles.canGo : '',
        ].join(' ');
        return (
          <g key={place.id} onClick={canGo ? () => royale.go(way) : undefined} className={canGo ? styles.tappable : undefined}>
            <circle cx={x} cy={y} r={R} className={classes} />
            {place.here && <circle cx={x} cy={y} r={R + 1.4} className={styles.you} />}
            <text x={x} y={y + R + 3.2} className={`${styles.placeName} ${place.visited ? '' : styles.unvisited}`}>{place.name}</text>
          </g>
        );
      })}
    </svg>
  );
});

import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './week.module.css';
import type { WeekViewModel } from '../../model/week/view';
import type { Week } from './Week';

const NODE_CLASS: Record<string, string | undefined> = {
  elite: styles.nodeElite,
  infirmary: styles.nodeInfirmary,
  shop: styles.nodeShop,
  treasure: styles.nodeTreasure,
};

const BAND_CLASS: Record<string, string | undefined> = {
  choice: styles.bandChoice,
  picked: styles.bandPicked,
  joined: styles.bandJoined,
  done: styles.bandDone,
};

const pct = (n: number) => `${n * 100}%`;

/**
 * The week over the stage: the calendar down the side, the route graph on it,
 * camps as bands along their stretch. Camps that start where the player is
 * can be picked, on their band or any of their nodes.
 */
export const WeekMap = observer(({ week, map }: { week: Week; map: WeekViewModel['map'] }) => {
  const choice = new Set(week.store.view?.choices.map((c) => c.id) ?? []);
  return (
    <div className={styles.map}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {map.edges.map((edge, i) => (
          <line
            key={i}
            x1={edge.from[0] * 100} y1={edge.from[1] * 100} x2={edge.to[0] * 100} y2={edge.to[1] * 100}
            vectorEffect="non-scaling-stroke"
            className={`${styles.edge} ${edge.between ? styles.edgeBetween : ''}`}
          />
        ))}
        {map.bands.map((band) => (
          <polyline
            key={band.id}
            points={band.points.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')}
            vectorEffect="non-scaling-stroke"
            className={`${styles.band} ${BAND_CLASS[band.state] ?? ''}`}
            onClick={choice.has(band.id) ? () => week.pickCamp(band.id) : undefined}
          />
        ))}
      </svg>
      {map.days.map((day) => (
        <div key={day.label} className={styles.day} style={{ top: pct(day.y) }}>{day.label}</div>
      ))}
      {map.nodes.map((node) => {
        const { camp } = node;
        const pickable = choice.has(camp);
        return (
          <button
            key={node.id}
            className={[styles.node, NODE_CLASS[node.activity] ?? '', node.done ? styles.nodeDone : '', node.here ? styles.nodeHere : ''].join(' ')}
            style={{ left: pct(node.at[0]), top: pct(node.at[1]) }}
            disabled={!pickable}
            onClick={() => week.pickCamp(camp)}
            aria-label={node.activity}
          >
            {node.mark}
          </button>
        );
      })}
    </div>
  );
});

import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './royale.module.css';
import { imageUrl } from '../../assets/manifest';
import { ROYALE } from '../../data/royale';
import { neighbours } from '../../model/royale/map';
import { nodeName } from '../../model/royale/narrate';
import { canSee } from '../../model/royale/run';
import { safeNodes, siteStatus } from '../../model/royale/zones';
import type { MapNode, RunState } from '../../model/royale/types';
import type { Props } from './RoyaleView';

/** The map's drawing box: wide, like the stage. Rows run left to right. */
const W = 160;
const H = 90;
const PAD = 8;
const R = 3.2;

/** Where a node is drawn: its row across, its column down. */
const place = (node: MapNode) => ({
  x: PAD + node.y * (W - 2 * PAD),
  y: PAD + Math.min(1, Math.max(0, (node.x - 0.15) / 0.7)) * (H - 2 * PAD),
});

/** The symbol on a node, once its contents are known. */
const glyph = (run: RunState, node: MapNode): string => {
  if (node.kind !== 'rest' && !run.known[node.id]) return '?';
  // nothing there: no symbol (this font draws · as a heart)
  if (run.emptied[node.id] && node.kind !== 'rest') return '';
  return { fauna: '☠', cache: '◆', event: '!', rest: '⌂', empty: '' }[node.kind];
};

/**
 * The run's map, over the stage: links, safe zones, rest sites (marked ones
 * flash, dark ones crossed out), what the player knows of each node, students
 * they can see, and themselves. Linked nodes can be tapped to move there.
 */
export const MapView = observer(({ royale }: Props) => {
  const { run, store } = royale;
  const nodes = Object.values(run.map.nodes);
  const safe = safeNodes(run, ROYALE.tuning);
  const linked = new Set(neighbours(run.map, run.you.node));
  const seen = Object.keys(run.students).filter((id) => canSee(run, id));
  return (
    <svg className={styles.map} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
      {run.map.links.map(([a, b]) => {
        const p = place(run.map.nodes[a]);
        const q = place(run.map.nodes[b]);
        const near = (a === run.you.node && linked.has(b)) || (b === run.you.node && linked.has(a));
        return <line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={near ? styles.linkNear : styles.link} />;
      })}
      {nodes.map((node) => {
        const { x, y } = place(node);
        const status = node.kind === 'rest' ? siteStatus(run, node.id) : null;
        const here = node.id === run.you.node;
        const canGo = linked.has(node.id) && royale.canAct({ kind: 'move', to: node.id });
        const classes = [
          styles.node,
          safe.has(node.id) ? styles.safe : styles.unsafe,
          status === 'marked' ? styles.marked : '',
          status === 'out' ? styles.out : '',
          node.id === run.final && run.finalKnown ? styles.final : '',
          canGo ? styles.canGo : '',
          store.selected === node.id ? styles.selected : '',
        ].join(' ');
        return (
          <g key={node.id} onClick={canGo ? () => royale.select(node.id) : undefined}>
            <title>{nodeName(run, node.id)}</title>
            <circle cx={x} cy={y} r={R} className={classes} />
            <text x={x} y={y} className={styles.glyph}>{glyph(run, node)}</text>
            {status === 'out' && <path d={`M${x - R} ${y - R}L${x + R} ${y + R}M${x + R} ${y - R}L${x - R} ${y + R}`} className={styles.cross} />}
            {here && <circle cx={x} cy={y} r={R + 1.6} className={styles.you} />}
          </g>
        );
      })}
      {seen.map((id, i) => {
        const { x, y } = place(run.map.nodes[run.students[id].node]);
        const art = imageUrl(`characters/${id}`);
        return art
          ? <image key={id} href={art} x={x + 1 + i * 0.5} y={y - 9} width={6} height={8} preserveAspectRatio="xMidYMin slice" className={styles.face} />
          : <text key={id} x={x + 4} y={y - 4} className={styles.faceName}>{royale.name(id)}</text>;
      })}
    </svg>
  );
});

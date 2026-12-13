import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './royale.module.css';
import type { RunTabView } from '../../model/royale/view';
import { WorldMap, type MapSpot } from '../ui/WorldMap';
import type { Props } from './RoyaleView';

/**
 * The Old Campus, over the stage while the menu's Run tab is open, on the
 * same map as School's campus (`WorldMap`): places and the passages between
 * them (lit, dark, or secret ones the player knows), dark wings, the wing
 * going dark at the next bell, the final place once the last bell has rung,
 * and the player. Places one passage away can be picked: the map zooms to
 * them and their line asks "Go here?".
 */
export const MapView = observer(({ royale, map }: Props & { map: RunTabView['map'] }) => {
  const { store } = royale;
  const spots: MapSpot[] = map.places.map((place) => ({
    id: place.id,
    name: place.name,
    at: place.at,
    disabled: !place.passage,
    muted: false,
    className: [
      place.dark ? styles.spotDark : styles.spotLit,
      place.goingDark ? styles.spotGoingDark : '',
      place.final ? styles.spotFinal : '',
      place.here ? styles.spotHere : '',
      place.passage ? styles.spotNear : '',
      place.visited ? '' : styles.spotUnvisited,
    ].join(' '),
  }));
  const art = (
    <>
      <rect x={0} y={0} width={100} height={100} className={styles.ground} />
      {map.passages.map((passage) => (
        <line
          key={passage.id}
          x1={passage.from[0] * 100} y1={passage.from[1] * 100} x2={passage.to[0] * 100} y2={passage.to[1] * 100}
          vectorEffect="non-scaling-stroke"
          className={[styles.link, passage.dark ? styles.linkDark : '', passage.secret ? styles.linkSecret : '', passage.near ? styles.linkNear : ''].join(' ')}
        />
      ))}
    </>
  );
  return <WorldMap spots={spots} picked={store.picked} onPick={(id) => royale.pickPlace(id)} art={art} />;
});

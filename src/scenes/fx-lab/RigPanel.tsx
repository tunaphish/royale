import * as React from 'react';
import { observer } from 'mobx-react-lite';
import { BREATHS, type BreathId } from '../../data/rigs/breathing';
import { hasFrame, RIG_FRAMES, RIG_PARTS, RIGS, type RigPart } from '../../data/rigs';
import type { FxLab } from './FxLab';
import { STILL_ART } from './fxLabStore';
import { Slider, Toggle } from './controls';
import styles from './fxlab.module.css';

/** What a part does on its own, and the picture's own frame. */
const PART_WORDS: Record<RigPart, { runs: string; rest: string }> = {
  eyes: { runs: 'blink', rest: 'open' },
  mouth: { runs: 'talk', rest: 'closed' },
  face: { runs: 'none', rest: 'off' },
  bangs: { runs: 'sway', rest: 'still' },
};

/** One part of the rig: running on its own, or held on a frame. */
const PartControls = observer(({ scene, part }: { scene: FxLab; part: RigPart }) => {
  const { store } = scene;
  const held = store.rig.hold[part];
  const { runs, rest } = PART_WORDS[part];
  return (
    <section className={styles.group}>
      <div className={styles.groupHeader}><span className={styles.groupTitle}>{part}</span></div>
      <div className={styles.buttons}>
        {/* expressions don't run on their own */}
        {part !== 'face' && <Toggle on={held === undefined} onClick={() => store.holdPart(part, undefined)}>{runs}</Toggle>}
        <Toggle on={held === null || (part === 'face' && !held)} onClick={() => store.holdPart(part, null)}>{rest}</Toggle>
        {RIG_FRAMES[part].filter((frame) => hasFrame(RIGS[store.art], frame)).map((frame) => (
          <Toggle key={frame} on={held === frame} onClick={() => store.holdPart(part, frame)}>{frame}</Toggle>
        ))}
      </div>
      {part === 'bangs' && held === undefined && (
        <Slider label="frame ms" value={store.rig.swayMs} min={60} max={600} step={10} onChange={(v) => store.setSwayMs(v)} />
      )}
    </section>
  );
});

const BreathControls = observer(({ scene }: { scene: FxLab }) => {
  const { store } = scene;
  const { lift, ms } = store.rig.breath;
  return (
    <section className={styles.group}>
      <div className={styles.groupHeader}><span className={styles.groupTitle}>breath (data/rigs/breathing.ts)</span></div>
      <div className={styles.buttons}>
        {(Object.keys(BREATHS) as BreathId[]).map((id) => (
          <Toggle key={id} on={BREATHS[id].lift === lift && BREATHS[id].ms === ms} onClick={() => store.setBreath(BREATHS[id])}>{id}</Toggle>
        ))}
      </div>
      <Slider label="lift" value={lift} min={0} max={8} step={0.1} onChange={(v) => store.setBreath({ lift: v, ms })} />
      <Slider label="breath ms" value={ms} min={800} max={8000} step={100} onChange={(v) => store.setBreath({ lift, ms: v })} />
    </section>
  );
});

/** The character's moving parts (`data/rigs/`), each run or held on its own. */
export const RigPanel = observer(({ scene }: { scene: FxLab }) => {
  const { store } = scene;
  const rig = RIGS[store.art];
  return (
    <>
      <div className={styles.label}>art</div>
      <div className={styles.buttons}>
        {[...Object.keys(RIGS), STILL_ART].map((art) => (
          <Toggle key={art} on={store.art === art} onClick={() => scene.showArt(art)}>{art}</Toggle>
        ))}
        <Toggle on={store.fullShot} onClick={() => scene.setFullShot(!store.fullShot)}>full body</Toggle>
        {/* they can sit right over a face */}
        <Toggle on={store.foreground.on} onClick={() => store.setForeground('on', !store.foreground.on)}>petals</Toggle>
      </div>
      {!rig && <div className={styles.hint}>A still picture: no moving parts in data/rigs/.</div>}
      {rig && RIG_PARTS.filter((part) => rig[part]).map((part) => <PartControls key={part} scene={scene} part={part} />)}
      {rig?.glow && (
        <section className={styles.group}>
          <div className={styles.groupHeader}>
            <span className={styles.groupTitle}>eye glow (data/rigs/eyeGlow.ts)</span>
            <Toggle on={store.rig.glow > 0} onClick={() => store.setGlow(store.rig.glow > 0 ? 0 : 1)}>{store.rig.glow > 0 ? 'on' : 'off'}</Toggle>
          </div>
          <Slider label="glow" value={store.rig.glow} min={0} max={1} step={0.05} onChange={(v) => store.setGlow(v)} />
        </section>
      )}
      {rig?.chest && <BreathControls scene={scene} />}
    </>
  );
});

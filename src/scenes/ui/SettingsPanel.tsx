import * as React from 'react';
import { observer } from 'mobx-react-lite';
import type { Settings } from '../../state/saves';
import styles from './settings.module.css';

const TEXT_SPEEDS = [{ name: 'Slow', value: 0.5 }, { name: 'Normal', value: 1 }, { name: 'Fast', value: 2 }];

type Props = {
  /** The session's settings (`session.settings`), observable. */
  settings: Settings;
  /** Applies and saves changes; the screen decides what else to do (play a sound, update its FX). */
  onChange: (changes: Partial<Settings>) => void;
  /** Extra things under the settings, outside their padding: School's "save and quit". */
  children?: React.ReactNode;
};

/** Volume, text speed, FX and CRT settings, for any screen. Changes apply straight away and are saved. */
export const SettingsPanel = observer(({ settings, onChange, children }: Props): React.JSX.Element => (
  <>
    <div className={styles.settings}>
      <label className={styles.row}>
        <span>Volume</span>
        <input
          type="range" min={0} max={1} step={0.05} value={settings.volume}
          className={styles.slider}
          onChange={(e) => onChange({ volume: Number(e.target.value) })}
        />
        <span className={styles.note}>{Math.round(settings.volume * 100)}%</span>
      </label>
      <SettingChoices label="Text speed" options={TEXT_SPEEDS} value={settings.textSpeed} onPick={(textSpeed) => onChange({ textSpeed })} />
      <SettingChoices
        label="Effects"
        options={[{ name: 'High', value: 'high' as const }, { name: 'Low', value: 'low' as const }]}
        value={settings.fxQuality}
        onPick={(fxQuality) => onChange({ fxQuality })}
      />
      <SettingChoices
        label="Shake & flash"
        options={[{ name: 'On', value: false }, { name: 'Off', value: true }]}
        value={settings.reducedMotion}
        onPick={(reducedMotion) => onChange({ reducedMotion })}
      />
      <SettingChoices
        label="CRT screen"
        options={[{ name: 'On', value: true }, { name: 'Off', value: false }]}
        value={settings.crt}
        onPick={(crt) => onChange({ crt })}
      />
    </div>
    {children}
  </>
));

const SettingChoices = <T,>({ label, options, value, onPick }: { label: string; options: { name: string; value: T }[]; value: T; onPick: (value: T) => void }) => (
  <div className={styles.row}>
    <span>{label}</span>
    <span className={styles.segments}>
      {options.map((option) => (
        <button key={option.name} className={`${styles.segment} ${option.value === value ? styles.picked : ''}`} onClick={() => onPick(option.value)}>
          {option.name}
        </button>
      ))}
    </span>
  </div>
);

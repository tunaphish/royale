import * as Phaser from 'phaser';
import * as React from 'react';
import { observable } from 'mobx';
import { observer } from 'mobx-react-lite';
import styles from './glossary.module.css';
import ReactOverlay from '../../plugins/ReactOverlay';
import { SceneExit } from '../common/sceneExit';
import { SceneFade } from '../ui/SceneFade';
import { MenuTabs } from '../ui/GameMenu';
import { Choice, ChoiceList } from '../ui/Choices';
import { MENU_TEXT } from '../../data/menuText';
import { ANNOUNCE_MS, BASICS, PASSIVES, STORED_TECHNIQUES, TECHNIQUES } from '../../data/battle';
import { ENEMIES, ENEMY_TECHNIQUES, STORED_ENEMY_TECHNIQUES } from '../../data/enemies';
import { entriesOf, type GlossarySection } from '../../model/glossary';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Glossary',
};

const TABS = ['enemies', 'techniques'] as const;
type Tab = (typeof TABS)[number];

const T = MENU_TEXT.glossary;

/** Any technique's name by ID, for lists of IDs in the data; anything else as it is. */
const nameOf = (id: string): string =>
  ENEMY_TECHNIQUES[id]?.name ?? STORED_ENEMY_TECHNIQUES[id]?.name ?? TECHNIQUES[id]?.name ?? PASSIVES[id]?.name ?? STORED_TECHNIQUES[id]?.name ?? id;

/** What the glossary shows, from the data as it is: every enemy, and every technique (the player's and the enemies'). */
const sections = (): Record<Tab, GlossarySection[]> => ({
  enemies: [{
    title: T.sections.enemies,
    entries: entriesOf(ENEMIES, nameOf, () => [{ label: T.announce, value: `${ANNOUNCE_MS / 1000}s` }]),
  }],
  techniques: [
    { title: T.sections.actives, entries: entriesOf(TECHNIQUES, nameOf) },
    { title: T.sections.basics, entries: entriesOf(BASICS, nameOf, (id) => [{ label: T.quadrant, value: id.replace('-', ' ') }]) },
    { title: T.sections.passives, entries: entriesOf(PASSIVES, nameOf) },
    { title: T.sections.enemyTechniques, entries: entriesOf(ENEMY_TECHNIQUES, nameOf) },
    { title: T.sections.stored, entries: [...entriesOf(STORED_TECHNIQUES, nameOf), ...entriesOf(STORED_ENEMY_TECHNIQUES, nameOf)] },
  ].filter((section) => section.entries.length > 0),
});

/**
 * The glossary, from the main menu: every enemy and every technique with all
 * of its data (`model/glossary.ts` lays it out), in two tabs. Tap an entry to
 * open it. Back leads to the main menu.
 */
export class Glossary extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  exit: SceneExit;
  readonly tab = observable.box<Tab>('enemies');
  /** The entry open, by section and ID. */
  readonly open = observable.box<string | null>(null);

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.exit = new SceneExit(this);
  }

  create(): void {
    this.exit.fadeIn();
    this.reactOverlay.create(<GlossaryView glossary={this} />, this);
  }

  showTab(tab: Tab): void {
    if (tab === this.tab.get()) return;
    this.sound.play('choice-select');
    this.tab.set(tab);
    this.open.set(null);
  }

  toggle(key: string): void {
    this.sound.play(this.open.get() === key ? 'menu-exit' : 'choice-hover');
    this.open.set(this.open.get() === key ? null : key);
  }

  back(): void {
    if (this.exit.leaving) return;
    this.sound.play('menu-exit');
    this.exit.to('MainMenu');
  }
}

const GlossaryView = observer(({ glossary }: { glossary: Glossary }) => {
  const tab = glossary.tab.get();
  const open = glossary.open.get();
  const all = React.useMemo(sections, []);
  return (
    <SceneFade leaving={glossary.exit.leaving} className={styles.container}>
      <h1 className={styles.title}>{T.title}</h1>
      <MenuTabs tabs={TABS} names={T.tabs} current={tab} onPick={(id) => glossary.showTab(id)} />
      <div className={styles.list}>
        {all[tab].map((section) => (
          <section key={section.title}>
            <h2 className={styles.section}>{section.title}</h2>
            {section.entries.map((entry) => {
              const key = `${section.title}:${entry.id}`;
              const isOpen = open === key;
              return (
                <div key={key} className={`${styles.entry} ${isOpen ? styles.open : ''}`}>
                  <button className={styles.head} onClick={() => glossary.toggle(key)}>
                    <span className={styles.name}>{entry.name}</span>
                    <span className={styles.id}>{entry.id}</span>
                  </button>
                  {entry.description && <p className={styles.description}>{entry.description}</p>}
                  {isOpen && (
                    <dl className={styles.facts}>
                      {entry.facts.map((fact, i) => (
                        <React.Fragment key={i}>
                          <dt>{fact.label}</dt>
                          <dd>{fact.value}</dd>
                        </React.Fragment>
                      ))}
                    </dl>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>
      <div className={styles.back}>
        <ChoiceList>
          <Choice onPick={() => glossary.back()}>{T.back}</Choice>
        </ChoiceList>
      </div>
    </SceneFade>
  );
});

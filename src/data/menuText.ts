/** Every word on the menus outside the game: the main menu, the story list, settings. */
export const MENU_TEXT = {
  title: 'royale',
  patchNotes: 'patch notes',
  version: (version: string) => `v${version}`,
  main: {
    continue: 'Continue',
    newGame: 'New game',
    confirmNewGame: 'Replace your save? Tap again',
    stories: 'Stories',
    battle: 'Battle',
    glossary: 'Glossary',
    fxLab: 'FX lab',
    settings: 'Settings',
    back: 'Back',
  },
  /** The opponents, listed when Battle is picked: every enemy with a fight of its own. */
  battle: {
    /** Its HP a round, and how many rounds. */
    health: (hp: number, rounds: number) => `${rounds} x ${hp} HP`,
    back: 'Back',
  },
  /** Every enemy and technique, with all their data (`scenes/glossary/`). */
  glossary: {
    title: 'glossary',
    tabs: { enemies: 'Enemies', techniques: 'Techniques' },
    sections: {
      enemies: 'Enemies',
      actives: 'Player actives',
      basics: 'Basics (free, one a quadrant)',
      passives: 'Player passives',
      enemyTechniques: 'Enemy techniques',
      stored: 'Stored (never offered)',
    },
    /** Every enemy's: the same for all. */
    announce: 'announce (every enemy)',
    quadrant: 'quadrant',
    back: 'Main menu',
  },
  stories: {
    title: 'stories',
    back: 'Main menu',
  },
  settings: {
    volume: 'Volume',
    textSpeed: 'Text speed',
    speeds: { slow: 'Slow', normal: 'Normal', fast: 'Fast' },
    effects: 'Effects',
    high: 'High',
    low: 'Low',
    shake: 'Shake & flash',
    crt: 'CRT screen',
    on: 'On',
    off: 'Off',
  },
};

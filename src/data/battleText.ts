
/**
 * Every word the battle puts on screen, popups included. Placeholder
 * wording. Views, the scene and the stage don't write English; they come here.
 *
 * The game's font draws `·` and `×` as hearts and has no `−`: use `/`, `x` and `-`.
 */
export const BATTLE_TEXT = {
  /** The menu, from the HUD's button: settings, and the way out. */
  menu: { open: 'Open the menu', close: 'Close the menu', quit: 'Quit to the main menu' },
  hud: {
    hp: 'HP',
    /** A big hit's countdown: its name and a mark. */
    bigHit: (name: string) => `${name} ◆`,
    /** Free taps left on a committed technique. */
    taps: (taps: number) => `(${taps})`,
  },

  flee: { label: 'Flee', note: '(costs gold, HP and ELO)' },

  /** Preparing before a round, in the message box. */
  prepare: {
    /** Before the first round: how mana works. */
    opening: 'Field what your mana covers. What you don\'t spend carries over to the next round.',
    /** The player's mana: what there is, what the loadout costs, and what carries over (or how much too much it costs). */
    mana: (mana: number, cost: number, left: number) =>
      left >= 0 ? `Mana ${mana}: fielding ${cost}, ${left} carries over.` : `Mana ${mana}: fielding ${cost}, ${-left} too much.`,
    /** The enemy's mana, in its tab: what it fields, and what it holds back for later. */
    enemyMana: (mana: number, cost: number, left: number) => `Mana ${mana}: fielding ${cost}, holding back ${left}.`,
    /** Above what the enemy owns but isn't fielding this round. */
    held: 'Held back:',
    /** A technique's cost, on the right of its line. */
    cost: (cost: number) => `${cost} mana`,
    /** The tabs: the player's loadout, and the enemy's techniques (by its name). */
    tabs: (enemy: string) => ({ loadout: 'Loadout', enemy }),
    /** An enemy technique's limb, beside its name. */
    limb: (limb: string) => `(${limb})`,
    /** Above the passives. Each sits on its own quadrant. */
    passives: 'Passives:',
    /** Where the next pick goes. */
    placing: (quadrant: string) => `On your ${quadrant}:`,
    fight: 'Fight',
  },

  /** The fight's outcome, as lines in the message box like the week's results. */
  after: { continue: 'Continue', again: 'Fight again', menu: 'Main menu' },

  /** Popups over the stage (`BattleStage`). */
  popup: {
    /** A blow's damage; `halved` by super armor, `armored`: what armor took off. */
    damage: (damage: number, halved: boolean, armored: number) => `${damage}${halved ? ' ½' : ''}${armored > 0 ? ` (-${armored})` : ''}`,
    crit: (damage: string) => `CRIT ${damage}!`,
    warded: 'warded',
    parried: 'parried!',
    /** A limb broken: every technique on it. */
    broken: (names: string[]) => `${names.join(' & ')} broken!`,
    miss: 'miss',
    clash: 'CLASH',
    critClash: 'CRIT CLASH!',
    sweep: 'SWEEP',
    parry: (crit: boolean) => `${crit ? 'CRIT ' : ''}PARRY`,
    evade: (crit: boolean) => `${crit ? 'CRIT ' : ''}EVADE`,
    /** A blow guarded: what got through, if anything. */
    blocked: (damage: number) => (damage > 0 ? `-${Math.round(damage)} blocked` : 'blocked'),
    /** A blow that hurt. */
    hurt: (damage: number) => `-${Math.round(damage)}`,
    thorns: 'thorns!',
    /** A blow on the same limb, read and caught. */
    caught: 'caught!',
    /** A crit on a draw. */
    stagger: 'STAGGER!',
    /** A rest cut short by a blow. */
    interrupted: (name: string) => `${name} interrupted!`,
    /** HP the enemy got back resting, shown when the rest is over. */
    enemyHealed: (hp: number) => `+${Math.round(hp)}`,
  },
};

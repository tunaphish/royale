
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
    /** Free taps left on a committed technique. */
    taps: (taps: number) => `(${taps})`,
    /** The action button while locked out. */
    locked: 'LOCKED',
  },

  flee: { label: 'Flee', note: '(costs gold, HP and ELO)' },

  /** Preparing before a round: the controls, the picker over the stage, the enemy's techniques. */
  prepare: {
    /** Above an enemy technique, popped up from its badge. */
    enemyTab: 'Their technique',
    /** A technique's mana cost, on the right of its line (its ATB cost follows as bars). */
    cost: (cost: number) => `${cost} mana`,
    /** A passive's cost. */
    passiveCost: (cost: number) => `${cost} mana`,
    /** Closes the picker or an enemy technique. */
    close: 'Close',
    /** The passives' button, and above their picker (passives are off for now: neither is shown). */
    passives: 'Passives',
    /** Where the next pick goes. */
    placing: (slot: number) => `Slot ${slot}:`,
    /** An empty slot. */
    empty: '-',
    fight: 'Fight',
  },

  /** The fight's outcome, as lines in the message box like the week's results. */
  after: { continue: 'Continue', again: 'Fight again', menu: 'Main menu' },

  /** Popups over the stage (`BattleStage`). */
  popup: {
    /** A blow's damage; `halved` by super armor, `armored`: what armor took off. */
    damage: (damage: number, halved: boolean, armored: number) => `${damage}${halved ? ' ½' : ''}${armored > 0 ? ` (-${armored})` : ''}`,
    crit: (damage: string) => `CRIT ${damage}!`,
    parried: 'parried!',
    /** A stance broken by a full charge. */
    broken: (name: string) => `${name} broken!`,
    miss: 'miss',
    /** Overspent the ATB bar: locked out. */
    overspent: 'LOCKED OUT',
    sweep: 'SWEEP',
    parry: (crit: boolean) => `${crit ? 'CRIT ' : ''}PARRY`,
    evade: (crit: boolean) => `${crit ? 'CRIT ' : ''}EVADE`,
    /** A blow guarded: what got through, if anything. */
    blocked: (damage: number) => (damage > 0 ? `-${Math.round(damage)} blocked` : 'blocked'),
    /** A blow that hurt. */
    hurt: (damage: number) => `-${Math.round(damage)}`,
    thorns: 'thorns!',
    /** A crit on a draw. */
    stagger: 'STAGGER!',
    /** A cast cut off by a blow inside its arc. */
    interrupt: 'INTERRUPT',
    /** A cast's ward broken by a blow: the cast goes on. */
    wardBreak: 'WARD BROKEN',
    /** A rest cut short by a blow. */
    interrupted: (name: string) => `${name} interrupted!`,
    /** The player's spell broken by losing HP. */
    fizzle: 'FIZZLE',
    /** Sunder: its damage (what it broke where it landed goes with it, if there was any). */
    sunder: (damage: number) => `SUNDER ${damage}`,
    /** A curse put on: its name, by curse (its sigil on the ring). */
    curse: { leaden: 'LEADEN', sealed: 'SEALED', jinx: 'JINXED' },
    /** A replating cast landed. */
    replate: 'plated',
    /** HP the enemy got back resting, shown when the rest is over. */
    enemyHealed: (hp: number) => `+${Math.round(hp)}`,
  },
};

import type { DuelResult } from '../model/battle/duel';

/**
 * Every word the battle puts on screen, popups included. Placeholder
 * wording. Views, the scene and the stage don't write English; they come here.
 *
 * The game's font draws `·` and `×` as hearts and has no `−`: use `/`, `x` and `-`.
 */
export const BATTLE_TEXT = {
  hud: {
    hp: 'HP',
    skill: 'Skill',
    /** A big hit's countdown: its name and a mark. */
    bigHit: (name: string) => `${name} ◆`,
    /** Free taps left on a committed technique. */
    taps: (taps: number) => `(${taps})`,
  },

  flee: { label: 'Flee', note: '(costs gold, HP and ELO)' },

  /** The fight's outcome, as lines in the message box like School's results. */
  result: { won: 'You won.', lost: 'You lost.', fled: 'You got away.' } satisfies Record<DuelResult, string>,
  after: { continue: 'Continue', again: 'Fight again', menu: 'Main menu' },

  /** Popups over the stage (`BattleStage`). */
  popup: {
    /** A blow's damage; `halved` by super armor, `armored`: what armor took off. */
    damage: (damage: number, halved: boolean, armored: number) => `${damage}${halved ? ' ½' : ''}${armored > 0 ? ` (-${armored})` : ''}`,
    crit: (damage: string) => `CRIT ${damage}!`,
    warded: 'warded',
    parried: 'parried!',
    broken: (name: string) => `${name} broken!`,
    miss: 'miss',
    clash: 'CLASH',
    critClash: 'CRIT CLASH!',
    sweep: 'SWEEP',
    parry: (crit: boolean) => `${crit ? 'CRIT ' : ''}PARRY`,
    evade: (crit: boolean) => `${crit ? 'CRIT ' : ''}EVADE`,
    blocked: 'blocked',
    /** A blow that hurt; `exhausted`, it hit twice as hard. */
    hurt: (damage: number, exhausted: boolean) => `-${damage}${exhausted ? ' x2' : ''}`,
    thorns: 'thorns!',
    healed: (hp: number) => `+${Math.round(hp)}`,
    shattered: 'shattered',
  },
};

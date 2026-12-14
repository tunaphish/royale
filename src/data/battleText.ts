
/**
 * Every word the battle puts on screen, popups included. Placeholder
 * wording. Views, the scene and the stage don't write English; they come here.
 *
 * The game's font draws `·` and `×` as hearts and has no `−`: use `/`, `x` and `-`.
 */
export const BATTLE_TEXT = {
  hud: {
    hp: 'HP',
    /** The round under way, of how many. */
    round: (round: number, rounds: number) => `Round ${round}/${rounds}`,
    /** A big hit's countdown: its name and a mark. */
    bigHit: (name: string) => `${name} ◆`,
    /** Free taps left on a committed technique. */
    taps: (taps: number) => `(${taps})`,
  },

  flee: { label: 'Flee', note: '(costs gold, HP and ELO)' },

  /** Preparing before a round, in the message box. */
  prepare: {
    /** Before the first round. */
    opening: 'Put an active on each quadrant: pick a quadrant, then an active.',
    /** Before a later round. */
    next: (round: number, rounds: number) => `Round ${round} of ${rounds}.`,
    /** What the enemy picked; `replaced`, the active it gave up for it. */
    enemyPicked: (enemy: string, technique: string, replaced: string | null) =>
      `${enemy} takes up ${technique}${replaced ? ` (for ${replaced})` : ''}.`,
    /** An active's note: its cooldown, and the quadrant it's on if it's in the loadout. */
    note: (cooldownMs: number, on: string | null) => `(${Math.round(cooldownMs / 100) / 10}s${on ? `, on ${on}` : ''})`,
    /** Between rounds: the offers, one to take at most, onto the quadrant picked. */
    offers: (quadrant: string) => `Take one onto your ${quadrant}:`,
    /** The opening: where the next pick goes. */
    placing: (quadrant: string) => `On your ${quadrant}:`,
    /** A quadrant with nothing on it. */
    empty: '—',
    /** Shattering a limb: everything on it gone, HP back. */
    shatter: (limb: string, heal: number) => `Shatter ${limb} (+${heal} HP)`,
    shatterNote: (names: string[]) => `(${names.join(', ')})`,
    fight: 'Fight',
  },

  /** The fight's outcome, as lines in the message box like School's results. */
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
    healed: (hp: number) => `+${Math.round(hp)}`,
    shattered: 'shattered',
  },
};

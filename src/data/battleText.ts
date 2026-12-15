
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
    opening: (actives: number, passives: number) => `Put up to ${actives} actives over your basics (pick a quadrant, then an active), and take up to ${passives} passives.`,
    /** The tabs: the player's loadout, and the enemy's techniques (by its name). */
    tabs: (enemy: string) => ({ loadout: 'Loadout', enemy }),
    /** An enemy technique's limb, beside its name. */
    limb: (limb: string) => `(${limb})`,
    /** Between rounds: one technique to take, any: an active onto the quadrant picked, or a passive. */
    take: (quadrant: string) => `Take one technique: an active onto your ${quadrant}, or a passive.`,
    /** Above the passives. Each sits on its own quadrant, and goes if it's shattered. */
    passives: 'Passives:',
    /** The opening: where the next pick goes. */
    placing: (quadrant: string) => `On your ${quadrant}:`,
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

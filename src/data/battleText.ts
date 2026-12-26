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
    /** A stance whose bar is overspent. */
    exhausted: 'EXHAUSTED',
    /** A stance's tab, by its number. */
    stance: (stance: number) => `${stance + 1}`,
    /** A stance's name with the attacks landed in a row in it (Spirit Blade). */
    streak: (name: string, streak: number) => `${name} x${streak}`,
  },

  flee: { label: 'Flee', note: '(costs gold, HP and ELO)' },

  /** At the top of the stage while the enemy is staggered. */
  staggered: 'Staggered',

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
    /** A stance's bar overspent. */
    exhausted: 'EXHAUSTED',
    evade: (crit: boolean) => `${crit ? 'CRIT ' : ''}EVADE`,
    /** A blow blocked. */
    blocked: 'blocked',
    /** A blow's damage held back by Grit. */
    held: (damage: number) => `${Math.round(damage)}`,
    /** Crack breaking something the enemy built. */
    crack: 'CRACK',
    /** Cut Through: the damage it did back. */
    cut: (damage: number) => `CUT ${damage}`,
    /** The player's Ward going up, and a hit meeting it. */
    ward: 'WARD',
    warded: 'warded',
    /** A blow that hurt. */
    hurt: (damage: number) => `-${Math.round(damage)}`,
    thorns: 'thorns!',
    /** The enemy's next action put off: a crit evade on a draw, a big attack in Off Balance. */
    daze: 'DAZED!',
    /** Everything the enemy built broken. */
    stagger: 'STAGGER!',
    /** A cast stopped by blows on its arc. */
    interrupt: 'INTERRUPT',
    /** A blow on a cast's arc short of its threshold: how much more it takes. */
    castHit: (left: number) => `${Math.ceil(left)} more`,
    /** A cast's ward broken by a blow: the cast goes on. */
    wardBreak: 'WARD BROKEN',
    /** A rest cut short by a blow. */
    interrupted: (name: string) => `${name} interrupted!`,
    /** The player's cast broken by the damage they took. */
    fizzle: 'FIZZLE',
    /** A Technique of the player's up. */
    technique: (name: string) => `${name}!`,
    /** A Technique of the player's disabled by enemy Magic. */
    disabled: (name: string) => `${name} lost`,
    /** Magic: its damage. */
    magic: (damage: number) => `MAGIC ${damage}`,
    /** A curse put back on: its name, by curse (its sigil on the ring). */
    curse: { leaden: 'LEADEN', jinx: 'JINXED', muddle: 'MUDDLED' },
    /** A replating cast landed. */
    replate: 'rebuilt',
    /** HP the enemy got back resting, shown when the rest is over. */
    enemyHealed: (hp: number) => `+${Math.round(hp)}`,
  },
};

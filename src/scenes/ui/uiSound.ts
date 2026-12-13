/**
 * The interface's own sounds, played from React (a choice hovered): the
 * React overlay hands over the game's sound manager when it starts
 * (`setUiSounds`), so views don't route every hover through their scene.
 */
export type UiSound = 'choice-hover' | 'choice-select' | 'menu-exit';

let play: ((key: UiSound) => void) | null = null;

export const setUiSounds = (player: (key: UiSound) => void): void => {
  play = player;
};

export const playUiSound = (key: UiSound): void => play?.(key);

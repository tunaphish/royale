import type * as Phaser from 'phaser';
import type GameSession from './plugins/GameSession';
import type { StoryPlayer } from './scenes/story/StoryPlayer';

/**
 * Dev builds only: `window.royale` in the browser console, for poking at the
 * game and driving it from scripts (tests in the browser pane, quick checks):
 *
 *   royale.scene('School').goTo('library')
 *   royale.session().state.gold
 *   await royale.skipStory()
 */
export type DevHook = {
  game: Phaser.Game;
  /** A running scene by key, e.g. `School`, typed loosely: anything the scene has is there. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  scene(key: string): any;
  session(): GameSession;
  /** The story player of the running story screen (School or Dialogue), if one is up. */
  player(): StoryPlayer | undefined;
  /** Plays the current story to its end, taking the first choice each time. Resolves once it's over. */
  skipStory(): Promise<void>;
};

declare global {
  interface Window {
    royale?: DevHook;
  }
}

export function installDevHook(game: Phaser.Game): void {
  if (!import.meta.env.DEV) return;
  const player = (): StoryPlayer | undefined =>
    game.scene.getScenes(true).map((scene) => (scene as Phaser.Scene & { player?: StoryPlayer }).player).find(Boolean);

  window.royale = {
    game,
    scene: (key) => game.scene.getScene(key),
    session: () => game.plugins.get('game-session') as GameSession,
    player,
    async skipStory() {
      const story = player();
      for (let i = 0; i < 500 && story?.playing; i++) {
        if (story.store.choices) story.selectChoice(story.store.choices[0]);
        else story.advance();
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    },
  };
}

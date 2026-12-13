import * as React from 'react';
import { observer } from 'mobx-react-lite';

import styles from '../story/story.module.css';
import { Dialogue } from './Dialogue';
import { CardView, StageView, StoryBox } from '../story/StoryViews';
import { SceneFade } from '../ui/SceneFade';

/** One story on the stage and in the message box, fading out when it ends. */
export const DialogueView = observer(({ dialogue }: { dialogue: Dialogue }): React.JSX.Element => (
  <SceneFade leaving={dialogue.exit.leaving} className={styles.container}>
    <StageView player={dialogue.player} />
    <div className={styles.menu}>
      <StoryBox player={dialogue.player} />
    </div>
    <CardView player={dialogue.player} />
  </SceneFade>
));

import * as React from 'react';
import { motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';
import { SCENE_FADE_MS } from '../common/sceneExit';

/** A scene's UI, fading in as it starts and out with the camera as it leaves (`SceneExit`). */
export const SceneFade = observer(({ leaving, className, children }: { leaving: boolean; className?: string; children: React.ReactNode }) => (
  <motion.div className={className} initial={{ opacity: 0 }} animate={{ opacity: leaving ? 0 : 1 }} transition={{ duration: SCENE_FADE_MS / 1000 }}>
    {children}
  </motion.div>
));

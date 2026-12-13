import * as React from 'react';
import { observer } from 'mobx-react-lite';
import { AnimatePresence, motion } from 'framer-motion';
import styles from './rewards.module.css';
import type { RewardStore } from '../school/Rewards';

export type RewardViewProps = {
  rewards: RewardStore;
  /** Gold to show in the corner while nothing pops up (a menu is open), or null for none. */
  gold?: number | null;
};

const slideDown = {
  initial: { opacity: 0, y: -12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { duration: 0.25 },
};

/**
 * Rewards over the stage, as `Rewards` shows them: the gold pop-up in the
 * top-left corner and Persona-style banners. School and the royale both use it.
 */
export const RewardView = observer(({ rewards, gold = null }: RewardViewProps) => {
  const { goldPop, banners } = rewards;
  const banner = banners[0];
  return (
    <>
      <AnimatePresence>
        {!goldPop && gold !== null && (
          <motion.div key="gold" className={styles.goldPop} {...slideDown}>
            <span className={styles.goldPopAmount}>{gold}g</span>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {goldPop && (
          <motion.div key={goldPop.id} className={styles.goldPop} {...slideDown}>
            <span className={styles.goldPopAmount}>{goldPop.amount >= 0 ? '+' : ''}{goldPop.amount}g</span>
            <span className={styles.goldPopTotal}>{goldPop.total}g</span>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.id}
            className={styles.banner}
            initial={{ opacity: 0, x: '-110%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '40%' }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          >
            <span className={styles.bannerText}>{banner.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});

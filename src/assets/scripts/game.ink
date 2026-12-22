// Shared by every story: add `INCLUDE game.ink` at the top of a story file.
//
// These functions read and change the game's state. The game binds the real
// versions in code (src/scenes/story/inkBindings.ts). The fallback
// versions below are only used when nothing is bound, e.g. when playing a
// story in Inky, so stories can still be previewed outside the game.
//
//   stat("perception")             -> number, 0 if never set
//   ~ add_stat("perception", 2)    raises a stat (a negative amount lowers it)
//   flag("knows_timeline")         -> true / false
//   ~ set_flag("knows_timeline", true)
//   name_of(them)                  -> a character's name ("The thief")
//   {them}                         who the story is about ("thief"), set by the game before it plays ("" if nobody)
//   #enter them                    puts them on stage, fading in
//   gold()                         -> the player's gold (in a duel week, the run's)
//   ~ add_gold(8)                  gives gold (a negative amount takes it)
//
// The duel week (docs/features/004-duel-week.md). Outside a week they read as nothing and do nothing:
//   hp()                           -> the run's HP
//   ~ add_hp(-5)                   heals or hurts (never below 1)
//   max_hp()                       -> the run's max HP
//   ~ add_max_hp(5)                raises max HP (and HP with it)
//   ~ add_technique("")            a random technique the player doesn't have; or name one ("sunder")
//   ~ add_relic("")                a random relic; or name one (data/week/content.ts)
//   ~ add_potion("")               a random potion, if there's a free slot; or name one
//   ~ pick_technique()             technique cards to pick one from (or skip); the story waits for the pick
//   potions()                      -> how many potions the run has
//   ~ lose_potion()                a random potion is gone
//   can("upgrade")                 -> whether there's a slot to do that to: "empty", "transform", "upgrade", "burn", "give", "copy", "treat", "place"
//   ~ empty_slot()                 the player picks a slot to empty: its action goes, or the injury over it
//   ~ transform_slot()             the player picks an action; it becomes a random other one
//   ~ upgrade_slot()               the player picks an action to upgrade
//   ~ burn_slot()                  the player picks an action to burn for HP
//   ~ give_slot()                  the player picks an action to give up (never an injury)
//   ~ copy_slot()                  the player picks an action to copy into an empty slot
//   ~ upgrade_random(2)            upgrades that many actions at random
//   ~ injure("")                   a random injury in a random equipped slot; or name one ("rib", data/battle.ts)
//   ~ treat_all()                  every injury is treated
//   ~ start_fight("relic")         once the story ends, a one-bar fight for a relic; "full": a sparring-hard one that pays as sparring does
//   roll(1, 100)                   -> a random number, the same after a reload: ~ temp luck = roll(1, 100)
//
// Every change shows in the game's UI (the HUD, a card, a hurt), so lines say what it felt like, never the numbers.
// A choice's <outcome> says what picking it does, under it: * [Go down<outcome>Lose 12 HP, find a relic</outcome>]

EXTERNAL stat(name)
EXTERNAL add_stat(name, points)
EXTERNAL flag(name)
EXTERNAL set_flag(name, value)
EXTERNAL name_of(someone)
EXTERNAL gold()
EXTERNAL add_gold(amount)
EXTERNAL hp()
EXTERNAL add_hp(amount)
EXTERNAL max_hp()
EXTERNAL add_max_hp(amount)
EXTERNAL add_technique(id)
EXTERNAL add_relic(id)
EXTERNAL add_potion(id)
EXTERNAL pick_technique()
EXTERNAL potions()
EXTERNAL lose_potion()
EXTERNAL can(what)
EXTERNAL empty_slot()
EXTERNAL transform_slot()
EXTERNAL upgrade_slot()
EXTERNAL burn_slot()
EXTERNAL give_slot()
EXTERNAL copy_slot()
EXTERNAL upgrade_random(count)
EXTERNAL injure(id)
EXTERNAL treat_all()
EXTERNAL start_fight(kind)
EXTERNAL roll(low, high)

// Who the story is about (their key, "thief"), set by the game before it plays.
VAR them = ""

=== function stat(name) ===
~ return 0

=== function add_stat(name, points) ===
~ return

=== function flag(name) ===
~ return false

=== function set_flag(name, value) ===
~ return

=== function name_of(someone) ===
~ return someone

=== function gold() ===
~ return 0

=== function add_gold(amount) ===
~ return

=== function hp() ===
~ return 60

=== function add_hp(amount) ===
~ return

=== function max_hp() ===
~ return 60

=== function add_max_hp(amount) ===
~ return

=== function add_technique(id) ===
~ return

=== function add_relic(id) ===
~ return

=== function add_potion(id) ===
~ return

=== function pick_technique() ===
~ return

=== function potions() ===
~ return 1

=== function lose_potion() ===
~ return

=== function can(what) ===
~ return true

=== function empty_slot() ===
~ return

=== function transform_slot() ===
~ return

=== function upgrade_slot() ===
~ return

=== function burn_slot() ===
~ return

=== function give_slot() ===
~ return

=== function copy_slot() ===
~ return

=== function upgrade_random(count) ===
~ return

=== function injure(id) ===
~ return

=== function treat_all() ===
~ return

=== function start_fight(kind) ===
~ return

=== function roll(low, high) ===
~ return RANDOM(low, high)

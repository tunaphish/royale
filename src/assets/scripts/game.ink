
// Shared by every story: add `INCLUDE game.ink` at the top of a story file.
//
// These functions read and change the game's state. The game binds the real
// versions in code (src/scenes/story/inkBindings.ts). The fallback
// versions below are only used when nothing is bound, e.g. when playing a
// story in Inky, so stories can still be previewed outside the game.
//
//   stat("perception")             -> number, 0 if never set
//   ~ add_stat("wit", 2)           raises a stat; social stats (nerve, wit, charm) show it, with the next line
//   ~ add_gold(8)                  gives gold (a negative amount takes it), with the gold pop-up
//   flag("knows_timeline")         -> true / false
//   ~ set_flag("knows_timeline", true)
//   disposition("rena")            -> number from -10 (hostile) to 10 (close), 0 if never set
//   ~ add_disposition("rena", 1)
//   bond("rena")                   -> points toward Rena's next star, 0 if none
//   ~ add_bond("rena", 1)          more bond, shown as a note on Rena: put her reaction on the next line
//   has_star("rena-first-meeting") -> true / false
//   ~ rank_up("rena")              a star with Rena lights: sparkles on her and a banner, with the next line
//   history("rena", "humiliated")  -> true / false
//   ~ add_history("thief", "humiliated")  records something between you and a student, as a royale would
//   band("rena")                   -> "hostile", "cold", "neutral", "warm" or "close"
//   will_hang_out("rena")          -> false if Rena won't hang out right now (she's Cold or Hostile, and no star is ready)
//   ~ learn_intel("match-rules")   learns something about Friday ("deck:knight" for the knight's deck)
//   has_intel("match-rules")       -> true / false
//   intel_known()                  -> everything known about Friday, as words ("" if nothing)
//   ~ lose_days(1)                 the next day is lost (a detention, an injury)
//   gold()                         -> the player's gold
//   ~ add_item("sweet-bun", 1)     gives an item (a negative amount takes it)
//   price("sweet-bun")             -> what an item costs
//
// The royale (docs/living/AUTHORING.md, "Royale storylets"). Outside a royale they do nothing:
//   {them}                         the student in a situation ("thief"), set before it plays ("" if none)
//   name_of(them)                  -> a character's name ("The thief"), in any story
//   thread("thief")                -> "owes-you", "grudge", "ally", "wary", or "" if none
//   ~ set_thread("thief", "owes-you")  opens or replaces a thread for this run ("" closes it)
//   hp()                           -> the player's HP
//   ~ add_hp(-5)                   heals or hurts (never below 1)
//   ~ add_loot("potion")           a potion, a relic or the new reward, by ID
//   knows("drain")                 -> true / false: arena knowledge, kept across weeks
//   ~ learn("drain")               learns something about the Old Campus for good
//   alive("thief")                 -> true / false: still standing in this royale
//   standing()                     -> who's still standing, as words
//   beat()                         -> beats since the royale began
//   here()                         -> the place the player is at ("footbridge")
//   ~ start_fight("thief")         when the story ends, a fight (a student or a creature: "beast")
//   ~ start_ambush("thief")        the same, but the player strikes first
//   fight_result()                 -> in an `after` knot: "won", "lost" or "fled"
//   ~ keep_lit()                   the wing due to go dark next holds on one bell longer
//   in_dark()                      -> whether the player's place is dark
//   off_guard()                    -> in an arrival: "you" if they caught the player off guard, "them" if the player caught them
//   #enter them                    puts the student (`them`) on stage, fading in
// The bell's story (royale-bell) reads the bell being heard:
//   bell_number()                  -> 0 for the opening, then 1, 2...
//   bell_fallen(0)                 -> the first student to fall since the last bell, by name ("" when there are no more)
//   bell_next()                    -> what goes dark at the next bell ("river wing"), "final" for all but one place, "" for nothing
//   final_place()                  -> the last lit place's name, once the last bell has rung
// A place picked on the menu's map (royale-way):
//   way_to()                       -> its name; way_dark() -> whether the way there is dark; way_secret() -> whether it's a secret way
// Once the run is over (royale-results):
//   royale_result("placement")     -> 1 for the winner; also "size" (everyone, you included), "winner" (a name, "" if you),
//                                     "elo" (the change), "gold" (made this run), "injured" (true/false), "loot" (what you found, "" for nothing)
//   result_event(0), result_with(0) -> the first thing that happened with a student ("beaten", "aided"...; "" when there are no more), and who
//   ~ show_gold()                  the gold pop-up for the gold made this run, with its sound (put it right before the line about it)
//
// Two endings are shared, so every school story asks the same way:
//   -> ask_to_hang_out             ends a greeting: "Hang out" / "Not now"
//   -> ask_to_go_here              ends a place's description on the map: "Go here" / "Not now"
//
// relationship() and add_relationship() are the old names for disposition()
// and add_disposition(), kept so older stories still work.

EXTERNAL stat(name)
EXTERNAL add_stat(name, points)
EXTERNAL add_gold(amount)
EXTERNAL flag(name)
EXTERNAL set_flag(name, value)
EXTERNAL disposition(student)
EXTERNAL add_disposition(student, amount)
EXTERNAL relationship(student)
EXTERNAL add_relationship(student, amount)
EXTERNAL bond(student)
EXTERNAL add_bond(student, amount)
EXTERNAL has_star(star)
EXTERNAL rank_up(student)
EXTERNAL history(student, event)
EXTERNAL add_history(student, event)
EXTERNAL band(student)
EXTERNAL will_hang_out(student)
EXTERNAL hang_out()
EXTERNAL go_here()
EXTERNAL learn_intel(intel)
EXTERNAL has_intel(intel)
EXTERNAL intel_known()
EXTERNAL lose_days(count)
EXTERNAL gold()
EXTERNAL add_item(item, amount)
EXTERNAL price(item)
EXTERNAL thread(someone)
EXTERNAL set_thread(someone, kind)
EXTERNAL hp()
EXTERNAL add_hp(amount)
EXTERNAL add_loot(id)
EXTERNAL knows(key)
EXTERNAL learn(key)
EXTERNAL alive(someone)
EXTERNAL standing()
EXTERNAL beat()
EXTERNAL here()
EXTERNAL start_fight(enemy)
EXTERNAL start_ambush(enemy)
EXTERNAL fight_result()
EXTERNAL keep_lit()
EXTERNAL name_of(someone)
EXTERNAL off_guard()
EXTERNAL in_dark()
EXTERNAL bell_number()
EXTERNAL bell_fallen(i)
EXTERNAL bell_next()
EXTERNAL final_place()
EXTERNAL royale_result(key)
EXTERNAL result_event(i)
EXTERNAL result_with(i)
EXTERNAL show_gold()
EXTERNAL way_to()
EXTERNAL way_dark()
EXTERNAL way_secret()
EXTERNAL max_hp()
EXTERNAL add_max_hp(amount)
EXTERNAL add_technique(id)
EXTERNAL add_relic(id)
EXTERNAL add_potion(id)

// The student in a royale situation (their key, "thief"), set by the game before it plays.
VAR them = ""

=== function stat(name) ===
~ return 0

=== function add_stat(name, points) ===
~ return

=== function add_gold(amount) ===
~ return

=== function flag(name) ===
~ return false

=== function set_flag(name, value) ===
~ return

=== function disposition(student) ===
~ return 0

=== function add_disposition(student, amount) ===
~ return

=== function relationship(student) ===
~ return 0

=== function add_relationship(student, amount) ===
~ return

=== function bond(student) ===
~ return 0

=== function add_bond(student, amount) ===
~ return

=== function has_star(star) ===
~ return false

=== function rank_up(student) ===
~ return

=== function history(student, event) ===
~ return false

=== function add_history(student, event) ===
~ return

=== function band(student) ===
~ return "neutral"

=== function will_hang_out(student) ===
~ return true

=== function hang_out() ===
~ return

=== function go_here() ===
~ return

=== function learn_intel(intel) ===
~ return

=== function has_intel(intel) ===
~ return false

=== function intel_known() ===
~ return ""

=== function lose_days(count) ===
~ return

=== function gold() ===
~ return 0

=== function add_item(item, amount) ===
~ return

=== function price(item) ===
~ return 0

=== function thread(someone) ===
~ return ""

=== function set_thread(someone, kind) ===
~ return

=== function hp() ===
~ return 60

=== function add_hp(amount) ===
~ return

=== function add_loot(id) ===
~ return

=== function knows(key) ===
~ return false

=== function learn(key) ===
~ return

=== function alive(someone) ===
~ return true

=== function standing() ===
~ return ""

=== function beat() ===
~ return 0

=== function here() ===
~ return ""

=== function start_fight(enemy) ===
~ return

=== function start_ambush(enemy) ===
~ return

=== function fight_result() ===
~ return "won"

=== function keep_lit() ===
~ return

=== function name_of(someone) ===
~ return someone

=== function in_dark() ===
~ return false

=== function off_guard() ===
~ return "them"

=== function bell_number() ===
~ return 1

=== function bell_fallen(i) ===
{ i == 0:
    ~ return "The thief"
}
~ return ""

=== function bell_next() ===
~ return "river wing"

=== function final_place() ===
~ return ""

=== function royale_result(key) ===
{ key:
- "placement": ~ return 4
- "size": ~ return 6
- "winner": ~ return "The Knight"
- "elo": ~ return -15
- "gold": ~ return 19
- "injured": ~ return true
- "loot": ~ return "Cracked Locket"
}
~ return 0

=== function result_event(i) ===
{ i == 0: 
    ~ return "beaten"
}
~ return ""

=== function result_with(i) ===
{ i == 0:
    ~ return "The Mage"
}
~ return ""

=== function show_gold() ===
~ return

=== function way_to() ===
~ return "the chapel"

=== function way_dark() ===
~ return false

=== function way_secret() ===
~ return false

// Going up to a student: their greeting story ends here, unless they won't hang out.
=== ask_to_hang_out ===
* [Hang out]
    ~ hang_out()
* [Not now]
- -> END

// The campus map: a place's description story ends here.
=== ask_to_go_here ===
* [Go here]
    ~ go_here()
* [Not now]
- -> END

// The duel week (docs/features/004-duel-week.md). In a week, hp(), add_hp(), gold() and add_gold() are the run's.
//   max_hp()                       -> the run's max HP
//   ~ add_max_hp(5)                raises max HP (and HP with it)
//   ~ add_technique("")            a random technique the player doesn't have; or name one ("sunder")
//   ~ add_relic("")                a random relic; or name one (data/week/content.ts)
//   ~ add_potion("")               a random potion, if there's a free slot; or name one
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

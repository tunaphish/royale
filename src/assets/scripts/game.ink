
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

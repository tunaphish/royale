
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
//   mood("rena", "embarrassed")    -> true / false
//   ~ set_mood("rena", "embarrassed", 4)   for 4 slots; 0 removes it
//   bond("rena")                   -> points toward Rena's next star, 0 if none
//   ~ add_bond("rena", 1)          more bond, shown as a note on Rena: put her reaction on the next line
//   has_star("rena-first-meeting") -> true / false
//   history("rena", "humiliated")  -> true / false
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
EXTERNAL mood(student, name)
EXTERNAL set_mood(student, name, slots)
EXTERNAL bond(student)
EXTERNAL add_bond(student, amount)
EXTERNAL has_star(star)
EXTERNAL history(student, event)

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

=== function mood(student, name) ===
~ return false

=== function set_mood(student, name, slots) ===
~ return

=== function bond(student) ===
~ return 0

=== function add_bond(student, amount) ===
~ return

=== function has_star(star) ===
~ return false

=== function history(student, event) ===
~ return false

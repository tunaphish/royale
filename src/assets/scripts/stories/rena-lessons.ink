// Rena teaching Eji to fight, when they were kids: the tutorial, told as a plain visual novel (no lighting, no FX, nothing moving).
// It ends on the day Eji leaves for the academy without her; `rena-alive.ink` is years later.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md
// She has no picture here: her art is of her grown up, and she's a child in these. Pictures of the two of them can come later (#still).

INCLUDE game.ink

-> swing

=== swing ===
#bg forest
#music day-with-coffee
Behind the house, before supper. The stick is taller than you are.
rena: Other end, Eji.
rena: That's the end you hold.
* [It looks the same.]
  you: It looks the same.
  rena: And that's why you keep losing to a tree.
* [I knew that.]
  you: I knew that.
  Your sister nods, very seriously. She is trying so hard not to laugh.
- rena: Lesson one. Everybody's got a ring around them, and a light that goes round it.
rena: Don't chase the light. Let it come to you.
rena: When it crosses a pale mark, that's when you hit me. Right on the gold hurts most.
The light comes round. It's nearly at the mark.
* [Swing now.]
  You swing too soon, through nothing at all, and sit down in the mud.
  rena: That's called a miss. Everybody gets one.
  rena: That was yours.
* [Wait for it.]
  You wait. You wait. The stick smacks her right on the shoulder.
  rena: Ow! Okay. Okay! Who taught you that?
  you: You did.
  rena: I'm amazing.
- rena: Race you in. Loser does the dishes.
You win. You always win. She's already rolling up her sleeves.
-> answer

=== answer ===
#card A few days later
#bg forest
rena: Today I hit you.
you: What?
rena: See the red on the ring? That's where I'm coming from.
rena: Wait till the light's inside it, then evade, and I get nothing.
rena: Or hold your block up. It'll still sting. Just less.
Red, on your left. The light is almost there.
* [Evade.]
  You step out of the way. Her stick whistles past your ear.
  rena: Show-off.
* [Block.]
  It rattles you all the way up to the elbows. You're still standing.
  rena: Still standing counts. Still standing is most of it.
* [Close your eyes.]
  Something taps you on the forehead, very gently.
  rena: You're dead.
  rena: Eyes open next time. I'll go slow.
- you: You always go slow.
rena: For you? Always.
-> breathe

=== breathe ===
#card A week later
#bg indoor-dorm
Rain, so the lesson's in the bedroom. You've already broken a lamp.
rena: You swing until you fall over. That's your whole plan, isn't it?
rena: Everything you do costs you. Spend more than you've got, and you're stuck there panting while I hit you twice as hard.
rena: So you get three stances. When one's worn out, swipe to the next, and let it catch its breath.
* [Three's a lot.]
  you: Three's a lot.
  rena: You have three breakfasts.
* [How do you know all this?]
  you: How do you know all this?
  rena: Library book. I'm two chapters ahead of you.
  rena: Don't read faster.
- She checks your homework while you practise. Hers is under it, not started.
-> spell

=== spell ===
#card A few weeks later
#bg library
rena: Magic. Don't touch anything. You're touching something.
rena: Tap, and it starts to build. Keep me off you while it does. Tap again to let it go.
rena: It breaks whatever I've put up. Break the last of it, and I'm staggered.
you: Then what?
rena: Then you hit me with everything you have.
* [Everything!]
  you: Everything!
  rena: Shh! Library!
* [What if I hurt you?]
  you: What if I hurt you?
  She takes a second with that one.
  rena: Then I taught you right.
- rena: And if you see violet, that's me casting. Hit it before I finish.
There's a letter from the academy marking her page. It has her name on it.
She sees you looking, and turns the page.
-> leaving

=== leaving ===
#card A year later
#bg pikrepo
#music stop
Your uniform is ironed. She was up before you, doing it.
rena: Shoulders back. There. Look at you.
you: You got in too. I saw the letter.
rena: It's one tuition, Eji. I can count.
* [It should be you.]
  you: It should be you.
  rena: Don't.
  rena: Say it again and I'll cry, and then you'll be late.
* [I'll teach you everything they teach me.]
  you: I'll teach you everything they teach me.
  rena: You'd better.
  rena: Every single day. I'll be right here.
- rena: Go on. I'll watch you from the corner.
You look back once, at the end of the street.
She's still waving.
#bg none
#wait 900
-> END

---
date: 2026-01-01
tags:
  - royale
---


- [Slay the Spire 2 Clean Code](https://www.youtube.com/watch?v=ml6T_DP4iSE&t=2477s)
	- Action Commands 
		- run replay
		- auto slayer
		- desynced UI
		- multiplayer (but I wouldn't be doing that)
	- Queued Actions
	- Card Execution

- actions (end turn, use potion, play card)

# implementation 
- [x] execute card effects
- [x] battle needs to keep track of pile selected so i don't play cards from other piles
- [x] sfx
- [x] card cost
- [x] no energy 
- [x] end combat
- [x] end turn
	- [x] put cards in discard
	- [x] restore energy
	- [x] restock cards
- [x] enemy actions (state machine)
- [x] reset block end of turn
- [x] handle dead enemies
- [x] enemy FX
- [ ] shatter technique


- [ ] techniques
	- [ ] gain strength
	- [ ] gain strength every turn
- [ ] reactions
	- [ ] louse gain block on attack

onCombatStart()
onCombatEnd()

onTurnStart()
onTurnEnd()

onCardPlayed()
onCardDrawn()
onCardDiscarded()
onCardExhausted()

onEnergySpent()
onEnergyGained()

onTechniqueApplied()
onTechniqueSacrificed()
onTechniqueRemoved()

onBeforeDeath()


cards 
enemies

- right now I use object literals for everything but it I need to instance them using factories into battle instances. they can go ahead and stay objects tho
- think through keeping behavior assigned to "data" 

# Async UI
- [ ] async execution of effects (for twin strike)
- [ ] allow spamming of skills
- [ ] StS little different has like a play space where cards can go..
- [ ] does disable UI while automatic effects happen


- Ambush
	- free turn on em 
- Vaults on the map where you find a key
- Events that link to other events
- Running Requires a free turn where they gun you down
Light summons sun wolf. 

# class ideation
- Conditions
- Vows
- multi hit monk
- big hit warriors
	- bludgeon
- basics synergy
- exhaust = fire
- self damage - fucking dark knight


# Anime Ideation
# Card Game Anime Ideation
- Time god turns it into an ATB card game. Only appears if you’re speed running. 
- If you get an infinite the character acknowledges it. And wonders how you got an infinite. There’s an enemy boss who unless you defeat them in seven turns. He activates infinite void. And gets to max integer. In another scene if you trigger your infinite on the same turn you go bar for bar and he challenges you to hit a certain number first. Another test of skill. Dive!!!
	- If you hit their max health “oi oi oi”. 
	- You could also hit end turn at any time. “Oh souka. You manipulate time too huh.”  Your character is a mind reader. (Empathy lmao.) knows their intentions. 
- retarded character “Well what happens when even I don’t know what I’m gunna do!! 
	- ??? Is his intention “
- Bullet time. 
- Hell raiser ult.
- conditions

- You get challenged by the shadow elite. After becoming buddies with the rest of the student body. He mocks you for this. You have no drive.”  He challenges you to a fight. He has insane. Front load. A bunch of health scales fast. 
	- If you manage an infinite. He turns on a spike shield. “Ah infinite. We all prepare against those”. And he fucking mollywhops you. Giving you the motivation to reach even higher heights. Getting high level magics in their four require forgoing previous archetypes. You climb. You fuck.  They fucking love your cock. They can’t get enough of it. The way it stretches them out. They get wet in anticipation for it. She gets wet. She can’t wait. Or hips are gyrating. She’s cooing. Trying to inch another bit of cock inside herself. Her need to get filled. Pounded. To reach places nobody’s been before. To literally know her deeper than anyone else. No matter how hard you try. How much you thrust. And grind your hips into her hips. You will never reach those parts of her. They’re only for him. And his big cock. I’m horny. I want to touch myself
- Clan leader who lost their top position. Valiant knight.  We’re here to help

- An archetype specifically around conditions. Day 22. He’s colorless?  He doesn’t have a class. He can curse your cards. And add random conditions to them. You should be able to micro out of it somehow. You see the upcoming global conditions he place a must be at full health. You can attack yourself. Must be a multiple of five. “Oh. You can see the condition I set for myself. That’s how you keep circumventing it. That’s it. Oh well. The narrower the condition I set for myself. The more damage I can inflict. Health must be even. Or something. Or something that the older normally wouldn’t do. “Target must have no potions”. Target must not have any block. Target must play a card. Something like that. If target draws. 
	- Glitch condition target must be a little bitch. 
- I’ve seen every possible future. I win. There’s no combination of cards you can play that can kill me. 


- Dumb logo at the end. Stares at you one chapter. 

- Not time travel. Dimensional travel. Adjacent. Slightly different. Wildly different the further you travel. 
- time travel is again outside the framework
	- usage of time travel exist outside the traditional paneling and causing panel breaks and blurring


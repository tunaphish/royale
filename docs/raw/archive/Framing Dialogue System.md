---
date: 2026-11-28
tags:
  - royale
---



# Problem Statement
- I'm currently developing the dialogue system for my game. 
	- It is displayed vertically on phones with a "stage" on the top half of the screen.
	- It will typically be presented visual novel style with a character on screen talking to you. 
	- When a different character speaks they will simply be swapped out.
	- The artstyle will be a pixel aesthetic, anime style.
- CGs or Stills that could be Animated
	- Right now to keep the visual style consistent I was just having POV posing and relationships between the character and the subject
- However  for some scenes, I was thinking if I wanted occasional angles changes and even animation to relax that rule and swap out the layers for 
- The issue here is I do not like the ==massive jump in presentation between normal dialogue and these (I'll call them this from now on) frames==
	
# Option 1 (Abandoned) - Frames	

- However I potentially lose out on foreground elements. 
- nah it could still work but it just definitely becomes a square..
- OKAY SOLVED. 
- Nah Fuck this
![[abandoned-frames-mockup.jpg]]

- frames ended up being too complex to author

# Option 2 - Full Screen Presentation
![[full-screen-presentation.png]]
- Stay with POV style shots...
- Too Incongruent 

# Option 3 (Selected) - Framed Portraits
![[framed-portraits.jpg]]

- by framing them there's some visual consistency with the other types of frames (stills, animations which are also going to be framed to some degree)
- although I do really like the visual appeal of just doing full screen

# Personal Abstracts
- Stage 
	- Container for arbitrary amount of Frames
	- Takes up full top half of the screen (potentially 2/3ds)
	- Ways to clear individual frames or whole stage
	- Can be recipient for effects
		- Transitions
		- Shaking
- Layers
	- Can be different Types
		- Character Rig Portraits
		- Stills
		- Animations
			- Loops
			- One Time
	- Can be Parallax
	- Can be recipient for effects
		- Transitions
		- Shaking
		- Emojis


# Issues
- [x] CRT
- [x] Main Menu
- [x] some kind of default place for your character to be... your dorm room
- [x] Characters
- [x] Blips sound like shit still
- [x] Tech Debt
- [x] Handling hang outs 
# Research
- [Persona 5 Social Sim Gameplay](https://www.youtube.com/watch?v=Rqma3RaQt-w&list=PLVgaP5G4cWsKojPDbe5lumoqlaTR-s-9o&index=30)
	- Akechi Talks to you
	- Transition
	- Bus Ride - See News
	- Transition
	- Classes
	- Transition 
	- More Classes
	- He studies with whatserface
	- He goes home and is greeted by sojiro
- Royale Board
	- https://www.pinterest.com/tuanpham37/royale/

# Worklog
# Prompt
- create a wide pixel art background in the style of this character 
	- The setting is a modern, dark academia, cafeteria
	- this is for a visual novel so a character portrait standing it in should look natural
	- ALSO I will be having foreground elements on a different layer.

## Foreground Prompt
- Creating a Visual Novel dialogue system.
- It uses parallaxed layers
	- a background
	- the character portrait
	- and a foreground element that partially obscures the character by framing them
- generate a foreground element for this background by itself on a transparent layer in 1000 × 930 px

# Blips Sound Like Shit
- Went with Undertale style of blips rather then looping through different manual blips


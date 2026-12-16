---
date: 2026-12-03
tags:
  - royale
---


- [x] Made index background and rest of game warm black and warm ink
# Light Novel Presentation
- what is the world. What is the abstraction? Is it the text. Or is it the photo. The way you interact with the game mainly being text. So I guess it truly is the photos still being an abstraction given you don’t really interact with that. Unless it’s inverted?  Ehh probably not. Let’s just give it a shot.  Light novel style presentation. 


- [x] Display text vs message box only text
	- Easier Code, Consistent Reading and Tech
	- Decided to give message box only a shot

- present things
	- options
	- outcome
		- rewards
		- penalties
		- potentially more situations

- narration
- Dialogue 
- Decisions
# Handling Stills
- Okay so throughout dialogue I want to add stills and eventually animations for peak moments. 
	- However, I'm not sure how to handle this with the dynamic lighting. 
	- I want to minimize the work in generating assets
- I added a secondary image for Witch along with a normal map. 
	- But If I add animations normal maps for everything would be arduous. 
- Need help defining the features for authoring flow for stills/animations that minimizes work on artist (me) and keeps artstyle consistent between lit portraits and the stills/animations (will be referred to as frames from now on)
	- Think through any solution including removing features
- decided to have lit stills (probably minor animations later... I'll figure it out)
# Handling Hangouts (fail)
- Hangouts with other students should work differently then they currently do
- Removals
	- Remove the concept of knowing where other students are
	- Remove the concept of specifically selecting to do a star scene
- New Flow 
	- At the beginning of the day it's randomly decided where students will be spending their time. 
		- if they like you they'll text you to hang with them at a location
		- maybe texts are another tab on your menu and it can have a notification for you to check it on the hamburger icon or something. 
		- any texts that you didn't read and aren't relevant anymore just get removed or made clear it's not relevant. 
	- Go to a location
	- Decide to spend time there doing an activity
	- Find out other students are there (where they were randomly allocated from earlier)
	- DECISION 
	- Results
		- Stat up
		- Student reaction - they can hang with you or rebuff you 
		- If conditions are fulfilled for a star scene it will automatically play that scene after results
			- Star scenes play out with it's own options and potential for stat up/down, mood up/down etc
- hmm I still don't love it... you should still be able to hang out with someone...
	- should work like persona
	- the issue is you can always hang out and progress a relationship in persona whereas my game is different

# handling progression
- I want hanging out with Students to be more Persona like
- Let's remove schedules having them move around the school
	- and remove the activities where you do a Stat Up activity and hang with a student.
- After this is done, players will typically choose between progressing relationships, moving stats up, or working jobs or some other misc activities.

- Characters have a schedule, they'll show up at the same location, typically a location that they steward. For example, the knight is always at the Training Grounds because she's a trainer or something. 
- Each Star Scene requires progression points in relationship 
	- If you don't have enough progression points it can draw from a pool of random hangouts you've not seen before, 
		- or it'll just be a generic (you had a fun time fishing with them or something)
		- During these scenes you can pick from different choices that can change their mood or maybe some other benefit
	- Otherwise if you do have enough progression points for a Star Scene, it'll be like Persona where you're informed that something is going to happen

- ==You should click on her==
	- let's do persona presentation next
	- Then it's like "rena seems like she wants to hang"
	- hang with rena?
		- yes 
		- no
- she should reveal to you conditions for next bond up upon hang out


# Persona Presentation
- Boo Boo Boop when you get a stat up and like an animation or something
- Main menu music

- https://www.youtube.com/watch?v=VJWxs72II8A&t=43162s

- thief won't forget
	- gold +10
	- thief -2 
	- nerve +2
- thief is furious
# Persona like Transitions
- transition screens when the day changes..
- For school activities, dialogue, events I want to order the presentation elements to maximize tension. I listed all the things that generally make up a scene and I want a general order for these things. I'm almost certain I want character last as that's typically what player's will be anticipating.
- Elements (potentially more if you think of any?)
	- Music
	- Text
	- Background
	- Lighting
	- Audio cues
	- Character

# Additional Updates
- For  School Scene
- [x] Make it one action per day instead of two (we may revisit this but for demo I want to shorten everything)
- [x] From the Status Menu in Settings Remove the Week View. 
	- [x] Instead in between days we should have some sort of transition screen that says something to the effect of "Six days until the royale"
- [x] Move Bag into it's own tab
- [x] Move Intel into it's own tab
- [x] Move gold into the same UI that we use as a pop up for when we get gold

- [x] Remove lines entirely from Event Effects, these should be written into the ink scene themselves
- [x] Remove the name plate from dialogue
- [x] After Grudge event it appears to show a Star and the title Grudge for some reason. Remove that
- [x] During Activities and Jobs, we appear to do some kind of stock thing. It should follow the same format as Hang Outs and literally everything for that matter.
	- [x] We make some kind of decision (in this case to do an activity)
	- [x] We transition over to that Decision. 
	- [x] There's some narration + ambience setting. For lectures it's something to the effect of. The lesson seems to go on forever. You feel yourself getting smarter. 
	- [x] (Potential for decision points, games, etc here)
	- [x] Rewards stuff
- - -
- [x] After initial event on new game. there's a weird transition where it seems to go to room and then back to black again
- [x] In authoring we have fade. I'm wondering if we should have other transition types and fade be one of them
- [x] Similar to the day to day transitions I want transitions between the things that happen each day. So if an event happens in the morning after the morning event happens I want a transition screen that says like afternoon or something better and then return control to the player
	- [x] Also during the transition screen there should be no user input to move on. 
	- [x] it simply fades in, pauses for a moment to give player time to read and fades out before moving on. 
	- [x] Also music should not be playing at this part. It should start playing when user control takes back over.
	- [x] Instead it should play a sfx. I added a new one called SFX.
- [x] When you pick a location let's remove the students from the list. 
- [x] Instead of showing the indoor dorm on stage, It will now show some kind of map with character icons on that map next to the location. 
	- [x] When players click on the location the stage will move over to the location and highlight it. At the same time a text descriptor will shop on msg box like "A place to study" or something and. "Go here"
	  - [x] With "Yes" "No" as options
	- [x] then when you click yes it actually loads the Location onto stage with available actions
- [x] During hang outs it should be sequential clicks instead of all show on one screen. 
	- [x] 1. "Oh hi, Did you want to hang out"
	- [x] 2. You feel like your bond is going to deepen (or not if it's not)
	- [x] Hang out?
	  - [x] yes > no
- [x] Move the settings button to the bottom right
- [x] Remove back choice from menu. Players will select on menu again to close it. 
- [x] In Persona, there's typically some kind of VFX and banner whenever you rank up in a social bond. For now do a simple VFX to indicate the same thing
- [x] Similar to transitions between days I want a transition between occurences during school day. So if an event happens I want a transition screen.. like Afternoon (as a placeholder) and then go back to player selecting an event or something. 
- [x] added crickets and crowd ambience sfx. add them where you see fit


- I want to have as much authoring, presentation and model consistency as possible. We have already done this by making Working, Activities and Hang outs all similar, basically presented by Ink. 
- Are there other opportunities for consolidation in Presentation and therefore authoring, and modeling in the School Scene?

# Conclusion
- Made school days a lot more Persona like
- Overall commited the changes
- Don't think technical complexity increased too much...
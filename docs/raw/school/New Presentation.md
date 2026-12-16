# animated background and foreground
- [ ] dynamic movement and scene construction using tags?
	- [ ] animated backgrounds


# Character Rigging

# Inspiration
- VA-11 Hall-A  // Persona 5
	- Pixel Art
	- Blinking
	- Mouth Movement

# Problem Statement
- I want to incorporate visual interest via movement and potentially dynamic lighting
	- Right now I'm thinking this for movement
	- I was going to have an arbitrary amount of background and foreground layers  behind and in front the character portrait. They could feature some subtle animation like swaying plants, or a moving fan, etc
- I also want to animate my characters but with budget in mind so I was thinking big ticket items like
	- Mouth moving during dialogue
	- Blinking
	- Maybe breathing
	- Expression Changes 
	- Emoji's (think like angry anime veins)


# Claude Feature Set
A character is built from separate parts, so poses and expressions combine instead of each needing a full drawing.

- **Parts:** a body per pose, plus brows, eyes and mouth placed on the body at a head anchor point. Face parts are reused across poses that share a head angle.
- **Hero poses:** poses with a different head angle get their own small face set (2–3 expressions).
- **Expressions:** a combination of brows, eyes and mouth, so parts can be mixed (smug = neutral brows, half-closed eyes, smile).
- **Mouth:** moves while that character's bubble types out, in time with the voice blips, and closes when the line finishes. Other characters on stage stay still.
- **Blinking:** every 2–6 seconds at random, sometimes a double blink.
- **Breathing:** body and face move down 1 pixel and back about once a second.
- **Pose changes:** an instant swap with a small hop.
- **Emotes:** shared sprites (anger vein, sweat drop, "!") attached at the head anchor point. Every character uses the same set.
- **Several characters on stage:** each in its own Layer, so commands name the character they change.
- **Normal-map lighting:**


# Dynamic Posing
- Pokemon Black and White 2 
	- Trainer Intro Poses

- [ ] How to Reconcile Poses with Expensive Budget
	- [ ] Similarly animating the poses


- I chose mouth moving, blinking on the normal portrait as budget ways of incorporating character movement. 
	- However, I also really like pose changes, and even animated pose changes.
	- The issue with this is budget scope. With just the subtle animations I mentioned previously this could be achieved with some layers and I could incorporate blinking, mouth movement and expression changes all together
	- With changing poses this could multiply the budget to maintain those other animation features

# Perhaps drop animations


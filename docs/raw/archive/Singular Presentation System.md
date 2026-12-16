---
date: 2026-11-27
tags:
  - royale
---


# Research
- [Reddit Example Script](https://www.reddit.com/r/gamedev/comments/1dv7yiv/im_publicly_releasing_the_90kword_branching/)
- [Review Ink Documentation](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md)
# Ideate Features
- Rethinking the implementation of our Cutscene system architecture entirely. 
	- Rethinking my usage of YAML as the script system and the general architecture surrounding it. 
	- Originally inspired by Renpy but as I ideate more features I think the YAML script structure might be limiting. 
- Additional features I want to add 
	- Animated Image Layers 
		- Loops
		- Triggering Animations
	- Transitions
		- On enter 
		- Triggered
	- Pop in images
	- Probably bringing Back Typewriter Text
	- Text effects
		- Colored
		- Shaky
		- Etc, reference other games that have cool text effects
	- Choices
		- Being able to choose multiple choices. Think like other games where you investigate a few dialogue trees. Not mutually exclusive choices.
	- Social Stats are Competing Ideologies and Thoughts inspired by Disco Elysium
		- As Dialogue Happens Different thoughts can appear in the message box that represent your internal thoughts. As you increase your social stats these thoughts will trigger more often. Not final version but let's say you have like an Intellect Stat leveled up
		- "What she's saying doesn't line up with the timeline"
		- "Or some kind of Perception stat "she's fidgeting.. she's lying"
		- Perhaps you can even indulge these thoughts by clicking on them and then you continue an inner monologue.
		- Either by indulging these thoughts or even just passively this can introduce different Dialogue Options. 
# Define Architecture
```mermaid

flowchart TD

subgraph Content["📜 Content"]

INK[".ink files<br/>script, branches, conditions,<br/>story variables, tags"]

end

subgraph Runtime["⚙️ ink runtime — inkjs"]

STORY["Story<br/>Continue · currentTags<br/>currentChoices · ChooseChoiceIndex<br/>story state: visits, used choices, position"]

end

subgraph Scene["🎬 Dialogue Scene — Director"]

LOOP["Story loop<br/>pull line → run commands → wait"]

REGISTRY["Command registry<br/>typed tag parsing + validation<br/>blocking / non-blocking"]

THOUGHTS["Thought checks<br/>stat vs threshold / roll"]

end

subgraph Presentation["🖼️ Presentation"]

STORE["Dialogue Store<br/>layers · portrait · foreground<br/>current line · choices · active thoughts"]

VIEW["Dialogue View<br/>StageView + ParallaxLayers<br/>TypewriterText + text effects<br/>choices · thoughts · transitions"]

end

subgraph Game["🎮 Game State — shared with Battle"]

GS["Game State Store<br/>stats · relationships · global flags"]

end

INK -->|compile| STORY

STORY -->|text, tags, choices| LOOP

LOOP -->|tags| REGISTRY

REGISTRY -->|thought tags| THOUGHTS

THOUGHTS -->|read stats| GS

REGISTRY -->|update stage| STORE

LOOP -->|line + choices| STORE

STORE -->|observed by| VIEW

VIEW -->|click / choice / thought| LOOP

LOOP -->|ChooseChoiceIndex<br/>ChoosePathString| STORY

STORY -->|external functions| GS

STORY -.->|ObserveVariable| GS

```


# Conclusion
- I ended up liking this presentation system a lot more... Although I can't exactly do cutscenes yet, but oh well. 
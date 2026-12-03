// Going up to the thief at their place, before anything plays: what they say,
// then "Hang out?" (ask_to_hang_out), or why they won't. Nothing here says
// whether a star is ready: the star's own scene does.
INCLUDE game.ink

{ will_hang_out("thief"):
    thief: You buying something, or just loitering?
    -> ask_to_hang_out
}
{ band("thief") == "hostile":
    The thief turns away from you.
- else:
    The thief doesn't seem to want company right now.
}
-> END

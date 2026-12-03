// Going up to the witch at their place, before anything plays: what they say,
// then "Hang out?" (ask_to_hang_out), or why they won't. Nothing here says
// whether a star is ready: the star's own scene does.
INCLUDE game.ink

{ will_hang_out("witch"):
    witch: You again. Sit, if you must.
    -> ask_to_hang_out
}
{ band("witch") == "hostile":
    The witch turns away from you.
- else:
    The witch doesn't seem to want company right now.
}
-> END

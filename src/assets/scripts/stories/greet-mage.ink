// Going up to the mage at their place, before anything plays: what they say,
// then "Hang out?" (ask_to_hang_out), or why they won't. Nothing here says
// whether a star is ready: the star's own scene does.
INCLUDE game.ink

{ will_hang_out("mage"):
    mage: Oh! Hi. Did you want to hang out? I'm almost done here.
    -> ask_to_hang_out
}
{ band("mage") == "hostile":
    The mage turns away from you.
- else:
    The mage doesn't seem to want company right now.
}
-> END

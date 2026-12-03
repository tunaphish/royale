// Going up to Rena at their place, before anything plays: what they say,
// then "Hang out?" (ask_to_hang_out), or why they won't. Nothing here says
// whether a star is ready: the star's own scene does.
INCLUDE game.ink

{ will_hang_out("rena"):
    rena: Oh, hey. The rush is over, if you want to keep me company.
    -> ask_to_hang_out
}
{ band("rena") == "hostile":
    Rena turns away from you.
- else:
    Rena doesn't seem to want company right now.
}
-> END

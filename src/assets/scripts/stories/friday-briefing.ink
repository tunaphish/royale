// Thursday night: what the player knows about Friday's match, then off to the royale.
INCLUDE game.ink

{ intel_known() == "":
    The night before the royale. You know nothing about Friday. You go in blind.
- else:
    The night before the royale. What you know about Friday: {intel_known()}.
}
* [To the royale]
- -> END

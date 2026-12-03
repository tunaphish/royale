// The town shop: buying gifts. Free: it doesn't use the day. Paused with gifts
// (not in ACTIVITIES); kept so it's ready when gifts come back.
INCLUDE game.ink

// opening: the place and its ambience
#place town
#fade in
Stalls of odds and ends. Most of it would make a decent gift.
- (browse)
+ {gold() >= price("sweet-bun")} [Buy a sweet bun]
    ~ add_gold(-price("sweet-bun"))
    ~ add_item("sweet-bun", 1)
    You tuck a sweet bun into your bag.
    -> browse
+ {gold() >= price("whetstone")} [Buy a whetstone]
    ~ add_gold(-price("whetstone"))
    ~ add_item("whetstone", 1)
    You tuck a whetstone into your bag.
    -> browse
+ {gold() >= price("pressed-flower")} [Buy a pressed flower]
    ~ add_gold(-price("pressed-flower"))
    ~ add_item("pressed-flower", 1)
    You tuck a pressed flower into your bag.
    -> browse
+ {gold() >= price("old-grimoire")} [Buy an old grimoire]
    ~ add_gold(-price("old-grimoire"))
    ~ add_item("old-grimoire", 1)
    You tuck an old grimoire into your bag.
    -> browse
+ {gold() >= price("cheap-cologne")} [Buy some cheap cologne]
    ~ add_gold(-price("cheap-cologne"))
    ~ add_item("cheap-cologne", 1)
    You tuck some cheap cologne into your bag.
    -> browse
+ [Leave]
    #fade out
    -> END

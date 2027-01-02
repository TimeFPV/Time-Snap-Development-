# Where Time Snap stands

Handed over 31 December 2026 from a Claude chat. The code in site/ is the same as the live version he plays:
https://claude.ai/artifact/3AM16htzSVS6WKcyri92AJ (private, titled "Time Snap prototype").

## How it got here
1. **The idea.** An extraction shooter or battle royale unlike anything done before. The reaction he wants: people ask "why?", then play it and love it. It began as "bullets never leave" plus body swapping. He dropped body swapping and hanging bullets and kept one thing: bullets go back to where they were shot and redo their path while play continues.
2. **Version 1.** One small map, just to test the snap. He found it fun, and asked for a design brief to take to ChatGPT (design/Time-Snap-Game-Brief.md).
3. **Version 2.** Built from the art ChatGPT made: the robot, the 16 expressions and the five districts.
4. **Version 3.** Five separate zones, crouch and slide, five weapons, six time gadgets, extraction, last robot running and team battle, City Run.
5. **Version 4.** Demolition, debris physics, 14 weapons, clip reloads and shell ejection, armor, five power-ups, ladders, the title screen with a live fight, loadouts, robot customizing, team colors, deathmatch and Last Stand.

6. **Version 4.1.** His first feedback on version 4: he sank into a peaked roof, movement felt a little slidey, bullets didn't leave the barrel tip, and old bullets left the snap grenade's dome. All four fixed. He is gathering references for more characters; don't start those before they arrive.
7. **Version 4.2.** His second round: ceilings and walls flickered, everything looked too pink, and enemies were hard to hit because bullets seemed to lag. Now settle() in art.js lifts surfaces that share a plane apart, the ink line is averaged over each pixel and wall stains fade with distance. The palette is a calmer late afternoon with a hazy blue-gray sky, kept dull enough that bright blue still means old bullets. Player bullets fly about three times faster (`speed` in GUNS, and `bots` is the slower speed for bots), robots are 13 cm wider for a player's new bullets (`kindness`), bots sidestep slower (`botStrafe`), and movement is smoothed between rule ticks on fast screens.
8. **Version 4.3, graphics test build.** Seven upgrades picked from a numbered list of 24: explosion colors fixed (they came out white), robots drawn in merged batches with simpler ones far away, Low/Medium/High quality, contact shadows, cartoon highlights with a rim light, lamp glow, and brick, concrete, wood and steel patterns. Settings, Graphics switches each look off. Version 4.2 stays as it was until this one is approved. Real frame rates on a graphics card are not measured yet: Settings, Graphics, Frame rate shows them.
9. **Version 4.4, robot parts, first test build.** From his modular cosmetics handoff (drawings, no 3D parts). He chose all the antennas. In: four antenna layouts, eight new tips (fourteen in all), and a tip for each antenna on a pair. The gray armor plates are gone from every robot, because he didn't know what they were and didn't want them; armor itself works as before. He liked both. Next, **version 4.5**: three new heads (Scout, Brawler, Courier), the same size as the first one or smaller. All 16 faces fit them. Still to come, each after his okay: chests, arms and legs, then random and reset buttons, bots in mixed parts and matching wreckage.
10. **Version 4.6.** The match behind the menu no longer touches the menu robot: he is drawn once more on top in full color (alone() in page() in art.js), so a snap, a blast or a passing robot can't hide his colors. The same goes for your own robot on the My robot tab of the pause menu.
11. **Version 4.7, loose faces on a glass screen.** The faces used to be rectangles cut from the drawings, and the edges showed. Now only the yellow shapes are used (tools/faces.py cuts them out of faces.png into faceparts.png). Each eye, eyebrow and mouth moves by itself and melts into the next expression in a fifth of a second; question marks, stress lines and the power symbol fade. Time asked for a screen that looks like a CCTV monitor: scan lines, a slow rolling bar, a shine that slides as the head turns, a sun glint, and explosions that reflect in the glass (GLASS in art.js). **Time also set a rule: share the plan and get an okay before building anything, every time.**
12. **Version 4.8, three new chests.** Rivet, Streamline and Workshop beside Classic, picked in the Chest row under My robot. Same size, clock, neck, shoulders and hips as the first one, so they are for looks only. A wreck throws off the chest the robot was wearing.
13. **Version 4.9, robot viewer and three new arms.** On the My robot tab, also while paused, the robot has no gun and its arms hang down. Drag turns it and tilts the view, the wheel or a pinch zooms, and Reset view goes back. The gun stays on the Loadout tab. Arms: Piston, Guard and Aero beside Classic, matching or a different left and right, for looks only, also in first person. Time wants the bots to wear mixed parts once all the body parts are in.
14. **Version 5.0, three new legs.** Tread, Speed and Forge beside Classic, matching or a different left and right, for looks only. That was the last body part.
15. **Version 5.1, bots in mixed parts.** Every match deals the bots new parts, no two with the same set, and their paint shifts too. In team battle only the parts differ. My robot has Random, Undo and Reset; the expression stays as it is for Random and Reset. That finishes the robot parts plan. With 11 robots in view the game makes about 200 draw calls instead of 113; not measured on a real graphics card.
16. **Version 5.2, ghost names.** Nearby ghosts in plain sight carry the name of whoever fired (ghostTags() in game.js), white for your own. Death messages and the kill list say whose ghost it was, how long ago, and who brought it back with time gear. No rules changed.
17. **Version 6.0, playing with friends.** A Friends tab: one player hosts, the others type a five-letter code. 2 to 8 players, bots up to 12, team battle and deathmatch. It all lives in net.js. The match runs on the host's computer; each friend's computer moves its own robot and says what its new bullets hit, and the host decides the rest. A bot takes over when a friend leaves; when the host leaves the match ends. Joining halfway through a match isn't possible, you wait in the room. PeerJS 1.5.5 comes along as site/peerjs.min.js and loads only when a room is opened. **Not tested yet over the real internet**: here it ran in several browsers on one computer with added delay, against a local matchmaking server. It can't work on claude.ai test links, which block direct connections, so it goes out as the itch.io zip.
18. **Version 6.1, the whole city.** All five zones on one map, joined by streets around the clock, as a seventh choice under Pick a place. New between them: a main street with gates, a raised walkway from Neon Row's roofs past the plaza to the Garage's second deck, an arcade hall, grand steps, a covered market, a car park and a walk along the sea. Solo with bots in every mode except City Run. 24 robots or 12, picked on the loadout step (Last Stand always uses 12). The five old zones and online play are unchanged. Measured in a cloud browser without a graphics card: the city draws about twice as much as Neon Row, and 24 robots add about a tenth on top of 12. Real frame rate on a PC is still to be seen.
19. **Version 6.2, battle royale with bots.** A new mode on the whole city: 24 robots or 12, as solos, duos, trios or squads, one life each. There is no circle. Time's idea is a storm that swells at the clock, then fills one area at a time in a new order every match and keeps what it took, so it has the whole city after about five and a half minutes. The giant clock hand, a small map and the screen name the next area 14 seconds ahead. Inside, the world is black and white and ghosts of this match and of your last four fire again; only their bullets hurt, and if you linger a ghost comes looking for you. Teammates' ghosts hurt you here. Bots run from the storm and stay with their team. Earlier matches are saved in the player's own browser. The other modes, the five old zones and online play are unchanged. The storm's look on a real graphics card is still to be seen.
20. **Version 6.3, battle royale with friends.** Battle royale is a third mode in the Friends room: 2 to 8 players, bots up to 24, as solos, duos, trios or squads, and friends pick who they team up with. Everybody has the same storm and the same ghosts, those of the host's last four matches included. Once you're out you look over the shoulder of a teammate, or of anybody when your whole team is out, and switch with the arrows or a click. When only bots are left the host can end the match. Tested in up to eight browsers on one computer with added delay, and in Node with lost packets; **not yet between real homes**. A friend hears about 17 KB a second, so a host with seven friends sends about 1 megabit a second. Two versions can't play together, so everybody has to reload after an update.
21. **Version 7.0, crates, inventory and unlocks.** Time approved the plan on 1 January 2027. In battle royale everybody starts with a pistol and a laser knife, no armor and no time gear. 70 crates (40 with 12 robots) in new places every match hold one to three random things: guns, time gear, armor, health kits, power-ups. They replace the loose pickups there. The inventory holds two main weapons, a sidearm, the knife, one time gear, three health kits (H) and armor, and a robot that goes down drops all of it. Bots look for crates and trade up to better guns. Battle royale is the only way to unlock things: the whole winning team keeps the weapons and time gear they carried, second and third place keep one thing each, and last place never counts (that matters with three teams of four). Everybody starts at zero with the pistol, knife and snap grenade; 17 things to unlock. The other modes play as before, but the loadout only offers what you unlocked, and bots there start with a pistol or a gun you have. In a room the host can switch on Everything unlocked for team battle and deathmatch. Unlocks are kept in the browser, so clearing its data starts over, and anybody who knows browsers could change them: fix that before selling the game.
22. **Calmer bots at crates.** Time kept finding crates that were already empty. Nothing despawned: bots opened about 47 of the 70 crates in the first minute and emptied 37. Time approved on 2 January 2027 that bots, alone and online, open crates only until they have a gun, plus one more at most when they have no health kit, and take only a first gun and a first kit from them. The rest stays all match; check.js watches that. Bots can still loot wrecked robots, and who keeps loot is unchanged.

## Agreed for later, not built yet (1 January 2027)
Time wants this. Each step still needs its own plan and okay:
1. The other modes online, once the connection feels good.

## What he likes
The maps, the sliding, and the extraction, last robot running and team battle modes.

## What he said still needed work before version 4
Movement ("still needs a little work"), the gap between wrist and hand (rebuilt since), weak team colors (fixed since), Era Shift feeling pointless because walls never broke (they do now). He also asked for "extremely good" physics.

## What's in the game now
- **Modes:** extraction, last robot running, team battle, deathmatch, Last Stand (waves), battle royale (whole city, alone with bots or with friends). City Run chains two districts and then Clock Plaza.
- **Zones:** Neon Row, The Garage, Sunset Mall, Rust Yard, Clock Plaza, and The Whole City, which joins them (online only for battle royale).
- **Weapons:** machine gun, SMG, burst rifle, shotgun, minigun, sniper, crossbow, bouncer, delay rifle, rocket launcher, grenade launcher, pistol, revolver, laser knife.
- **Time gear:** snap grenade, slow bubble, recall, echo, snap trigger, era shift.
- **Power-ups:** jetpack, X-ray eyes, jump boots, ace aim, iron shell.

## Known gaps
- Never tested by Claude on a real graphics card or a real phone, so frame rate is unknown. About 500 to 600 draw calls a frame in busy scenes. If it stutters, start with the robots, which are around 35 separate meshes each.
- Online play covers team battle, deathmatch and battle royale, and trusts each player's computer about its own aim and movement, so it suits friends, not strangers.
- Weapon models were built in code. design/Time-Snap-Weapon-Art-Request.docx asks ChatGPT for weapon art; no weapon art has come back yet.
- Sound is all synthesized. No music.
- Bots don't pick up the jetpack or X-ray eyes.
- Broken walls don't reopen new routes for bots, because their path map is made once per zone.

## Where he wants to go
He has said the game is already on itch.io as an HTML game, and that he wants to rebuild it as an installable multiplayer PC game (.exe) he can sell, possibly in Godot. **Godot isn't final.** Before starting, settle these with him:
1. Rebuild in Godot, or wrap this web version as a desktop app first.
2. How multiplayer runs: a player hosts, or dedicated servers (which cost money every month).
3. Which mode ships first online. Two to eight players in one zone is a much smaller first step than twelve in all five.

Things to know for that work:
- sim.js is the design in code form. Port its numbers and behavior first, then the looks.
- Online, the server has to own the list of fired shots and the moment of each snap, or players will see different old bullets.
- Wall damage has to be shared too, because old bullets fly through holes that weren't there before.

## Files
- design/: the brief, the weapon art request, and ChatGPT's handoff notes. Where they disagree with CLAUDE.md, CLAUDE.md is newer.
- art/robot: the two six-view sheets and the expression sheet. The tall model is the approved one.
- art/districts: the city overview and concept art for four districts.
- art/screenshots: how version 4 looks.

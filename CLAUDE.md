# Time Snap

A time-travel robot shooter. Old bullets fly back to the guns that fired them and fire again while the match keeps going.
This folder continues a project that started in a Claude chat. **Read HANDOFF.md before your first change**: it has the history, the current state and what comes next.

## Working with the owner
- Solo creator with very little coding background. Use plain language, no jargon, short replies with bold leads.
- Give finished work, not fragments. Say honestly what was and wasn't tested.
- Before saying something can't be done, test it or look for an existing solution. A failed command is a mistake to fix, not a limit.
- When he asks a question, answer it before starting more work.
- Say what you plan to build and wait for an okay before building it, every time.

## Rules that are locked. Don't change them without asking
- Only the bullets time travel. No body swapping, no rewinding players, no round restarts.
- Nothing freezes during a snap. Hanging bullets are allowed only inside a specific gadget.
- Every robot uses the same tall base body (art/robot): cream armor, black screen face, amber eyes, clock on the chest, five-digit hands. Color, pattern, eyes, expression, antennas (single left is the default, or center, twin, offset twin) and antenna tips can be customized.
- Head, chest, arm and leg shells may be swapped for looks only. Height, joints, hit size, chest clock, screen face and hands stay the same, and no looks-only part changes how a robot plays.
- Body attachments (Ghost sight, Grapple arm, Dash, Pop-up cover, Repair beam, Ground slam, Magnet hand, Camouflage) are the one thing worn on the body that may change how a robot plays. One at a time, each with its own clear shape, used with X, and it recharges. They are found in crates and kept by the same rule as weapons.
- Gun attachments may change how a gun works. A gun carries two at most, one on the barrel and one on the body, each with its own clear shape. They are found in crates, stay with the gun, and are kept by the same rule as weapons.
- Armor is never drawn on the robot. Your own shows as the gray bar above your health.
- Expressions are animated.
- In team battle the whole robot is the team color. Any color, picked by each team's host, or random.
- Bright sky blue belongs to old bullets and their ghosts. During a snap the world turns black-and-white manga and only that blue stays.
- You hold one time gear at a time. E or F picks things up; nothing is taken by walking over it, except health packs and time cores.
- A snap dome (snap grenade, snap trigger) is a hard wall for the past: old bullets, bombs, blasts and ghosts never leave it.
- Every bullet starts at the tip of the barrel, in every camera view.
- Not every mode has the big time snap. In some, the past only comes back through a gadget.
- Original designs only: no copied characters, logos or real gun brands.
- Look: cyberpunk, Fortnite-like and GTA-like, with a little manga.

## Run it
    cd site && python3 -m http.server 8000      # then open http://localhost:8000
Opening index.html straight from the disk won't work: the browser blocks the face picture. three.js loads from a CDN, so it needs internet.

## Code map (site/): plain scripts, no build step, loaded in this order
| File | What it holds |
|---|---|
| map.js | The five zones and the whole city that joins them: solids, breakable chunks, ladders, wall toughness (TOUGH) |
| storm.js | The storm of battle royale: when it reaches each spot, the order of the areas, the ghosts that fire inside it, and saving a match for the next one. No drawing |
| sim.js | All the rules: movement, weapons, bullets, snaps, gadgets, power-ups, modes, bots. No drawing, so it runs in Node |
| net.js | Playing with friends: what travels between computers, the host's and a friend's end of a match, and the room with its code. peerjs.min.js beside it makes the connections and loads only when needed |
| weapons.js | Weapon models, split into body, magazine and spinning part |
| art.js | Robot body, arms, animated faces, robot paint, city drawing, sky, ink and manga page shader |
| look.js | The switchable graphics: Low/Medium/High presets, robots drawn in merged batches, contact shadows, lamp glow, frame rate label |
| fx.js | Debris physics: rubble, shell casings, magazines, robot parts, smoke, bullet holes |
| stormview.js | How the storm looks: the paper wall at its edge and the small map. The black-and-white inside is part of the page shader in art.js |
| pad.js | Game controllers: reading sticks and buttons, their names on screen, moving the highlight through the menus. What a button does in a match is padStep() and padTurn() in game.js |
| game.js | Camera, sound, controls, title screen, menus, HUD |

sim.js reports everything through events, and game.js reacts to them in handle(). Keep rules out of game.js and drawing out of sim.js: that split is what will make multiplayer or an engine port possible. Balance numbers are at the top of sim.js (T, GUNS, GEAR, POWER).
Online, `sim.me` is the robot at this computer and is not always number 0; `r.human` means any player, `r.away` a friend's. A new event that others must hear needs a line in WIRE in net.js, and anything new that changes the rules must be decided by the host. Change VERSION in net.js when two versions can't play together.
**After any change in site/, run `node tools/stamp.js` last.** Browsers keep files for ten minutes; the `?v=` marks it writes on every file are what make a normal reload get the update. check.js fails if they're old.
Online battle royale: every computer works out the same storm from the host's plan (order and ragged edges) and keeps the same list of ghosts, because listen() in storm.js rounds shots the way they travel. Only the host decides which ghost wakes up, and sends its number. Ghosts of earlier matches are the host's, sent along while everybody loads.
Head shapes are in HEADS in art.js, built from stacked outlines; the face and the antennas are laid onto each shell automatically. Antennas are runs of points in ANTENNA and tips are shapes in TOPPER, both in art.js. A tip's front faces -z and its middle sits at the end of the rod.
Chest shapes are in CHESTS in art.js, built the same way around frame(), which holds the waist, hips, neck and shoulder caps that every chest shares. slab() cuts flat panels out of a shell.
Arm shapes are in ARMS in art.js, an upper and a fore piece each. They can turn any way round, so every detail sits on both sides.
Leg shapes are in LEGS in art.js, a thigh, a shin and a boot each. Every boot's sole sits .176 below the ankle, so all robots stand and walk the same. The robot viewer on the My robot tab is `view` in game.js. mixBots() in game.js deals the bots their parts at the start of a match.
Faces: PARTS in art.js says where each yellow shape sits. After changing site/faces.png, run python3 tools/faces.py and paste the table it prints over PARTS.

Things you can see but that aren't plain boxes (awnings, peaked roofs, cloth shades, lamp posts, trunks) get their solid shape in fill() in map.js. Anything new that looks like you could stand on it needs one too.
The whole city is city() in map.js. bring() moves each zone in as it is, so a change to a zone changes the city too: run check.js after it. Keep the order of solids in the five zones as it is unless VERSION in net.js changes, because online play names walls by their place in that list. `big` on a zone turns on what a large map needs: more pickups, robots that start nearer, a sun shadow that follows the camera, drawing in `tiles`. SOLO in game.js lists the places friends can't pick in the room; online, the city is for battle royale only.
Battle royale (mode `royale`) only runs in the city, alone with bots or online with friends. `areas` in city() names what the storm takes one at a time, and the storm numbers in T set its timing. Only old bullets stop at the storm's edge; new ones and robots pass. Teammates' ghosts hurt you in this mode only. The last four matches are kept in the browser under `timesnap-past`.
Crates are `sim.crates`, only in battle royale; what they hold is LOOT and RARE in sim.js, and only the host rolls it, when a crate opens. `belt(r)` is what the number keys pick: main, main2, side, knife in battle royale, and no main2 elsewhere. `r.main` can be '' (nothing unlocked, or nothing found yet). wants() says what a player can pick up, fancies() what a bot would. What comes out of a crate carries `box`: it never despawns, and bots take only a first gun and a first health kit from it. They open crates until they have a gun, plus one more at most if they have no kit (`botCrates` in T), so players find loot.
Body attachments are MODS in sim.js (times, reach, recharge), `r.mod` is the one worn and `r.modT` how long until it is ready. useMod() starts one, anchor() and reel() are the grapple, foresee() lists the old bullets Ghost sight shows, flex() is how bots use theirs (never the grapple or the magnet, see PLAYERS). Each player's own computer moves its own robot, so dash and grapple run there. Their shapes are MODEL in art.js, put on by fit().
A pop-up cover is a row of twelve thin solids, `sim.covers`, put into the world by plant() and taken out by uproot(), and drawn as one plate by gadgets() in game.js. It isn't in `solids`, so wall numbers online stay the same. Cover, beam and magnet are decided by the host (`say.m`), who gives the charge back with `refund` if it can't work. hidden(r) says whether a camouflaged robot is almost gone: ask it anywhere a robot is found or aimed at. How much of it is drawn is seenOf() in game.js, and the gray shimmer is veil() in look.js.
Gun attachments are ADDONS in sim.js (what each does, which guns take it). What sits on a gun is one number, its fit: `r.fit[gun]`, and `fit` on things on the ground and on every shot, so an old bullet keeps its range and damage. parts() and withPart() read and change it, clean() drops what doesn't belong. Ask gunOf(r) or tuned(gun, fit) for a gun's numbers, never GUNS, wherever an attachment could matter. Their shapes are addon() and FIT in weapons.js, longer() in sim.js says how far a barrel moves the tip, and G.fitted() in art.js puts gun and attachments together. In the loadout they are `set.fit`, one fit for each gun.
Bots hear shots: noise() in sim.js, botEar and botEarQuiet in T.
The slow bubble shrinks over its last seconds (slowTime, slowFull and slowSize in T, swell() in sim.js) and sinks to the floor as it does; caught() slows a robot when any part of it is inside.
`PAD.on` means the controller was touched last, so the screen names its buttons (keyFor()). A new control needs a key, a controller button and a line in both lists on the Controls tab.
Unlocks live in game.js: `have`, saved under `timesnap-unlocks`. kit() is the loadout you may really use, so never read set.main for a match. bank() hands out what you keep, once a match.
ray() and trace() in sim.js walk over a grid of squares. Every solid has to be in the zone before done() runs, or bullets miss it.

TIPS in sim.js says where each barrel ends. It has to match the model in weapons.js, because every bullet starts there.

## Test it
    node tune.js '{}' 4                    # bot matches in every zone and mode, prints balance numbers
    node tools/stamp.js                    # not a test: writes the file marks, always before publishing
    node check.js                          # nobody gets stuck in walls, nothing old leaves a snap dome or the storm, slow bubbles shrink away, crate loot stays and bots aren't greedy, every gun attachment does its job on every gun it fits, every body attachment keeps to its limits. Add a zone's name to check only that one
    node checknet.js                       # online matches over a pretend bad connection: everybody must see the same match
    pip install playwright opencv-python && playwright install chromium
    python3 shot.py title menu             # pictures, saved as s_*.png
    python3 shot.py js                     # ladders, demolition, pickups, every gun
    python3 shot.py soak                   # plays all five modes in every zone and the city, and battle royale
    python3 shot.py line close fp scenes phone zone:neon
Run them from this folder. window.snapTest in the page exposes the game for tests. Look at the pictures after any visual change.

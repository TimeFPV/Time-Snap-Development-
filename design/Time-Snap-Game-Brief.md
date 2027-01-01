# Time Snap: Game Brief

**Working title:** Time Snap
**Genre:** Extraction shooter and battle royale with robots and time travel
**Camera:** First person and third person, player can switch at any time
**Status:** The core idea has been built as a small browser prototype and it's fun. This brief is for the full game.

---

## 0. Instructions for ChatGPT

You are helping me design and build this game. Read the whole brief before answering.

- I'm a solo creator with very little coding background. Explain things in plain language and give me complete files, not fragments.
- Sections 2 and 3 are the heart of the game. Don't change those rules without asking me.
- Items marked **[Locked]** are decided. **[Tested]** worked in the prototype. **[Idea]** is open for you to improve, replace or cut.
- If one of your ideas makes the time snap harder to understand, simplify the idea.
- You can't see the prototype from this file, so treat the rules and numbers here as the source of truth.

**Start by doing this:** tell me in a few sentences how you understand the game, list the three biggest risks you see, and ask me up to five questions. Then wait for my answers before building anything.

---

## 1. The pitch

**Every bullet comes back.**

Every so often, time snaps. Each bullet that was fired jumps back to the gun it left and flies the same path all over again, while the match keeps going. You could be running through an empty doorway and get hit by a shot somebody fired a minute ago.

So you aren't only fighting the robots around you. You're fighting everything that has already happened.

**The feeling I want:** people see it and ask "why?" Then they play it and say "this is awesome."

### What makes it different

Other time-loop shooters exist. *Quantum League* and *Lemnis Gate* both restart the round and bring back whole characters as recordings. In Time Snap:

- The match never restarts.
- The game never pauses or freezes.
- **Only the bullets time travel.**

Protect those three things.

---

## 2. How a time snap works [Locked]

1. **Shots are remembered.** The game records where each bullet started, which way it went, when it was fired and who fired it.
2. **Time cracks.** After a set gap, the snap begins. The sky and light change and there's a loud cracking sound.
3. **Bullets rewind.** Each remembered bullet flies backward along its path to the gun it came from. This is harmless. It's the warning.
4. **Bullets fire again.** They leave from the same spots, in their original order, squeezed into a few seconds. Now they hurt.
5. **Nothing else stops.** Players keep running, shooting, looting and extracting the whole time.

### What follows from that

- **No shot is wasted.** Miss someone in a doorway and that doorway is dangerous again next snap.
- **You can plant shots.** Fire into an empty hallway on purpose, then lure someone into it later.
- **Dead robots still get kills.** Their old bullets keep coming back after they're gone.
- **Your own bullets can hit you.** Chase someone through your own old line of fire and you might take yourself out.
- **Memory is a skill.** Good players remember where the fighting happened.
- **Quiet places are safe, but only for now.** Shooting from your hiding spot makes that area dangerous later.

### Rules to keep out [Locked]

- No body swapping.
- No freezing the players during a snap.
- Bullets hanging in the air should not be a main mechanic. It's fine inside a specific time gadget.

---

## 3. How the match builds

### The past gets bigger [Tested]

| Snap | What comes back |
|---|---|
| First | Last 30 seconds |
| Second | Last 60 seconds |
| Third and later | The whole match |

This replaces the shrinking storm circle. The danger comes from what the players did, so no two matches end the same way.

### Match flow [Idea]

1. **Drop in.** Robots arrive around the map with basic gear.
2. **Quiet start.** Loot, explore, first fights. Few old bullets exist yet.
3. **First snap.** Everyone finds out where the early fights were.
4. **The middle.** Players plant shots, set traps and avoid busy areas.
5. **The final 10.** Every snap now replays the entire match.
6. **Get out or be the last one running.**

### How you win [Idea]

- **Extraction mode:** leave through a time gate with your loot. Several players can succeed.
- **Last Robot Running:** classic battle royale. One winner, or one winning team.
- **Team Deathmatch:** two team colors, fast respawns, frequent snaps. Good for learning.

---

## 4. Keeping it fair

Dying to the past has to feel like "oh no, I forgot," never like random bad luck.

- **Clear warning:** the harmless rewind lasts about 1.6 seconds.
- **Ghosts:** a flickering blue ghost appears wherever a robot fired, facing the way it shot.
- **One color for the past:** old bullets and ghosts are always the same bright blue. Nothing else in the game uses it.
- **Different sounds:** old shots sound stretched and hollow. New shots sound sharp.
- **An explanation for each death:** "Flange fired that bullet 23 seconds ago" or "You ran into a bullet you fired 41 seconds ago."
- **Countdown:** visible in normal play. A harder mode hides it so snaps are a surprise.
- **Safe choices exist:** solid cover always blocks old bullets.

---

## 5. Extraction

- The way out is a **time gate**.
- Gates only open **during a snap**. The safest exit opens at the most dangerous moment.
- To leave, stand in the gate for about 3 seconds while old bullets are flying. [Idea]
- Gate locations are shown early, so players can plant shots across them and spend the match worrying about who else did. [Idea]
- Die and you drop what you were carrying. Escape and you keep it.

### Loot [Idea]

- **Time cores:** the main prize. Worth more the longer you hold them in a match.
- **Weapons and attachments**
- **Time gear** (next section)
- **Robot parts:** cosmetic heads, arms, plates and paint
- **Risk:** a robot carrying lots of cores glows during snaps, so everybody can see who's rich.

---

## 6. Time gear

Each robot carries **one or two** pieces at a time, so the snap stays the star.

| Gear | What it does | Clever use |
|---|---|---|
| **Slow Bubble** | A grenade that makes everything inside crawl, bullets included | Throw it over a gate to walk between old bullets |
| **Recall** | You snap back to where you were 4 seconds ago | Peek, shoot, vanish |
| **Echo** | A ghost of you repeats your last 10 seconds as a decoy | Make someone shoot at nothing, which plants bullets you can use |
| **Snap Trigger** | Very rare. Sets off a small snap around you | Turn an old battlefield into a trap right now |
| **Era Shift** | Flips part of the map to another time, so a ruin becomes a solid building again | Create cover, or remove someone else's |

### More gear ideas [Idea]

- **Eraser:** wipes old shots from a small area. Good for clearing a gate.
- **Tracer Goggles:** shows the paths of old bullets for 5 seconds.
- **Time Mine:** records the next 5 bullets that pass it and replays them when someone walks by.
- **Borrowed Mag:** gives you ammo now, but those bullets come back aimed at you next snap.
- **Hourglass Shield:** catches old bullets and sends them back along their path.

### How gear and snaps interact

- Slow Bubble slows new and old bullets equally.
- Echo's decoy doesn't create real bullets.
- Old bullets hit the world **as it is now**. If a wall is gone, the bullet keeps going. If Era Shift brings a wall back, the wall blocks it.

---

## 7. The robots

- Everyone starts as the **same plain base robot**. [Locked]
- In solo, they all look alike at the start of a match. Loot and earned parts change them.
- In team modes, each team gets a **color or a design** on the body so you know who's who. [Locked]
- Personality comes through movement, antenna wiggles, screen-face expressions and sounds more than talking.
- When destroyed, they burst into parts, springs and sparks. No blood.

### Base robot look

- Chunky, slightly oversized hands, feet and head, so it reads clearly from far away
- Dark screen for a face, with simple glowing manga-style eyes that react: angry, shocked, dizzy, smug
- Worn plates, stickers, exposed cables and a clock-shaped core in the chest
- The chest clock spins backward during a snap

### Customizing [Idea]

Heads, antennas, face screens, plates, jackets, decals, sprays, weapon wraps, extraction poses and custom ghost effects. Cosmetics must **never** change the blue used for old bullets or hide a team color.

---

## 8. Art style

**In one line:** a bright, stylized cyberpunk crime city, drawn like a playable manga cover.

### The mix

| Flavor | What to take from it |
|---|---|
| **Cyberpunk** | Neon signs, wet streets, holograms, stacked city blocks, cables, night markets |
| **Fortnite-like** | Chunky readable shapes, bold color, bouncy animation, fun over realism |
| **Grand Theft Auto-like** | A lived-in city with attitude: billboards, strip malls, parking garages, sun-bleached streets, satire, stylized poster and loading-screen art |
| **A little manga** | Ink outlines, speed lines, halftone dots, impact frames, giant sound-effect lettering |

These games are **references for mood only**. Everything has to be original: no copied characters, logos, maps, fonts, interface layouts or brand names.

### Rough balance

- 40% stylized cyberpunk city
- 30% chunky, colorful, readable shapes
- 20% crime-city attitude
- 10% manga, which **jumps to about 50% during a time snap**

### Normal world

- Late sunset or neon night, warm and saturated
- Main colors: hot pink, sunset orange, deep purple, dirty teal
- Clean cel shading with 2 or 3 light steps
- Medium ink outlines on robots, thinner ones on the world
- Hand-painted textures: posters, rust, graffiti, stickers

### During a snap

This is the game's signature image. It should be recognizable from one screenshot.

- Color drains out of the world until it looks close to an inked manga page
- **Old bullets and ghosts stay bright electric blue**, the only strong color left
- Halftone dots spread across the sky, and cracks split it like broken glass
- Speed lines pull backward in the rewind, then burst forward when bullets fire again
- Neon signs flicker to what they looked like years ago
- Color floods back when the snap ends

### Readability rules

- Enemy robots must stand out from the background at any distance.
- Avoid bright electric blue in signs, skins and normal weapon effects.
- Manga lettering stays near the edges, never over the crosshair.
- Include reduced flashing, reduced shake, larger text and colorblind options. For the colorblind mode, old bullets also need their own shape or pattern.

---

## 9. The map [Idea]

**A city where time broke.** Each district is stuck in a different era, and the seams between them glitch.

| District | Era and mood | How it plays |
|---|---|---|
| **Neon Row** | Future night market | Tight alleys, lots of crossfire and planted shots |
| **Sunset Strip Mall** | Faded 1980s beach town | Open parking lots, storefronts, long sightlines |
| **The Garage** | Present-day concrete stack | Ramps and levels, ambushes from above |
| **Rust Yard** | Robot scrapyard far in the future | Cover everywhere, rare parts |
| **Clock Plaza** | Every era at once | Huge clock face in the ground, best loot, most dangerous snaps |

The plaza's giant clock hand sweeps around to show the time until the next snap, so players can read it from the world itself. This is in the prototype and works well. [Tested]

### Map design rules

- Every important place needs at least two ways in, since old bullets will fill one of them.
- Mix doorways and hallways, great for planting shots, with safe pockets behind solid cover.
- Avoid very long open lanes across the whole map. They make replays unavoidable.

---

## 10. Weapons [Idea]

Each weapon should be interesting **twice**: when fired, and when it comes back.

| Weapon | Now | When it returns |
|---|---|---|
| **Rifle** | Reliable | Clean lines that are easy to remember |
| **SMG** | Sprays | Fills a whole doorway |
| **Shotgun** | Strong up close | Short, wide burst that guards a corner |
| **Sniper** | One careful shot | One deadly line across the map |
| **Bouncer** | Ricochets off walls | Repeats every bounce exactly |
| **Delay Gun** | Almost no damage when fired | Hits very hard in a snap |

---

## 11. Numbers that worked in the prototype [Tested]

The prototype has one round arena about 68 meters across, with 12 robots. These came from 40 simulated bot-only matches, so treat them as a starting point, not final balance.

| Setting | Value |
|---|---|
| Time between snaps | 45 seconds |
| Rewind warning | 1.6 seconds |
| Replay length | About 2 to 6 seconds, longer with more bullets |
| Robot health | 100 |
| New bullet damage, player | 12 |
| New bullet damage, bots | 5 |
| Old bullet damage | 26 |
| Magazine | 24 bullets |
| Reload | 1.3 seconds |
| New bullet speed | 75 meters per second |
| Old bullet speed | 52 meters per second |
| Walk / sprint | 6 / 8.6 meters per second |
| Self-repair | Starts after 5 seconds without damage, 7 health per second |

**Results:** matches averaged a little over 2 minutes with about 3 snaps. Around three out of four eliminations came from old bullets.

**Biggest lesson:** in the first version, new bullets were too strong and matches ended in about 20 seconds, before any snap happened. **New bullets need to be fairly weak and old bullets strong**, or the main idea never gets to show up.

A bigger map with more players will need longer gaps and longer matches. Retest everything.

---

## 12. Sound and music

- **World music:** synthwave mixed with hip-hop drums and distorted guitar
- **As a snap gets close:** the music slips slightly off-speed
- **Rewind:** the song plays backward and rises in pitch
- **Snap:** one huge crack, a beat of near silence, then the drop
- **Old bullets:** hollow, stretched, slightly reversed
- **Robots:** beeps, clanks and chirps with clear emotion

---

## 13. On screen

Keep it light during play:

- Health and ammo
- Robots left
- Small clock with time to the next snap and how far back it reaches
- Kill feed that says how old the bullet was: "Cog > Piston, 38s late"
- Gate direction and loot carried

**End-of-match screen:** kills now, kills from old bullets, kills after you were gone, oldest bullet that hit someone, times you hit yourself, and loot extracted.

**Snap Replay [Idea]:** a short, shareable clip in full manga style showing your best old bullet being fired and then finding someone later.

---

## 14. Technical notes

- Save each shot as small data: start point, direction, time, shooter and weapon. Don't record video or every frame.
- Replay shots from that data. Old bullets don't get recorded a second time.
- Draw bullets and ghosts in batches. The prototype had more than 1,500 old bullets in one snap.
- Group ghosts by burst, not by bullet, or the screen gets crowded.
- For online play, the server has to own the shot list, snap timing and damage, so everyone sees the same past and cheating is harder.
- Test with bots before adding online play.

---

## 15. Build order

1. **Core snap:** done in the prototype.
2. **Extraction:** time cores, and one gate that opens during snaps.
3. **Two gadgets:** Slow Bubble and Recall.
4. **Art test:** one small street in the final style, with the full snap effect.
5. **First real map:** two districts and Clock Plaza, still with bots.
6. **Weapons and teams:** three weapons and team colors.
7. **Small online test:** 4 to 8 players.
8. **Grow it:** more players, districts, gear and cosmetics.

Don't start the next step until the current one is fun.

---

## 16. Questions to settle

- How many players per match: 12, 24, 40 or more?
- Is extraction the main mode, or is battle royale?
- Can your own old bullets hurt teammates?
- Should players see the snap countdown by default?
- Do robots keep gear between matches, or start equal each time?
- What platforms first: PC, console, phone or browser?
- Which engine fits a solo creator with little coding experience?

---

## 17. Image prompts to try

**Key art**
> Original video game key art. Chunky stylized robots with dark screen faces and glowing expressive eyes fight in a neon cyberpunk beach city at sunset. Bold ink outlines, cel shading, hot pink, orange, purple and teal. Crime-city poster attitude with subtle manga halftone. One robot runs through a doorway as an electric blue bullet from the past streaks toward it. Original characters, no logos, no text.

**The time snap**
> The same neon city during a time snap. The world has turned into a black and white inked manga page with halftone sky, cracked like glass, and dramatic speed lines. The only color is electric blue: dozens of old bullets and translucent robot ghosts firing again. A single robot dives behind cover. Wide shot, no text.

**Base robot sheet**
> Character sheet for an original plain base robot: front, side and back views. Chunky proportions, big hands and feet, dark screen face with simple manga eyes, worn cream plates, exposed cables, a round clock core in the chest, small antenna. Cel shaded with ink outlines, plain background. Include four face expressions: angry, shocked, dizzy, smug.

**Clock Plaza**
> Game environment concept art. A huge city plaza with a giant clock face set into the ground, surrounded by buildings from different eras fused together: 1980s beach motel, modern parking garage, futuristic neon market. Stylized, colorful, readable shapes with ink outlines, wet reflective streets, late sunset. No characters, no text.

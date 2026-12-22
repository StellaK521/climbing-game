# Climbing game roadmap

The game gets built in four phases: a first playable climb, better climbing feel, an endless world, then online races. Phase 1 is being built now.

You climb a giant tree in the browser, from the forest floor up into space. Your grip weakens as you go, so you have to keep moving faster. The full design is in [Girth boss Game](https://docs.google.com/document/d/1hWpGKtHBkH-_DOz6gTBETWpqfORA7ANKSmnTRingnsc/edit).

The phases have an order but no dates yet. The roadmap assumes a 2D game seen from the side.

To tick something off, change `[ ]` to `[x]`.

## Phase 1: First playable

Prove the climb is fun with simple 2D graphics.

- [ ] One giant tree with knobs, bark holds, branches and platforms
- [ ] WASD picks a direction; holding space moves a dotted aim line, and letting go on green grabs the hold
- [ ] Reaches: short and easier to aim
- [ ] Dynos: longer jumps to branches or big holds, with a faster aim line that is harder to stop
- [ ] Grip strength that limits each hold, with less time the higher you go
- [ ] Platforms that bring strength back, and an eagle that sweeps you off if you stay too long
- [ ] Simple backgrounds: forest, above the trees, clouds, sky, space

**Done when:** you can both open it in a browser and climb from the forest to space.

## Phase 2: Climbing feel

Make each move feel closer to New Heights.

- [ ] Smooth arm and body movement for reaches
- [ ] A dyno that looks and feels like a real jump
- [ ] Aim line speed tuned so far holds are hard but fair
- [ ] Strength loss, platform recovery and eagle timing tuned by playing

**Done when:** a missed hold feels like the player's mistake, not the game's.

## Phase 3: Endless world

Turn the one climb into a run that never tops out, and give it its final look.

- [ ] New holds, branches and platforms that keep appearing as you climb
- [ ] A check that there is always a reachable next hold
- [ ] A jungle or forest tree that is slightly animated, based on the pictures in the design doc
- [ ] Finished backgrounds that blend smoothly from forest to space
- [ ] Finished climber and eagle graphics

**Done when:** a run can go on for as long as the player holds on.

## Phase 4: Multiplayer race

Let friends join a party with a code and race to a finish at the top.

- [ ] Choose an online service to connect players, because the game files alone can't do that
- [ ] Create a party and join it with a code
- [ ] A race tree with a finish, the same for every player
- [ ] See the other climbers move during the race
- [ ] Show who won

**Done when:** two people on different computers can finish a race together.

## Working together on GitHub

- [ ] Upload the game files to a GitHub repository
- [ ] Add the other person under **Settings > Collaborators**
- [ ] Split `game.js` into separate files, such as climbing, world and graphics, so you aren't both editing the same one
- [ ] Pick who leads what; one simple split is climbing and controls for one person, tree and backgrounds for the other

The projects listed in the design doc are for ideas. Check a project's licence before copying any of its code or models.

## Open decisions

| Decision | Assumed for now | Settle by |
| --- | --- | --- |
| 2D or 3D? | 2D from the side, which is easier to build and edit together | Now, during phase 1 |
| What ends a run? The design doc's last sentence stops partway through. | The player falls when they miss a hold, run out of strength or get swept off | Phase 1 |
| How high is the race finish? | Not set | Phase 4 |

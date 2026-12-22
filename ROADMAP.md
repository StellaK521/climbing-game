# Climbing game roadmap

The game gets built in four phases: a first playable climb, coins and shops with better climbing feel, an endless world, then online races. The first version is ready to play. Phase 2 is the second version, and it hasn't been started.

You climb a giant tree in the browser, from the forest floor up into space. Your grip weakens as you go, so you have to keep moving faster. The full design is in [Girth boss Game](https://docs.google.com/document/d/1hWpGKtHBkH-_DOz6gTBETWpqfORA7ANKSmnTRingnsc/edit).

The game is 3D. The climbers look like the riders in [Cork7](https://cork7.com/): smooth, rounded figures in plain colours. Unlike Cork7's riders, they don't wear helmets or goggles, so you can see their faces and hair. The first climber has brown hair in two braids. Her starting outfit is climbing shoes, a white T-shirt and baggy mauve-brown cargo pants, with big side pockets, a drawstring waist and gathered ankles.

The phases have an order but no dates yet.

To tick something off, change `[ ]` to `[x]`.

## Phase 1: First playable

Prove the climb is fun in 3D, with simple graphics.

![Four screenshots of the first version: the start screen, climbing in the forest, climbing above the trees, and resting on a platform in space](first-version.jpg)

*The first version: the start screen, the forest, above the trees, and space.*

- [x] One giant 3D tree with knobs, bark holds, branches and platforms
- [x] A simple 3D climber in the Cork7 style, with two brown braids, a white T-shirt, cargo pants and climbing shoes
- [x] A camera that follows the climber and keeps the next holds in view
- [x] WASD picks a direction; holding space moves a dotted aim line, and letting go on green grabs the hold
- [x] Reaches: short and easier to aim
- [x] Dynos: longer jumps to branches or big holds, with a faster aim line that is harder to stop
- [x] Grip strength that limits each hold, with less time the higher you go
- [x] Platforms that bring strength back, and an eagle that sweeps you off if you stay too long
- [x] Simple backgrounds: forest, above the trees, clouds, sky, space

**Done when:** you can both open it in a browser and climb from the forest to space.

## Phase 2: Coins and shops

Give players something to earn and spend, and make each move feel closer to New Heights.

### Coins and shops

- [ ] Coins to earn and spend
- [ ] A clothes shop with new pants, tops and hats, based on photos Stella will send when this phase starts
- [ ] An upgrade shop with three upgrades:
    - **Chalk:** less fatigue
    - **Shoes:** more grip
    - **Strength:** a stronger climber

### Climbing feel

- [ ] Smooth arm and body movement for reaches
- [ ] A dyno that looks and feels like a real jump
- [ ] Aim line speed tuned so far holds are hard but fair
- [ ] Strength loss, platform recovery and eagle timing tuned by playing

**Done when:** you can spend coins on clothes you see on the climber and upgrades you notice while climbing, and a missed hold feels like the player's mistake, not the game's.

## Phase 3: Endless world

Turn the one climb into a run that never tops out, and give it its final look.

- [x] New holds, branches and platforms that keep appearing as you climb
- [ ] A check that there is always a reachable next hold
- [ ] A jungle or forest tree that is slightly animated, based on the pictures in the design doc
- [ ] Finished backgrounds that blend smoothly from forest to space
- [ ] Finished 3D climbers in the Cork7 style, and a finished eagle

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
- [x] Split the game into separate files, such as climbing, world and graphics, so you aren't both editing the same one
- [ ] Pick who leads what; one simple split is climbing and controls for one person, tree and backgrounds for the other

The projects listed in the design doc are for ideas. Check a project's licence before copying any of its code or models. Cork7 is a style to aim for, so make your own climber models instead of copying its riders.

## Open decisions

| Decision | Assumed for now | Settle by |
| --- | --- | --- |
| What ends a run? The design doc's last sentence stops partway through. | Missing a dyno, running out of strength or getting swept off. Missing a reach only costs strength. | Phase 1 |
| How do you earn coins? | By collecting them on the climb | Phase 2 |
| Do you keep coins, clothes and upgrades after a run ends? | Yes | Phase 2 |
| What does each upgrade change? | Chalk makes strength drain more slowly, shoes make holds easier to catch, and strength gives a bigger strength bar | Phase 2 |
| How high is the race finish? | Not set | Phase 4 |

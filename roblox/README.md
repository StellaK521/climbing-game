# Dyno Dash for Roblox

The game for Roblox, separate from the browser game: nothing there changes. You start in the climbing gym of the browser game and walk through the doorway of a map: the training gym, the giant tree, the goat cliff, the Shark cliff, the snowy mountain or El Capitan. The climbing shop there has clothes and the three upgrades. The **Tutorial** button teaches the climb on the tower in the middle of the gym.

**To play:** download [dyno-dash.rbxl](dyno-dash.rbxl), double-click it so that it opens in Roblox Studio, and press **F5**.

- Walk to the tree. Hold **Space** to aim, and let go when the ring is green
- **W A S D** (or a click on a hold) chooses another hold. Orange is a dyno
- **S** just above a platform steps down onto it
- Goats: press **Space** when the arrow is on the red. Seagulls: click them in time
- On a phone or a tablet: tap a hold, and use the round button to aim

Coins and best heights are saved once the game is published. In Studio everyone has 5000 coins, to try the shop.

Not in it yet: chests and boosts, ladders, cracks, the dragon, Alex Gurthold, diamonds (those prices are in coins) and sounds.

## Which file does what

| File | What is in it |
| --- | --- |
| `src/shared/Settings.luau` | All the difficulty numbers. The easiest place to start |
| `src/shared/Maps.luau`, `Catalog.luau` | The maps, and what the shop sells |
| `src/shared/TreePlan.luau` | Where the holds, platforms, coins and branches are |
| `src/client/init.client.luau` | The climb: choosing, aiming, moving, falling, the camera |
| `src/client/TreeModel.luau` | The parts of each map |
| `src/client/Creatures.luau`, `Shop.luau` | The animals, and the shop window |
| `src/client/Pose.luau` | Hands and feet on the holds, also for the other players |
| `src/client/Tutorial.luau` | The steps and the card of the tutorial |
| `src/shared/Garment.luau` | Clothes on hangers, and the pictures in the shop |
| `src/client/Hud.luau`, `Sky.luau` | The screen, and the sky on the way up |
| `src/server/` | Coins, best heights, saving, the shop, the lobby, clothes on the avatars, and the land |
| `tests/` | Checks the plan, and plays the game without Roblox |

After a change: `rojo build -o /tmp/dyno.rbxl && lune run build /tmp/dyno.rbxl dyno-dash.rbxl` ([Rojo](https://rojo.space)), then `lune run tests/plan` and `lune run tests/play dyno-dash.rbxl` ([Lune](https://github.com/lune-org/lune)).

The [licence](../LICENSE.md) of the browser game counts here too.

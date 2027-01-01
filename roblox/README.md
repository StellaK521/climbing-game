# Dyno Dash for Roblox

A first, small version of the game for Roblox: the giant tree, holds, dynos, platforms, strength, energy bars, coins and the sky up to space. It is separate from the browser game and changes nothing in it.

**To play:** download [dyno-dash.rbxl](dyno-dash.rbxl), double-click it so that it opens in Roblox Studio, and press **F5**.

- Walk to the tree. Hold **Space** to aim, and let go when the ring is green
- **W A S D** (or a click on a hold) chooses another hold. Orange is a dyno
- **S** just above a platform steps down onto it
- On a phone or a tablet: tap a hold, and use the round button to aim

Coins and best heights are saved once the game is published. In Studio everyone starts from zero.

## Which file does what

| File | What is in it |
| --- | --- |
| `src/shared/Settings.luau` | All the difficulty numbers. The easiest place to start |
| `src/shared/TreePlan.luau` | Where the holds, platforms, coins and branches are |
| `src/client/init.client.luau` | The climb: choosing, aiming, moving, falling, the camera |
| `src/client/TreeModel.luau` | The parts of the tree |
| `src/client/Pose.luau` | Hands and feet on the holds, also for the other players |
| `src/client/Hud.luau`, `Sky.luau` | The screen, and the sky on the way up |
| `src/server/` | Coins, best heights, saving, and the forest |
| `tests/` | Checks the plan, and plays the game without Roblox |

After a change: `rojo build -o dyno-dash.rbxl` ([Rojo](https://rojo.space)), then `lune run tests/plan` and `lune run tests/play dyno-dash.rbxl` ([Lune](https://github.com/lune-org/lune)).

The [licence](../LICENSE.md) of the browser game counts here too.

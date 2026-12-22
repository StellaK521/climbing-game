# Girth Boss

A 3D browser game about climbing one giant tree, from the forest floor to space. The climb never ends: see how high you get.

## Play it

Download all the files into one folder, then double-click `index.html`.

- **W A S D** (or arrow keys): choose a hold. Press the same key again for the next hold that way.
- **Space**: hold it to aim, let go when the line turns green.
- **R**: start again

White rings are simple reaches. Orange rings are dynos: farther, and harder to aim.

## Files

- `settings.js`: the numbers that decide how hard the game is. Start here!
- `game.js`: the rules, keys, aiming, strength, eagle and on-screen text
- `climber.js`: the climber's movement and look. Her colours are in `OUTFIT` near the top
- `tree.js`: where the holds, branches and platforms go
- `models.js`: the 3D shapes for the tree
- `world.js`: camera, light, forest, clouds and space
- `three.js`: the free 3D library Three.js (MIT licence, see `three-LICENSE.txt`). Don't edit this one
- `index.html` and `style.css`: the web page around the game

To test the clouds or space quickly, change `startMetres` in `settings.js` to 200 or 420.

## Working together

- Before you start, get the newest version of the files.
- Tell each other which file you are changing, so you don't both edit the same one at once.
- When you save (commit) on GitHub, write a short note saying what you changed.

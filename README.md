# Dyno Dash

A 3D climbing game in the browser. Climb a giant tree from the forest floor to space, or take one of the four other maps: a cliff with mountain goats, a cliff in the sea with a great white shark, a snowy mountain with igloos and a snow leopard, and El Capitan, 900 metres of granite with a real top.

**To play:** open `index.html`, or the play link.

- **W A S D** choose a hold (or a direction)
- **Space** hold to aim, let go when the ring is green
- On a phone or a tablet, tap a hold (or use the arrows) to choose it, keep the big button pressed and slide your thumb to move the arrow to the hold. The arrow sways, so let go when it is green. If you let go with the arrow still at her hand, nothing happens. The same buttons walk, climb ladders, jump on trampolines and push goats
- If you miss, you fall
- If your time on a hold runs out, you fall
- On a platform, **A** and **D** walk around the whole tree, and **W** picks another hold
- Some platforms have a treasure chest. Stand next to it and press **E** to open it and get a boost
  - **Chalk**: for 5 to 20 seconds of climbing, moves cost no strength and you can stay on holds twice as long
  - **Magnet**: for 5 to 40 seconds of climbing, coins near you fly to you
  - **Trampoline**: the chest turns into a trampoline. Press **Space** on it, and it throws you 10 to 22 metres up
  - **Parachute**: costs 300 coins in the shop. You wear a backpack for 10 to 45 seconds of climbing. If you fall in that time, a parachute opens and you land on the platform below. After that it vanishes in a puff of smoke
  - **Double coins**: costs 300 coins in the shop. A glowing star: for 10 to 45 seconds of climbing, every coin you get counts for two
- In a race with friends there are no coins, but more chests: two on every platform, and a small one on every thick branch. Some hold a **lasso**. Press **F** (or tap its button) to throw it at the closest player above you, up to 30 metres away. They cannot move while the rope pulls you up to a hold beside them, and then they are free again. If you miss, you keep it. Others hold a **banana peel**. Press **G** (or tap its button) to leave it on the hold you hang from, and climb on. The next other player to grab that hold slips down to a hold below. Everyone can see the peel, so it can be avoided by taking another hold
- Choose which boosts can be in the chests in the **Boosts** part of the shop. You always have three equipped, and another one can take the place of one of them. Each boost has six upgrades there, and every two make it better: chalk, magnet and double coins last longer, the trampoline throws you higher, and the backpack stays on longer. In races everyone has boosts without upgrades, except the trampoline, which always throws as high as a fully upgraded one. More boosts to buy are coming later
- Every hold close to you can be picked. Orange rings are dynos: jumps to holds that are too far for a reach. They use a lot of strength. Dynos to branches and large holds go the furthest, and further still with every strength tier. A fat climber cannot jump far
- Here and there a thick branch, a rock or a block of ice juts out, with nothing to hold above it. Reach for its edge, and you mantle over it by yourself. On a phone you hang there until you swipe up, anywhere on the screen. When your time on the hold is almost up, the words "SWIPE UP" remind you on the giant tree
- On the goat cliff and the shark cliff there are cracks in the rock. You can get in anywhere along a crack: the blue line shows how much of it you can reach, and **W** and **S** (or a tap) pick the spot. From further away she jumps to it with a dyno. Aim once to get in, then hold **W** to climb up hand over hand and **S** to climb down, like a ladder. There is no aiming inside, but every hand (about a metre) costs a bit more strength than a reach. You fall when your strength or your time on one spot runs out
- When you get to a platform or a ledge you mantle onto it by yourself: pull up, push down on the edge, get a foot up and stand. From a hold just above a platform or the ground, press **S** (or the down arrow) to step down and stand on it. You also step down by yourself when your time or strength runs out there
- When a fat climber falls to the ground, the ground shakes
- Holds go all the way around the tree, and vines can be climbed too
- Ladders: dyno to the lowest rung, then hold **W** to climb
- The higher you are, the less time you can stay on each hold
- When your strength runs out, you fall
- Rest on platforms to get your strength back, faster with every strength tier. But if you stay too long, a dragon takes you and drops you to the ground
- From fit on, and most of all when ripped, every metre without a rest makes moves cost more strength, and energy bars help less
- Energy bars lie on some holds, but not close to a platform. Grab the hold to get strength back
- **Maps** in the shop: the goat cliff costs 200 coins the shark cliff 300, the snowy mountain 400 and El Capitan 500, once, but all are free for now
  (`freeMaps` in `settings.js`)
- On the shark cliff you climb a rock in the sea. When you fall, a great white shark eats you
- Giant seagulls fly at you there. Click the target on them in time for 5 coins, or they knock you off. On a ledge you are safe
- On the snowy mountain long sheets of ice take the place of the vines
- On the snowy mountain you climb with an ice pick in each hand, and you need a jacket or fleece, snow pants, goggles and snow boots to start. A few coins there are worth 3: they are bigger and glow
- Snow boots can only be worn on the snowy mountain. On the other maps they come off by themselves
- You lose warmth there. Some ledges have an igloo with a campfire inside: stand in front of it to get warm again. When you are nearly out of warmth, the sides of the screen pulse blue. With none left you freeze into an ice block, and fall
- When you fall there, a snow leopard bites you and drags you out of the picture
- El Capitan is climbed on one side only, and it has a top at 900 metres. The way up follows Freerider, the route that Alex Honnold climbed without a rope, in 24 parts with their real names and grades: slabs, finger cracks, the Monster Offwidth, the Boulder Problem with its karate kick, the Enduro Corner. The grade says how hard a part is: the harder, the less time on a hold, the faster the aim line and the more strength it costs. Many stretches need a dyno, and one is a jump to the edge of a huge roof. Little ledges beside the route are for resting. On the Hollow Flake there is a crack that is climbed down, with **S**. Every fall goes all the way to the bottom. There are no coins on the way, but reaching the top gives 200 (`capTopCoins` in `settings.js`)
- On the goat cliff, goats knock you off their flat rocks (red rings). Press Space when the arrow is on the red to
  knock the goat off instead, for 5 coins
- Choose a boy or a girl, a skin colour, a hair style and a hair colour. You can change them later under **Climber** in the shop
- There are four builds: fat, chubby, fit and ripped. You start out fat, and strength has six tiers: every two open the next build. Pick any open build under Strength in the upgrade shop
- You start barefoot, in a tank top and skinny jeans. The boy can also go shirtless. Coins buy clothes and upgrades. The coolest clothes and two of the chalk bags cost diamonds instead, which are rare: they are only high up on the cliffs and the snowy mountain, and the prize for winning the weekly leaderboard. The first shoe upgrade gets you climbing shoes, more of them get you better pairs, and every 5 chalk upgrades a new chalk bag. More bags are for sale in the clothes shop
- **Account** (under the cog on the start screen) logs in with Google, or with a code sent by email, and keeps your progress there, the same on every device. It shows up once `google` or `email` is true under `online` in `settings.js`
- **Save code** (under the cog, or under Account) turns your progress into a code. Paste it on another device to go on there
- The cog at the top right has two switches: **sound effects** and **background noise**. On the start screen it also has the tutorial (new players start in it, right after they chose their climber, and see that button on the start screen itself too, until they have climbed, bought something or logged in), the leaderboard (with a board for this week that has prizes and starts again on Sundays), the account, feedback, and on phones the Install button. **M** turns both off or on, **R** starts again

## Which file does what

| File | What is in it |
| --- | --- |
| `buttons.css`, `buttons/` | The stone and wood look of the buttons, and how to use it for new ones. The letters are Roboto Condensed, which is free to use |
| `settings.js` | All the difficulty numbers and shop prices. The easiest place to start. |
| `body-data.js` | The eight bodies (four builds for the girl and four for the boy), faces and three of the hairstyles, made from [MakeHuman](https://github.com/makehumancommunity/makehuman) models. These are CC0: free to use |
| `hand-data.js` | The hands when they hang loosely, and open for clapping and waving. Made from the same MakeHuman models |
| `bodies.js` | Turns that data into bodies, and fits hair and clothes to them |
| `cloth.js` | How cloth hangs and folds, and what each fabric looks like |
| `hair-data.js` | The locks and strands of nine of the hairstyles, made for this game |
| `strands.js` | Turns those strands, or a few smooth locks, into hair that fits any head, goes under hats and swings |
| `clothes.js` | Skin and hair colours, hairstyles, shoes, and everything the clothes shop sells |
| `more-clothes.js` | The shapes and patterns of the newer tops, jackets, wide pants and sunglasses |
| `prints.js` | The pictures printed on tops: the mountains, the vizsla and "Gurthy Murphy", and the red dragon with its words |
| `hats.js` | The bucket hats, the fur hat, the frog hat, the hibiscus flower and the goggles on the head |
| `summit.js` | The chest on the summit of El Capitan: the coins that fly out, and the character you win who jumps out of it |
| `alex.js`, `alex-data.js` | Alex Gurthold, the character you win at the top of El Capitan: his face, clothes, chalk bag, shoes and hair |
| `characters.js` | Characters with their own look and clothes, in the Climber part of the shop. Nish and Jay can be played by everyone for now ("open"), and Alex Gurthold is won by completing El Capitan ("prize") |
| `shop.js` | The shops, and choosing a map |
| `shop-room.js` | The climbing shop she stands in while the shop is open |
| `shop-pictures.js` | The small pictures in the shop, ready-made so that it opens at once. After changing how clothes, shoes, chalk bags or bodies look, make them again: see `saveShopPictures()` in `shop.js` |
| `game.js` | The rules, keys, aiming and what is on the screen |
| `race.js` | Races, still being made: falling back to the last platform, getting up, and the finish line. Add `?race` to the address to try it on your own. The climbing gym uses the same falls |
| `podium.js` | The podium after a race, with the first three climbers on it, and the results |
| `party.js` | Racing friends: making and joining a party with a code, and starting together |
| `install.js` | The Install button on phones: it opens the install window of the browser, or shows the steps where a button cannot do that, as on iPhones |
| `feedback.js` | The Feedback button, under the cog on the start screen: it sends what a player writes to the email address of the game, once `feedbackKey` in `settings.js` is filled in |
| `app.webmanifest`, `icons/` | The game as an app on the home screen: its name, icons and full screen. `icons/link.jpg` is the picture that shows when someone shares the link; its text and address are at the top of `index.html` |
| `fresh.js` | Makes a new version of the game show up at once, and keeps the big files on the phone so that it opens fast |
| `stamp.js` | After changing a big file (over 80 KB, such as `hair-data.js`), run `node stamp.js`, or phones keep the old one |
| `friends.js` | Seeing your friends climb during a race: sending and showing their poses, and their names |
| `relay.js`, `relay/` | Passing the messages of a race on when browsers cannot connect directly, and the small server that does it |
| `peerjs.js` | [PeerJS](https://peerjs.com) (MIT), which connects the players' browsers directly |
| `touch.js` | Playing on a phone or a tablet: the arrows, the big button, and tapping holds |
| `maps.js` | The maps, their names and prices |
| `cliff.js` | The cliff: where everything goes, its shapes, and the lake, flowers and mountains around it |
| `cracks.js` | The cracks in the goat cliff and the shark cliff: where they are, their shape, and how hands and feet are jammed in them |
| `mantle.js` | Mantling: how you get onto a platform or a ledge |
| `juts.js` | The few branches, rocks and blocks of ice that jut out: where they are, their shapes, and how you get over them |
| `cap.js` | El Capitan: the route with all its parts (`CAP_ROUTE`, easy to change), the shape of the wall, and Yosemite Valley around it |
| `sea.js` | The sea cliff: its rock, the sea and its waves, and what is around it |
| `gym.js` | The training gym: its plywood tower, holds, ledges, and the hall around it |
| `gym-levels.js` | How hard the wall in the climbing gym is: easy, medium or hard, how fast the dotted line moves there, and the Exit button |
| `tutorial.js` | The tutorial in the climbing gym: its steps, and the card that explains them. The Tutorial button, under the cog on the start screen, goes there from every map |
| `shark.js` | The great white shark, and splashes |
| `gulls.js` | The giant seagulls |
| `snow.js` | The snowy mountain: its rock, snow and ice, and what is around it |
| `ice-sheets.js` | The long sheets of ice on the snowy mountain, climbed like the vines |
| `boots.js` | The snow boots, for the snowy mountain |
| `ice-spikes.js` | The clusters of sharp ice on the snowy mountain |
| `ice-block.js` | The ice block around you when you have no warmth left |
| `campfire.js` | The igloos with campfires, and how warm you are |
| `ice-picks.js` | The ice picks on the snowy mountain |
| `leopard.js` | The snow leopard |
| `steady.js` | Draws everything simpler on a computer or phone where the picture crashed |
| `boosts.js` | Opening chests, and the boosts inside them |
| `power.js` | The super powers of the characters, and the button for them: Nish's rest on the wall |
| `remote.js` | Jay's super power: a game controller that calls a spaceship, whose laser makes a chest |
| `double-coins.js` | The double coins boost: the glowing star, and the "+2" at every coin |
| `diamonds.js` | The rare diamonds high up on the cliffs and the snowy mountain. How high and how rare: `diamondsFromMetres` and `diamondEvery` in `settings.js` |
| `lasso.js` | The lasso, a boost for races with friends: catching a player, the way up to them, and the rope |
| `banana.js` | The banana peel, a boost for races with friends: leaving it on a hold, and slipping on it |
| `parachute.js` | The parachute boost: the backpack, and the way down to the platform below |
| `goats.js` | The mountain goats |
| `goat-push.js` | Knocking a goat off its rock |
| `coin-burst.js` | The coins that jump out where a goat or a seagull was |
| `tree.js` | Where holds, branches, platforms, chests, coins and energy bars go |
| `climber.js` | The climber's body and how it moves |
| `chalk-bag.js` | The chalk bags, their designs, and how they hang and swing |
| `walk.js` | How climbers walk around a platform. Based on [three-procedural-locomotion](https://github.com/PabloMesquida/three-procedural-locomotion) (MIT, see `walk-LICENSE.txt`) |
| `shadows.js` | The soft shadows where the climber is close to the tree, the wall or the ground |
| `quake.js` | The ground shaking when a fat climber lands |
| `ragdoll.js` | How climbers fall and land |
| `muscles.js` | What climbers do themselves while they fall |
| `models.js` | Shapes for bark, holds, leaves, planks, chests, coins and energy bars |
| `vines.js` | The vines: twisted stems, leaves, curly tendrils and the knots to grab |
| `world.js` | Camera, light, sky, forest, clouds and space |
| `dragon.js` | The dragon, for staying on a platform too long |
| `sound.js` | Plays the recorded sounds |
| `recordings.js` | The recordings themselves |
| `save.js` | Coins and clothes remembered in the browser |
| `save-code.js` | The save code: progress as text, to copy to another device |
| `week-result.js` | The animation on the start screen after a week is over: the player's place on the weekly leaderboard, and the prize that flies to the coins |
| `leaderboard.js`, `leaderboard.css` | The leaderboard with the best climbs on every map except the gym, and how it looks. Its first board is for this week: points for your place on every map added up, with prizes, also diamonds, (`weekPrizes` in `settings.js`) and a new start every Sunday at 18:00 UTC. On El Capitan the fastest times to the top come first, and then the highest climbs. Players click their own name on it to change it. The scores are in Supabase: see the end of `supabase/setup.sql` |
| `online.js` | Player accounts and everything else that asks Supabase: logging in with Google or by email, and a copy of the progress in the account |
| `supabase/setup.sql` | Makes the tables and rules in the Supabase project. After a change, run it there again: SQL Editor > New query > paste > Run |
| `.github/workflows/keep-awake.yml` | Asks the database something three times a day, because Supabase pauses free projects after a week without use |
| `share.js` | The share button on the start screen: copies the address of the game |
| `style.css`, `index.html` | Buttons, menus and words |
| `title.webp` | The stone "Dyno Dash" name on the start screen |
| `shapes.js`, `textures.js`, `map-pictures.js`, `three.js` | Helpers. You will rarely need to change these. |

## Licence

Copyright (c) 2026 Alice Keers and [StellaK521](https://github.com/StellaK521). The game is shared under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). In short (the licence itself is what counts):

- **You may** play it, fork it, change it and share your version, for anything noncommercial: for yourself, for fun, for study, or at a school or a charity
- **You must** pass on the licence and its "Required Notice" lines with every copy
- **You need our permission first** for any commercial use, such as selling the game, putting ads or paid extras in it, or using parts of it in a paid product. Ask by [opening an issue](https://github.com/StellaK521/climbing-game/issues), and wait for a yes in writing from both of us
- There is no warranty: you use it at your own risk

If you publish your own version:

- Give it another name and title picture, so that nobody takes it for ours. The licence gives no trademark rights in the name "Dyno Dash"
- Use your own online services. In `settings.js`, change or empty `partyRelay`, the `url` and `key` under `online`, and `feedbackKey`: they belong to our game

Parts made by other people, such as Three.js, keep their own licences: see [THIRD-PARTY.md](THIRD-PARTY.md). To help with the game, see [CONTRIBUTING.md](CONTRIBUTING.md).

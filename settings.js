// The numbers that decide how the game feels.
// This is the easiest file to play with: change a number, save, refresh the page.

const SETTINGS = {
  finishMetres: 0,         // 0 = the tree never ends; a number puts a finish platform there
  raceMetres: 100,         // races: how high the finish line is
  raceLastSeconds: 30,     // races: seconds the others get once the first is through the finish line
  partyRelay: "wss://dyno-dash.dynodash-game.workers.dev",   // our own relay (see relay/README.md), for when browsers cannot connect directly: null is no relay
  partyServer: null,       // the PeerJS server that introduces players to each other: null is the free public one, or { host, port, path }
  raceLieSeconds: 1,          // races: seconds she lies on the platform after a fall, before she gets up
  startMetres: 0,          // start higher to test the clouds (200) or space (420)
  hardMetres: 500,         // the climb gets harder up to here

  // Strength (0 to 100). Less strength means less time on each hold, and with none left you fall.
  holdSecondsStrong: 9,    // time on a hold with full strength
  holdSecondsWeak: 3,      // time on a hold with almost no strength left
  timeShrinkMetres: 300,   // the higher you are, the less time you get: half as much at this height
  holdSecondsLeast: 1.5,   // but never less than this
  reachCost: 2.7,          // strength used by a reach
  dynoCost: 22,            // strength used by a dyno
  crackCost: 3,            // strength used by each hand in a crack, for one metre
  crackSpeed: 0.42,        // seconds for each hand in a crack
  cracksPerSection: 6,     // cracks between two ledges, all around the cliff
  mantleSeconds: 1.5,      // how long it takes to climb onto a platform: pull up, push down, a foot up, and stand
  stepDownSeconds: 0.75,   // and to step down onto a platform from a hold above it
  pressSeconds: 1.8,       // and over a branch, a rock or a block of ice that juts out
  swipeSign: 2.5,          // on a phone she waits there for a swipe up. The words "SWIPE UP" come when her hands slip off in this many seconds
  swipeSignMaps: ["tree", "gym"],   // and only on these maps. Whoever climbs the others knows it by then
  jutsOnTheWay: 0.8,       // how often there is one of those on the way up between two platforms (0.8 = 8 times in 10)
  jutsAround: 1,           // and how often there is one more somewhere else around the tree or the cliff (1 = always)
  heightCost: 0.5,         // how much more moves cost at hardMetres (0.5 = 50% more)
  restPerSecond: 12,       // strength that comes back each second on a platform, the same for every climber
  // A strong climber gets tired on the way up, and only a rest on a platform helps. This starts
  // after chubby and is complete at ripped, so fat and chubby climbers do not feel it.
  tiredPerMetre: 0.03,     // every metre since the last rest makes moves cost this much more (0.03 = 3%)
  tiredRestSeconds: 4,     // seconds on a platform until that is gone
  weakWarning: 0.2,        // the sides glow red when this much of the bar is left (0.2 = a fifth)
  emptyBar: 0.03,          // the bar counts as empty when this much of it is left

  // Energy bars lie on some holds. Grab the hold to eat the bar.
  snackEnergy: 35,         // strength you get back from one
  snackEnergyRipped: 22,   // the same for a ripped climber: big muscles need more than a snack
  snackEvery: 9,           // metres between them, more or less
  snackAbovePlatform: 8,   // no bars this many metres above a platform or the ground: she has just rested there
  snackBelowPlatform: 2.5, // and none this many metres below one, because she is about to rest

  // Moves (40 = 1 metre)
  sameSideReach: 20,       // a hold this far to the left or right is taken with the hand on that side
  reachDistance: 97,       // up to here a move is a reach, past it a dyno
  dynoDistance: 165,       // the farthest dyno when you start out fat
  smallDynoDistance: 165,  // the farthest dyno to a small hold or a vine: everything this close can be grabbed
  dynoNotFat: 70,          // from chubby on, dynos go this much farther
  fallSpeed: 1500,         // the fastest she can fall
  dynoSwing: 1,            // how much she swings after a dyno (0 = not at all)

  walkSpeed: 160,          // how fast she walks around a platform

  // The aim line. Farther targets make it swing wider and faster.
  aimExtendSeconds: 0.28,  // time for the line to get to the target
  aimSwing: 9,             // swing width for the closest target
  aimSwingPerUnit: 0.235,  // extra swing width for extra distance
  aimSpeed: 4.1,           // swing speed for the closest target
  aimSpeedPerUnit: 0.0175, // extra swing speed for extra distance
  // Aiming on a phone. false: tap a hold, and the line finds it by itself. "slide": tap a hold, and move the line there with your thumb.
  // "stick": the round button is a joystick, push it towards a hold to pick it and the line goes there. Being tried out: see try/
  steer: false,
  steerSway: 0.5,         // then you move the end of the line yourself, and it sways this much of the swing width while you do. Higher is harder
  steerSpeed: 0.8,        // and how fast it sways, compared with the line on a computer
  aimForgive: 0.06,        // letting go this many seconds after green still counts

  // The dragon comes if you stay on a platform too long
  platformSeconds: 16,     // seconds you can stay on one platform
  dragonWarning: 2,        // seconds you can see it diving
  dragonCarry: 1.5,        // seconds it carries you before it drops you

  freeMaps: true,          // true = every map is free to climb for now; false = maps have to be bought

  // The goats on the cliff
  goatsFromMetres: 9,      // none below this
  goatsLow: 1,             // how many there are beside the way up between two ledges, near the ground. There are three times as many on the other sides
  goatsHigh: 2,            // and how many at hardMetres and above
  goatSeconds: 0.8,        // seconds a goat needs to turn around and kick you off

  // The giant seagulls on the sea cliff
  gullsFromMetres: 8,      // none below this
  powerSeconds: 3,         // how long Nish rests, see power.js
  powerStrength: 0.5,      // how much of a full bar comes back in that time
  powerEvery: 30,          // seconds until a character can use a super power, at the start of a climb and after every time
  gullEvery: 14,           // seconds of hanging on holds between them, more or less
  gullSeconds: 2.6,        // seconds until one reaches you, near the water
  gullSecondsLeast: 1.8,   // and at 200 metres
  gullCoins: 5,            // what you get for hitting one

  // Accounts and leaderboards, with Supabase (see online.js). Without a url and a key the game works as before, in the browser only.
  // Both are in the Supabase project under Connect. Only the publishable key may go here: never a secret or service_role key.
  online: {
    url: "https://tnhtbtjnfgtbaysikpee.supabase.co",
    key: "sb_publishable_eXrSKZV6k8hbkfn2TKORaA_ucZiPXoO",
    google: false,         // true = players can log in with Google, once that is set up in Supabase
    email: true,           // true = players can log in with a code sent to their email address, once Supabase has a mailbox to send from
  },

  // The board of the week, for all maps together: what the first, second and third win when the week is over. The points and the day are in
  // supabase/setup.sql. Diamonds are kept beside the coins.
  weekPrizes: [{ diamonds: 10 }, { coins: 100 }, { coins: 50 }],

  // The Feedback button, under the cog on the start screen (see feedback.js). Web3Forms (web3forms.com, free up to 250 messages a month) sends what players
  // write to the email address that this key was made for. The key can only send to that address, so it may be public.
  // Without a key there is no button.
  feedbackKey: "57122ac4-e9c2-402a-b046-a8df4d0562c5",

  // Warmth on the snowy mountain. Without any left you freeze, and fall.
  warmthSeconds: 70,       // seconds until all the warmth is gone, at the bottom
  warmthSecondsHigh: 80,   // and at hardMetres, where it is farther to the next igloo
  warmthLow: 35,           // below this much (0 to 100) the sides of the screen pulse blue
  warmthPerSecond: 26,     // how much of it (0 to 100) comes back each second beside an igloo

  // Metres between resting platforms, at the bottom and at hardMetres
  platformGapStart: 24,
  platformGapEnd: 42,

  chestChance: 0.6,        // how often there is a chest on a platform (0 to 1)
  raceChests: 2,           // races: how many chests every platform has
  raceBranchChests: 1,     // races: how often there is a chest on a thick branch too (0 to 1)

  // Diamonds, on the maps with "diamonds" in maps.js. See diamonds.js
  diamondsFromMetres: 100, // none below this
  diamondEvery: 200,       // metres between them above that, more or less

  // Boosts, from the chests. Where there are four numbers, the first is what everyone starts with, and every
  // two upgrades of that boost get the next one. In races everyone has the first, but the last for the trampoline.
  chalkSeconds: [5, 10, 15, 20],    // chalk: how long it lasts. It only runs while she is climbing
  chalkGrip: 2,            // chalk: holds last this many times as long, and moves cost no strength
  magnetSeconds: [5, 15, 25, 40],   // magnet: how long it lasts. It only runs while she is climbing
  magnetMetres: 5,         // magnet: how far away it pulls coins from
  boostSlots: 3,           // how many boosts can be equipped at a time. Only those turn up in chests
  parachuteSeconds: [10, 20, 30, 45],   // parachute: how long the backpack stays on her back. It only runs while she is climbing
  parachutePrice: 600,                  // and what it costs to get this boost in the shop
  doubleSeconds: [10, 20, 30, 45],      // double coins: how long every coin counts for two. It only runs while she is climbing
  doublePrice: 600,                     // and what it costs in the shop
  trampolineMetres: [10, 14, 18, 22],   // trampoline: how high it throws you (10 is about five holds). The next platform is 24 or more up, and she cannot go through it
  boostPrices: [20, 60, 300, 540, 1200, 1500],   // what the six upgrades of a boost cost, the same for each boost
  upgradesPerBoostLevel: 2,

  lassoMetres: 30,         // lasso (only in races): how far away the player above her can be
  lassoStrength: 0.4,      // and how much of a full bar she has at least when it has pulled her up

  ladderChance: 0.6,       // how often there is a ladder between two platforms (0 to 1)
  ladderSpeed: 0.24,       // seconds for each rung

  // El Capitan. Here the grade of each pitch says how hard it is, and not the height: see cap.js
  capHoldLeast: 0.42,      // on the hardest pitch a hold lasts only this part of the time
  capCost: 0.6,            // and moves cost this much more there (0.6 = 60%)
  capCrackCost: 0.6,       // a hand in a crack costs this part of crackCost, because the cracks are long
  capTopCoins: 200,        // the coins in the chest on the top, see summit.js. There are none on the way
  capSnackEvery: 12,       // metres between energy bars
  capRoofSeconds: 1.8,       // how long she hangs under the big roof before she gets over it
  capRest: 15,             // metres between places to rest, more or less
  capDynos: 0.9,           // how many stretches need a dyno (0 = none)
  capLine: 2,           // how much faster the aim line swings than on the other maps, on the easiest pitch
  capLineHard: 2.7,       // and on the hardest

  // Upgrades. Chalk and shoes take 5 small steps to get to the next big level. Strength has six tiers, and every two open a new build.
  stepsPerLevel: 5,
  tiersPerBuild: 2,
  chalkPerStep: 0.022,     // chalk: moves cost 2.2% less strength
  barefootGrip: 0.55,      // without shoes you only get about half the time on each hold
  shoesPerPair: 0.16,      // shoes: every pair after the first holds on 16% longer. The steps before it add a fifth of that each
  strengthPerTier: 12.5,   // strength: 12.5 more strength
  dynoPerTier: 15,         // strength: dynos reach this much farther
  // What one step costs, for each big level: a pair of shoes, or a chalk level
  stepPrices: {
    chalk: [10, 80, 150, 240, 360],
    shoes: [10, 80, 180, 360],       // the first step gets the first pair, and 10, 15 and 20 steps the next ones
  },
  strengthPrices: [20, 60, 300, 540, 1200, 1500],   // one for each tier: the 2nd opens chubby, the 4th fit and the 6th ripped
  // A present for everyone who plays, once: { name: "summer", coins: 100 }, or null for none.
  // Each present needs its own name, because who already has that name gets nothing. "december-2026" was 400 coins, and "december-26-2026" was 500.
  gift: null,
};

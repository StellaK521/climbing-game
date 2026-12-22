// The numbers that decide how the game feels.
// This is the easiest file to play with: change a number, save, refresh the page.

const SETTINGS = {
  finishMetres: 0,         // 0 = the tree never ends; a number puts a finish platform there
  startMetres: 0,          // start higher to test the clouds (200) or space (420)
  hardMetres: 500,         // the climb gets harder up to here, then grip time keeps shrinking

  // Strength (0 to 100). Less strength means less time on each hold.
  holdSecondsStrong: 8,    // time on a hold with full strength
  holdSecondsWeak: 2.4,    // time on a hold with no strength left
  reachCost: 2.6,          // strength used by a simple reach
  dynoCost: 4.5,           // strength used by a dyno
  missCost: 8,             // extra strength lost by missing the target
  heightCost: 0.5,         // how much more moves cost at hardMetres (0.5 = 50% more)
  restPerSecond: 13,       // strength that comes back each second on a platform

  // Moves (40 = 1 metre)
  reachDistance: 125,      // up to here a move is a reach, past it a dyno
  dynoDistance: 235,       // the farthest dyno

  // The aim line. Farther targets make it swing wider and faster.
  aimExtendSeconds: 0.3,   // time for the line to get to the target
  aimSwing: 8,             // swing width for the closest target
  aimSwingPerPixel: 0.24,  // extra swing width for extra distance
  aimSpeed: 2.1,           // swing speed for the closest target
  aimSpeedPerPixel: 0.0105,// extra swing speed for extra distance

  // The eagle (seconds on one platform)
  eagleWarning: 5,
  eagleStrike: 8.5,

  // Metres between resting platforms, at the bottom and at hardMetres
  platformGapStart: 28,
  platformGapEnd: 46,
};

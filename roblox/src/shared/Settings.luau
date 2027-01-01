-- The numbers that decide how the game feels. This is the easiest file to play with.
-- They come from settings.js in the browser game. Distances are in studs here.

return {
	studsPerMetre = 1.2,
	trunkRadius = 10,

	-- Strength (0 to 100). With less strength you get less time on each hold, and with none left you fall
	maxStrength = 75,
	holdSecondsStrong = 9, -- time on a hold with a strength of 100
	holdSecondsWeak = 3, -- time on a hold with almost no strength left
	holdSecondsLeast = 1.5, -- but never less than this
	timeShrinkMetres = 300, -- at this height you get half the time
	reachCost = 2.7, -- strength used by a reach
	dynoCost = 22, -- strength used by a dyno
	hardMetres = 500, -- the climb gets harder up to here
	heightCost = 0.5, -- moves cost this much more there (0.5 = 50%)
	restPerSecond = 12, -- strength that comes back each second on a platform
	emptyBar = 0.03, -- the bar counts as empty when this much of it is left
	weakWarning = 0.2, -- the sides glow red when this much of it is left

	-- Energy bars
	snackEnergy = 35,
	snackEveryMetres = 9,

	-- Moves
	reachDistance = 2.9, -- up to here a move is a reach, past it a dyno
	dynoDistance = 5, -- the farthest dyno to a small hold or a vine
	bigDynoDistance = 7, -- and to a big hold or a branch
	handsAboveFloor = 4.5, -- where you reach from when you stand on a platform
	nearTrunk = 5, -- how close to the trunk you must stand to start climbing

	-- The aim line. Farther targets make it swing wider and faster
	aimExtendSeconds = 0.28,
	aimSwing = 0.27,
	aimSwingPerStud = 0.235,
	aimSpeed = 4.1,
	aimSpeedPerStud = 0.58,
	aimForgive = 0.06, -- letting go this many seconds after green still counts

	-- Metres between two platforms: at the bottom, and at hardMetres
	platformGapStart = 24,
	platformGapEnd = 42,
	platformWidth = 7,

	-- The sky, in metres
	cloudMetres = 200,
	spaceMetres = 420,
}

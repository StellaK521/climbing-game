-- The numbers that decide how the game feels. This is the easiest file to play with.
-- They come from settings.js in the browser game. Distances are in studs here.

return {
	studsPerMetre = 1.2,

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
	ledgeWidth = 5,

	-- El Capitan. The grade of each pitch says how hard it is
	capHoldLeast = 0.5, -- on the hardest pitch a hold lasts only this part of the time
	capCost = 0.6, -- and moves cost this much more there
	capLine = 1.6, -- how much faster the aim line is, on the easiest pitch
	capLineHard = 2.2, -- and on the hardest

	-- Goats: stop the arrow on the red to knock one off
	goatsFromMetres = 9,
	goatSeconds = 0.75, -- the arrow goes from one side to the other in this time
	goatRed = 0.13, -- how big the red part is
	goatPasses = 4, -- the goat kicks after the arrow has gone across this many times
	goatCoins = 5,

	-- Seagulls
	gullsFromMetres = 8,
	gullEvery = 14, -- seconds of hanging between them
	gullSeconds = 2.6, -- seconds until one reaches you
	gullSecondsLeast = 1.8, -- and at 200 metres
	gullCoins = 5,

	-- The cold on the snowy mountain
	warmSeconds = 80, -- seconds from warm to frozen
	warmAgainSeconds = 4, -- beside a campfire

	-- What upgrades do. Prices are in Catalog
	chalkPerStep = 0.022, -- moves cost this much less, for each step
	shoesPerStep = 0.04, -- holds last this much longer, for each step
	strengthPerTier = 12.5, -- a bigger strength bar
	dynoPerTier = 0.4, -- and dynos to big holds go this many studs further
	restPerTier = 2.5, -- and you rest faster

	-- The sky, in metres
	cloudMetres = 200,
	spaceMetres = 420,
}

-- The maps, and where each one stands in the world. Every map is something round that is climbed on the outside.
-- "ledges" maps have pieces of rock to stand on. The others have platforms that go all the way around.

local rgb = Color3.fromRGB

local Map = {}
Map.__index = Map

-- A place on the wall: an angle around it, a height, and how far from the middle
function Map:place(a: number, h: number, rad: number): Vector3
	return Vector3.new(self.x + math.sin(a) * rad, h, math.cos(a) * rad)
end
-- From the middle of the map to a spot, without the height
function Map:flat(spot: Vector3): Vector3
	return Vector3.new(spot.X - self.x, 0, spot.Z)
end
function Map:angle(spot: Vector3): number
	return math.atan2(spot.X - self.x, spot.Z)
end
-- The middle of the map, at this height
function Map:middle(h: number): Vector3 return Vector3.new(self.x, h, 0) end
-- The same spot, but this far out from the wall
function Map:onWall(spot: Vector3, out: number): Vector3
	local flat = self:flat(spot)
	return self:middle(spot.Y) + (if flat.Magnitude > 0.01 then flat.Unit else Vector3.zAxis) * (self.radius + out)
end

-- El Capitan follows Freerider: the pitches, how high each one ends in metres, and how hard it is from 0 to 1
local FREERIDER = {
	{ "Freeblast", 42, 0.35 }, { "Freeblast roof", 75, 0.5 }, { "First slab", 105, 0.55 }, { "Second slab", 140, 0.5 }, { "Half Dollar", 192, 0.3 },
	{ "Mammoth Terraces", 240, 0.05 }, { "Heart Ledges", 270, 0.35 }, { "Lung Ledge", 290, 0 }, { "Hollow Flake", 335, 0.5 }, { "The chimney", 370, 0.25 },
	{ "Smooth cracks", 400, 0.25 }, { "Monster Offwidth", 467, 0.5 }, { "El Cap Spire", 487, 0.1 }, { "The long crack", 525, 0.5 }, { "Boulder Problem", 545, 1 },
	{ "The Sewer", 585, 0.4 }, { "Sous le Toit", 628, 0.6 }, { "Enduro Corner", 665, 0.75 }, { "Upper Enduro Corner", 719, 0.85 }, { "Hand cracks", 755, 0.65 },
	{ "Scott Burke", 806, 0.55 }, { "Thin hands", 833, 0.4 }, { "Last hard moves", 862, 0.1 }, { "To the summit", 900, 0 },
}

local LIST = {
	{ id = "gym", name = "Training gym", radius = 10, x = 3000, coins = false, backToLedge = true, colour = rgb(86, 170, 255),
		words = "A place to practise. A fall takes you back to the last platform. No coins here." },
	{ id = "tree", name = "Giant tree", radius = 10, x = 6000, coins = true, vine = true, branches = true, colour = rgb(96, 190, 80),
		words = "One giant tree. No top." },
	{ id = "cliff", name = "Goat cliff", radius = 16, x = 9000, coins = true, vine = true, ledges = true, goats = true, colour = rgb(214, 168, 104),
		words = "Mind the goats! Stop the arrow on the red, or they kick you off." },
	{ id = "sea", name = "Shark cliff", radius = 16, x = 12000, coins = true, ledges = true, gulls = true, colour = rgb(40, 120, 200),
		words = "A cliff in the sea. Click the seagulls in time, and do not fall: there is a shark." },
	{ id = "snow", name = "Snowy mountain", radius = 16, x = 15000, coins = true, vine = true, ledges = true, cold = true, threes = 10, colour = rgb(190, 232, 255),
		words = "Stay warm! Igloos have a campfire. Glowing coins are worth 3." },
	{ id = "cap", name = "El Capitan", radius = 60, x = 18000, coins = false, ledges = true, pitches = FREERIDER, topCoins = 200, colour = rgb(240, 196, 150),
		words = "900 metres and very hard. Reach the top for 200 coins." },
}

-- The lower part of the tower in the middle of the lobby, where the tutorial is. It has no doorway
local TUTORIAL = { id = "tutorial", name = "Tutorial", radius = 8, x = 0, coins = false, backToLedge = true, practice = true, gaps = { 16, 13 }, colour = rgb(86, 170, 255), words = "" }

local Maps = { list = LIST, byId = { tutorial = setmetatable(TUTORIAL, Map) } }
for _, map in LIST do
	setmetatable(map, Map)
	Maps.byId[map.id] = map
end

-- Is this coin one of the glowing ones that are worth 3?
function Maps.coinWorth(map, id: number): number
	return if map.threes and id % map.threes == 5 then 3 else 1
end

return Maps

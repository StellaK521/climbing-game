-- The animals, made of parts: goats, seagulls, the great white shark and the snow leopard.
-- Each one looks along -Z, and its place is between its feet (or in its middle, for the gull and the shark).

local rgb = Color3.fromRGB
local Ball, Cylinder = Enum.PartType.Ball, Enum.PartType.Cylinder

local Creature = {}
Creature.__index = Creature

-- pieces: { size, CFrame, colour, other properties }
local function make(parent, at: CFrame, pieces)
	local model = Instance.new("Model")
	local self = setmetatable({ model = model, pieces = {}, at = at }, Creature)
	for _, piece in pieces do
		local p = Instance.new("Part")
		p.Anchored = true
		p.CanCollide = false
		p.CanQuery = false
		p.CanTouch = false
		p.TopSurface = Enum.SurfaceType.Smooth
		p.BottomSurface = Enum.SurfaceType.Smooth
		p.Size, p.Color = piece[1], piece[3]
		local group
		for name, value in piece[4] or {} do
			if name == "group" then group = value elseif name == "round" then
				-- An egg shape of any size
				local mesh = Instance.new("SpecialMesh")
				mesh.MeshType = Enum.MeshType.Sphere
				mesh.Parent = p
			else (p :: any)[name] = value end
		end
		p.CFrame = at * piece[2]
		p.Parent = model
		table.insert(self.pieces, { part = p, offset = piece[2], group = group })
	end
	model.Parent = parent
	return self
end

-- Moves the animal. "turns" can turn groups of pieces, such as wings: { wing = function(offset) return offset end }
function Creature:move(at: CFrame, turns)
	self.at = at
	for _, piece in self.pieces do
		local turn = turns and piece.group and turns[piece.group]
		piece.part.CFrame = at * (if turn then turn(piece.offset) else piece.offset)
	end
end
function Creature:destroy() self.model:Destroy() end

local function at(x, y, z) return CFrame.new(x, y, z) end
local function V(x, y, z) return Vector3.new(x, y, z) end
local function egg(more) local props = more or {} props.round = true return props end

local Creatures = {}

function Creatures.goat(parent, where: CFrame)
	local wool, dark = rgb(244, 240, 230), rgb(70, 62, 56)
	local pieces = {
		{ V(1.15, 1.25, 2), at(0, 1.45, 0), wool, egg() },
		{ V(0.95, 1.1, 1.1), at(0, 1.65, -0.6), wool, egg() },
		{ V(0.6, 0.7, 0.95), at(0, 2.3, -1.15) * CFrame.Angles(-0.35, 0, 0), wool, egg() },
		{ V(0.3, 0.55, 0.3), at(0, 1.9, -1.3), wool, egg() }, -- beard
		{ V(0.3, 0.3, 0.4), at(0, 1.85, 1), wool, egg() }, -- tail
	}
	for _, x in { -1, 1 } do
		table.insert(pieces, { V(0.13, 0.13, 0.13), at(x * 0.26, 2.42, -1.35), rgb(20, 18, 16), { Shape = Ball } })
		table.insert(pieces, { V(0.42, 0.12, 0.22), at(x * 0.42, 2.4, -0.95) * CFrame.Angles(0, 0, x * -0.3), wool })
		for i = 0, 2 do table.insert(pieces, { V(0.16, 0.42, 0.16), at(x * (0.15 + i * 0.03), 2.75 + i * 0.26, -0.95 + i * i * 0.13) * CFrame.Angles(0.35 * i, 0, 0), dark }) end
		for _, z in { -0.6, 0.65 } do
			table.insert(pieces, { V(0.26, 1, 0.28), at(x * 0.34, 0.6, z), wool, { group = if z > 0 then "back" else nil } })
			table.insert(pieces, { V(0.28, 0.2, 0.32), at(x * 0.34, 0.1, z), dark, { group = if z > 0 then "back" else nil } })
		end
	end
	return make(parent, where, pieces)
end

function Creatures.gull(parent, where: CFrame)
	local white, grey, tip = rgb(250, 250, 250), rgb(176, 184, 194), rgb(40, 42, 48)
	local pieces = {
		{ V(1.2, 1.15, 3), at(0, 0, 0), white, egg() },
		{ V(0.85, 0.85, 1), at(0, 0.45, -1.6), white, egg() },
		{ V(0.24, 0.26, 0.9), at(0, 0.35, -2.3), rgb(250, 180, 40) },
		{ V(1.1, 0.12, 1.1), at(0, 0.05, 1.7), white },
	}
	for _, x in { -1, 1 } do
		table.insert(pieces, { V(0.16, 0.16, 0.16), at(x * 0.36, 0.6, -1.85), rgb(20, 18, 16), { Shape = Ball } })
		table.insert(pieces, { V(2.2, 0.16, 1.2), at(x * 1.5, 0.25, -0.1), grey, { group = if x < 0 then "left" else "right" } })
		table.insert(pieces, { V(1.9, 0.14, 0.9), at(x * 3.4, 0.25, 0.15), grey, { group = if x < 0 then "left" else "right" } })
		table.insert(pieces, { V(0.7, 0.13, 0.7), at(x * 4.6, 0.25, 0.3), tip, { group = if x < 0 then "left" else "right" } })
	end
	return make(parent, where, pieces)
end

-- How the wings of a gull are turned when they beat
function Creatures.beat(now: number)
	local up = math.sin(now * 13) * 0.55
	return {
		left = function(offset) return CFrame.Angles(0, 0, -up) * offset end,
		right = function(offset) return CFrame.Angles(0, 0, up) * offset end,
	}
end

function Creatures.shark(parent, where: CFrame)
	local grey, white, mouth = rgb(92, 104, 118), rgb(236, 238, 240), rgb(120, 24, 30)
	local pieces = {
		{ V(7, 6.4, 20), at(0, 0, 2), grey, egg() },
		{ V(6.4, 5.4, 18), at(0, -0.9, 1.6), white, egg() },
		{ V(2, 2.4, 8), at(0, 0.3, 12), grey, egg() },
		{ V(0.5, 6.4, 2.6), at(0, 1, 15.6) * CFrame.Angles(0.35, 0, 0), grey },
		{ V(0.6, 4.4, 3.6), at(0, 4, 1.6) * CFrame.Angles(0.5, 0, 0), grey },
		-- The open mouth
		{ V(5.2, 1.6, 5.4), at(0, 1.9, -7.4) * CFrame.Angles(0.35, 0, 0), grey, egg({ group = "upper" }) },
		{ V(4.6, 1.2, 4.6), at(0, -2.3, -6.6) * CFrame.Angles(-0.45, 0, 0), white, egg({ group = "lower" }) },
		{ V(4.6, 4.2, 3.4), at(0, -0.1, -5.9), mouth, egg() },
	}
	for _, x in { -1, 1 } do
		table.insert(pieces, { V(5, 0.5, 2.6), at(x * 4.8, -1.3, 0.6) * CFrame.Angles(0, x * -0.5, x * -0.3), grey })
		table.insert(pieces, { V(0.6, 0.6, 0.6), at(x * 2.5, 1.5, -5.4), rgb(10, 10, 12), { Shape = Ball } })
	end
	for i = 0, 10 do -- teeth
		local a = (i / 10 - 0.5) * 2.5
		table.insert(pieces, { V(0.42, 0.95, 0.24), at(math.sin(a) * 2.1, 1.05, -7.3 - math.cos(a) * 1.7), white, { group = "upper" } })
		table.insert(pieces, { V(0.38, 0.85, 0.24), at(math.sin(a) * 1.85, -1.6, -6.6 - math.cos(a) * 1.5), white, { group = "lower" } })
	end
	return make(parent, where, pieces)
end

-- How far the mouth of the shark is open, from 0 to 1
function Creatures.bite(open: number)
	return {
		upper = function(offset) return at(0, 0, -4) * CFrame.Angles(open * 0.4 - 0.25, 0, 0) * at(0, 0, 4) * offset end,
		lower = function(offset) return at(0, 0, -4) * CFrame.Angles(-open * 0.6 + 0.3, 0, 0) * at(0, 0, 4) * offset end,
	}
end

function Creatures.leopard(parent, where: CFrame)
	local fur, white, spot = rgb(206, 206, 200), rgb(244, 244, 240), rgb(70, 68, 70)
	local pieces = {
		{ V(1.7, 1.8, 4.2), at(0, 2.2, 0.2), fur, egg() },
		{ V(1.4, 1.2, 3.6), at(0, 1.8, 0.1), white, egg() },
		{ V(1.4, 1.35, 1.45), at(0, 2.9, -2.3), fur, egg() },
		{ V(0.8, 0.6, 0.7), at(0, 2.65, -3), white, egg() },
		{ V(0.26, 0.18, 0.16), at(0, 2.85, -3.35), rgb(190, 110, 110) },
	}
	for _, x in { -1, 1 } do
		table.insert(pieces, { V(0.4, 0.45, 0.25), at(x * 0.48, 3.5, -2.1), fur, egg() })
		table.insert(pieces, { V(0.22, 0.22, 0.16), at(x * 0.34, 3.05, -2.95), rgb(130, 190, 140), { Shape = Ball } })
		for _, z in { -1.2, 1.4 } do table.insert(pieces, { V(0.6, 1.9, 0.65), at(x * 0.55, 0.95, z), fur, { group = if (x > 0) == (z > 0) then "one" else "two" } }) end
	end
	for i = 1, 4 do table.insert(pieces, { V(0.5, 0.5, 1.1), at(0, 2.3 + i * i * 0.1, 1.8 + i * 0.85), if i % 2 == 0 then spot else fur, egg() }) end
	for i = 1, 16 do
		local turn = (i % 4 - 1.5) * 0.62
		table.insert(pieces, { V(0.34, 0.14, 0.4), at(0, 2.2, -1.5 + math.floor(i / 4) * 0.85) * CFrame.Angles(0, 0, turn) * at(0, 0.86, 0), spot, egg() })
	end
	return make(parent, where, pieces)
end

-- Running legs
function Creatures.run(now: number)
	local swing = math.sin(now * 16) * 0.6
	local function leg(turn) return function(offset) return offset * at(0, 0.9, 0) * CFrame.Angles(turn, 0, 0) * at(0, -0.9, 0) end end
	return { one = leg(swing), two = leg(-swing) }
end

return Creatures

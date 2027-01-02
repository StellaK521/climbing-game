-- Makes the parts of a map from its plan: bark or rock, holds, platforms and ledges, branches, vines and coins.
-- Each player's computer makes its own, and only the piece near the climber exists.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Maps = require(ReplicatedStorage.Shared.Maps)
local Settings = require(ReplicatedStorage.Shared.Settings)
local TreePlan = require(ReplicatedStorage.Shared.TreePlan)
local Creatures = require(script.Parent.Creatures)

local TAU = math.pi * 2
local rgb = Color3.fromRGB
local Material = Enum.Material

local map, R -- set by use()
local TreeModel: any
local folder = Instance.new("Folder")
folder.Name = "Tree"
folder.Parent = workspace

local function place(a: number, h: number, rad: number): Vector3 return map:place(a, h, rad) end

local function part(parent, props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.CanQuery = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.CollisionGroup = "Tree"
	for name, value in props do (p :: any)[name] = value end
	p.Parent = parent
	return p
end

-- Something on the wall: x goes to the right, y up, and z away from the wall
local function onWall(a: number, h: number, out: number): CFrame
	return CFrame.new(place(a, h, R + out)) * CFrame.Angles(0, a, 0)
end

-- A round stick between two places
local function stick(parent, from: Vector3, to: Vector3, thick: number, props)
	local p = part(parent, props)
	p.Shape = Enum.PartType.Cylinder
	p.Size = Vector3.new((to - from).Magnitude + thick * 0.3, thick, thick)
	p.CFrame = CFrame.lookAt((from + to) / 2, to) * CFrame.Angles(0, math.pi / 2, 0)
	return p
end

local BARK = { rgb(104, 76, 52), rgb(90, 64, 43), rgb(118, 88, 61) }
local LEAVES = { rgb(70, 118, 46), rgb(92, 142, 56), rgb(56, 98, 42) }

-- What the wall and the holds of each map look like
local LOOK = {
	tree = { material = Material.Wood, colours = BARK, core = BARK[2], hold = rgb(196, 150, 98), big = rgb(214, 164, 104), dark = rgb(178, 130, 82), holdMaterial = Material.WoodPlanks },
	gym = { material = Material.SmoothPlastic, colours = { rgb(232, 226, 214), rgb(222, 214, 200), rgb(214, 220, 226) }, core = rgb(190, 184, 174), holdMaterial = Material.SmoothPlastic,
		rainbow = { rgb(238, 74, 66), rgb(64, 140, 240), rgb(250, 196, 40), rgb(78, 190, 90), rgb(240, 112, 196), rgb(150, 96, 226) } },
	cliff = { material = Material.Slate, colours = { rgb(164, 146, 126), rgb(148, 134, 118), rgb(180, 162, 138), rgb(138, 128, 118) }, core = rgb(132, 120, 106), hold = rgb(226, 204, 168), big = rgb(238, 212, 170), dark = rgb(206, 180, 144), holdMaterial = Material.Sandstone },
	sea = { material = Material.Slate, colours = { rgb(104, 98, 98), rgb(86, 84, 90), rgb(124, 112, 102), rgb(96, 92, 88) }, core = rgb(76, 74, 78), hold = rgb(190, 180, 168), big = rgb(206, 192, 172), dark = rgb(164, 154, 142), holdMaterial = Material.Rock },
	snow = { material = Material.Rock, colours = { rgb(120, 130, 144), rgb(104, 114, 130), rgb(140, 150, 162) }, core = rgb(96, 104, 118), hold = rgb(176, 226, 250), big = rgb(196, 238, 255), dark = rgb(150, 206, 240), holdMaterial = Material.Ice },
	cap = { material = Material.Granite, colours = { rgb(224, 212, 194), rgb(212, 200, 184), rgb(232, 220, 200) }, core = rgb(204, 192, 176), hold = rgb(168, 128, 92), big = rgb(150, 110, 78), dark = rgb(138, 104, 76), holdMaterial = Material.Granite },
}

LOOK.tutorial = LOOK.gym

-- ---------- The wall ----------

local function addBark(model, from, to, random, rest)
	-- Long ridges all the way around
	local AROUND = 24
	for i = 1, AROUND do
		local h = from
		while h < to do
			local long = math.min(random:NextNumber(7, 15), to - h)
			if to - h - long < 2 then long = to - h end
			local wide, deep = TAU * R / AROUND * random:NextNumber(0.85, 1.25), random:NextNumber(0.5, 0.95)
			part(model, {
				Size = Vector3.new(wide, long + 0.3, 1.4), Material = Material.Wood, Color = BARK[random:NextInteger(1, #BARK)],
				CFrame = onWall(i / AROUND * TAU, h + long / 2, deep - 1.45) * CFrame.Angles(0, random:NextNumber(-0.12, 0.12), random:NextNumber(-0.03, 0.03)),
			})
			h += long
		end
		rest()
	end
end

local function addPanels(model, from, to, random, rest)
	-- The gym: flat panels with a few big coloured shapes
	local look, AROUND = LOOK.gym, 16
	for i = 1, AROUND do
		local h = from
		while h < to do
			local long = math.min(8, to - h)
			part(model, { Size = Vector3.new(TAU * R / AROUND + 0.1, long - 0.06, 1), Material = look.material, Color = look.colours[random:NextInteger(1, 3)], CFrame = onWall(i / AROUND * TAU, h + long / 2, -0.55) })
			if random:NextNumber() < 0.16 and long > 6 then
				part(model, { Size = Vector3.new(3, 3, 0.5), Color = look.rainbow[random:NextInteger(1, 6)], Material = look.material, CFrame = onWall(i / AROUND * TAU, h + long / 2, 0) * CFrame.Angles(0, 0, math.pi / 4) })
			end
			h += long
		end
		rest()
	end
end

-- Rocks: big blocks that overlap, so that there are cracks and edges everywhere
local function addRocks(model, from, to, random, rest)
	local look, id = LOOK[map.id], map.id
	local wide = if id == "cap" then 6 else 4.4
	-- El Capitan has only one side
	local half = if id == "cap" then 0.62 else math.pi
	local count = math.floor(half * 2 * R / wide)
	local tall = if id == "sea" then 2.6 elseif id == "cap" then 8 else 5.5
	local row = 0
	local h = from
	while h < to do
		row += 1
		local long = math.min(tall * random:NextNumber(0.75, 1.3), to - h)
		if to - h - long < 1.5 then long = to - h end
		local layer = look.colours[random:NextInteger(1, #look.colours)]
		for i = 1, count do
			local a = -half + (i + (row % 2) * 0.5) / count * half * 2
			local colour = if id == "sea" then layer:Lerp(look.colours[random:NextInteger(1, #look.colours)], 0.25) else look.colours[random:NextInteger(1, #look.colours)]
			local material = look.material
			if id == "cap" then
				-- Black streaks and orange patches, which run down the wall
				local streak = math.sin(a * 41) + math.sin(a * 17 + 2) + math.sin(h * 0.02 + a * 9)
				if streak > 1.7 then colour = colour:Lerp(rgb(66, 62, 60), 0.6) elseif streak < -1.5 then colour = colour:Lerp(rgb(226, 150, 86), 0.55) end
			elseif id == "snow" and random:NextNumber() < 0.28 then
				colour, material = rgb(240, 246, 252), Material.Snow
			elseif id == "cliff" and random:NextNumber() < 0.06 then
				colour, material = rgb(116, 138, 78), Material.Grass
			end
			-- On the way up it is calm, and far to the side on El Capitan the rocks stick out more
			local wild = if id == "cap" then math.clamp(math.abs(a) * R / 14 - 0.8, 0, 3) else 0
			local out = random:NextNumber(-0.55, 0.05) + random:NextNumber(0, 1) * wild
			part(model, {
				Size = Vector3.new(wide * random:NextNumber(1.05, 1.45), long + 0.5, 3), Material = material, Color = colour,
				CFrame = onWall(a, h + long / 2, out - 1.5) * CFrame.Angles(random:NextNumber(-0.05, 0.05), random:NextNumber(-0.1, 0.1), random:NextNumber(-0.06, 0.06) * (if id == "sea" then 0.4 else 1)),
			})
			if random:NextNumber() < 0.035 and (id == "cap" or id == "cliff") and math.abs(a) * R > (if id == "cap" then 7 else 0) then -- a little bush
				part(model, { Shape = Enum.PartType.Ball, Size = Vector3.one * random:NextNumber(0.9, 1.7), Color = LEAVES[random:NextInteger(1, 3)], Material = Material.LeafyGrass, CFrame = onWall(a, h, math.max(out, 0) + 0.1) })
			end
		end
		rest()
		h += long
	end
end

-- ---------- Holds ----------

local function addHold(model, p, snacks)
	local random, look = Random.new(p.look), LOOK[map.id]
	local function ball(x, y, out, size, colour, material)
		part(model, { Shape = Enum.PartType.Ball, Size = Vector3.one * size, Color = colour, Material = material, CFrame = onWall(p.a, p.h, out) * CFrame.new(x, y, 0) * CFrame.Angles(random:NextNumber(0, 6), 0, random:NextNumber(0, 6)) })
	end
	local function block(x, y, out, wide, tall, deep, colour, material, tilt)
		part(model, { Size = Vector3.new(wide, tall, deep), Color = colour, Material = material, CFrame = onWall(p.a, p.h, out) * CFrame.new(x, y, 0) * CFrame.Angles(random:NextNumber(-0.25, 0.1), random:NextNumber(-0.25, 0.25), tilt) })
	end
	local colour = if look.rainbow then look.rainbow[p.look % #look.rainbow + 1] else nil
	local rock = map.id ~= "tree" and map.id ~= "gym" and not map.practice
	if p.goat then -- a flat rock with a goat on it
		part(model, { Size = Vector3.new(3.4, 0.7, 2.4), Color = look.big, Material = look.holdMaterial, CFrame = onWall(p.a, p.h - 0.35, 0) })
		TreeModel.goats[p] = Creatures.goat(model, onWall(p.a + 1.1 / R, p.h, 0.6) * CFrame.Angles(0, math.pi / 2, 0))
	elseif p.kind == "small" then
		if rock then
			block(0, -0.12, 0.05, random:NextNumber(1, 1.3), 0.5, 1, look.hold, look.holdMaterial, random:NextNumber(-0.3, 0.3))
		else
			ball(0, -0.1, 0, random:NextNumber(0.85, 1.05), colour or look.hold, look.holdMaterial)
			if not colour then ball(random:NextNumber(-0.35, 0.35), -0.3, -0.05, 0.7, look.dark, Material.Wood) end
		end
	elseif p.kind == "big" then
		if rock then
			block(0, -0.2, 0.1, random:NextNumber(1.9, 2.3), 0.8, 1.3, look.big, look.holdMaterial, random:NextNumber(-0.15, 0.15))
			block(0.2, -0.6, 0, 1.3, 0.6, 1, look.dark, look.holdMaterial, random:NextNumber(-0.4, 0.4))
		else
			ball(0, -0.1, 0, 1.5, colour or look.big, look.holdMaterial)
			ball(-0.6, -0.25, -0.1, 1.05, colour or look.dark, look.holdMaterial)
			ball(0.6, -0.2, -0.1, 1.15, colour or look.dark, look.holdMaterial)
		end
	elseif p.kind == "branch" then
		-- A short branch that sticks out, with some leaves at its end
		local base, tip = place(p.a, p.h - 0.7, R - 0.5), place(p.a, p.h + 0.2, R + 4)
		stick(model, base, tip, 0.9, { Color = rgb(150, 110, 74), Material = Material.Wood })
		for k = 1, 3 do
			part(model, { Shape = Enum.PartType.Ball, Size = Vector3.one * random:NextNumber(1.1, 1.7), Color = LEAVES[k], Material = Material.LeafyGrass,
				CFrame = CFrame.new(tip + Vector3.new(random:NextNumber(-0.7, 0.7), random:NextNumber(-0.3, 0.8), random:NextNumber(-0.7, 0.7))) })
		end
	elseif p.kind == "vine" and map.id ~= "snow" then
		ball(0, 0, 0.1, 0.6, rgb(178, 190, 112), Material.Wood)
	end
	if p.snack then
		local bar = part(model, { Size = Vector3.new(0.5, 1, 0.3), Color = rgb(48, 110, 210), Material = Material.SmoothPlastic, CFrame = onWall(p.a, p.h + 0.85, 0.75) * CFrame.Angles(0, 0, 0.2) })
		part(bar, { Size = Vector3.new(0.52, 0.3, 0.32), Color = rgb(235, 60, 50), Material = Material.SmoothPlastic, CFrame = bar.CFrame * CFrame.new(0, 0.1, 0) })
		part(bar, { Size = Vector3.new(0.5, 0.12, 0.34), Color = rgb(250, 250, 250), Material = Material.SmoothPlastic, CFrame = bar.CFrame * CFrame.new(0, -0.32, 0) })
		snacks[p] = bar
	end
end

-- The vine, or on the snowy mountain a long sheet of ice
local function addVine(model, section)
	local ice = map.id == "snow"
	for i = 2, #section.vine do
		local u, v = section.vine[i - 1], section.vine[i]
		if u.hidden or v.hidden then continue end
		if ice then
			part(model, { Size = Vector3.new(1.9 + math.sin(v.h) * 0.4, (v.h - u.h) * 1.25, 0.8), Color = rgb(186, 230, 250), Material = Material.Ice, Transparency = 0.1,
				CFrame = onWall((u.a + v.a) / 2, (u.h + v.h) / 2, 0.05) * CFrame.Angles(0, 0, -math.atan2((v.a - u.a) * R, v.h - u.h)) })
			continue
		end
		stick(model, place(u.a, u.h, R + 0.1), place(v.a, v.h, R + 0.1), 0.4, { Color = rgb(112, 128, 62), Material = Material.Wood })
		for side = -1, 1, 2 do
			part(model, { Size = Vector3.new(0.75, 0.12, 0.6), Color = LEAVES[i % 3 + 1], Material = Material.Grass,
				CFrame = onWall(v.a, v.h, 0.35) * CFrame.new(side * 0.55, side * 0.2, 0) * CFrame.Angles(1, 0, side * 0.5) })
		end
	end
end

-- ---------- Platforms and ledges ----------

local function wall(model, size: Vector3, at: CFrame) -- an invisible one, so that nobody walks off
	part(model, { Size = size, CanCollide = true, Transparency = 1, CastShadow = false, CFrame = at })
end

local function addPlatform(model, deck)
	local PLANKS, wide = 36, Settings.platformWidth
	local outer = R + wide
	local gym = map.id == "gym" or map.practice
	local deep, edge = TreePlan.GAP_DEEP, TreePlan.GAP / R
	local props = { CanCollide = true, CanQuery = true, Material = if gym then Material.Fabric else Material.WoodPlanks }
	local function plank(a, half, from, to, i)
		props.Color = if gym then rgb(60, 120, 214):Lerp(rgb(48, 100, 190), i % 2) else rgb(168, 122, 76):Lerp(rgb(146, 102, 62), i % 3 / 2)
		props.Size = Vector3.new(half * 2 * (R + to - (if to < wide then 0.9 else 0)) + 0.05, 0.7, to - from)
		props.CFrame = onWall(a, deck.h - 0.35 - (i % 2) * 0.03, (from + to) / 2)
		part(model, props)
	end
	-- Around the wall the planks stop at the gaps where you climb up
	table.sort(deck.hatches, function(p, q) return p.come % TAU < q.come % TAU end)
	for n, hatch in deck.hatches do
		local following = deck.hatches[n % #deck.hatches + 1]
		local from = hatch.come + edge
		local long = (following.come - edge - from) % TAU
		local count = math.max(1, math.floor(long * R / 1.8 + 0.5))
		for i = 1, count do plank(from + (i - 0.5) / count * long, long / count / 2, -0.6, deep, i) end
		-- A frame around the gap. Nobody can walk into it: a climber goes through this, and somebody on foot does not
		local trim = { Color = if gym then rgb(250, 200, 50) else rgb(206, 166, 108), Material = if gym then Material.SmoothPlastic else Material.Wood }
		for _, s in { -1, 1 } do stick(model, place(hatch.come + s * edge, deck.h + 0.02, R), place(hatch.come + s * edge, deck.h + 0.02, R + deep), 0.3, trim) end
		stick(model, place(hatch.come - edge, deck.h + 0.02, R + deep), place(hatch.come + edge, deck.h + 0.02, R + deep), 0.3, trim)
		wall(model, Vector3.new((edge * 2) * (R + deep / 2), 6, deep), onWall(hatch.come, deck.h + 3, deep / 2))
	end
	for i = 0, PLANKS - 1 do
		local a = i / PLANKS * TAU
		plank(a, math.pi / PLANKS, deep, wide, i)
		wall(model, Vector3.new(TAU * outer / PLANKS + 0.3, 14, 0.6), onWall(a, deck.h + 6.5, wide))
		if i % 3 == 0 then
			local b = (i + 3) / PLANKS * TAU
			local post = { Color = if gym then rgb(150, 156, 164) else rgb(122, 86, 54), Material = if gym then Material.Metal else Material.Wood }
			stick(model, place(a, deck.h - 0.7, outer - 0.3), place(a, deck.h + 2.6, outer - 0.3), 0.45, post)
			stick(model, place(a, deck.h + 2.2, outer - 0.3), place(b, deck.h + 2.2, outer - 0.3), 0.2, { Color = rgb(206, 178, 122), Material = Material.Fabric })
			local clear = true
			for _, hatch in deck.hatches do
				if math.abs(TreePlan.turn(hatch.come, a)) * R < 3 then clear = false end
			end
			if clear then stick(model, place(a, deck.h - 0.8, outer - 1.2), place(a, deck.h - 4, R - 0.4), 0.6, post) end
		end
	end
end

-- A house of ice blocks with a campfire inside
local function addIgloo(model, deck)
	local at = onWall(deck.a, deck.h, 0)
	for row = 0, 3 do
		local up = row / 4 * math.pi / 2
		local wide = math.cos(up) * 2.5
		local count = 9 - row * 2
		for i = 0, count - 1 do
			local turn = (i + row % 2 * 0.5) / count * TAU
			-- The door is at the front
			if row < 2 and math.cos(turn) > 0.72 then continue end
			part(model, { Size = Vector3.new(TAU * wide / count * 0.96, 0.95, 0.5), Color = rgb(226, 242, 252):Lerp(rgb(200, 228, 246), i % 2), Material = Material.Ice,
				CFrame = at * CFrame.new(0, 0, 2.3) * CFrame.Angles(0, turn, 0) * CFrame.new(0, 0.45 + math.sin(up) * 2.5, wide) * CFrame.Angles(-up, 0, 0) })
		end
	end
	part(model, { Size = Vector3.new(1.3, 0.4, 1.3), CFrame = at * CFrame.new(0, 2.95, 2.3), Color = rgb(226, 242, 252), Material = Material.Ice })
	for i = 1, 3 do part(model, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(1.4, 0.28, 0.28), CFrame = at * CFrame.new(0, 0.25, 2.3) * CFrame.Angles(0, i * 2.1, 0.25), Color = rgb(96, 66, 44), Material = Material.Wood }) end
	local heart = part(model, { Shape = Enum.PartType.Ball, Size = Vector3.one * 0.6, CFrame = at * CFrame.new(0, 0.4, 2.3), Color = rgb(255, 140, 40), Material = Material.Neon })
	local fire = Instance.new("Fire")
	fire.Size, fire.Heat = 3, 5
	fire.Parent = heart
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = rgb(255, 160, 70), 14, 2.5
	light.Parent = heart
end

local function addLedge(model, deck, random)
	local look = LOOK[map.id]
	local wide = Settings.ledgeWidth
	if deck.top then
		-- The top of El Capitan: you can walk on the whole rock
		part(model, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(3, R * 2, R * 2), CFrame = CFrame.new(map:middle(deck.h - 1.5)) * CFrame.Angles(0, 0, math.pi / 2), Color = look.colours[1], Material = look.material, CanCollide = true, CanQuery = true })
		for i = 1, 40 do
			local a = i / 40 * TAU
			if math.abs(TreePlan.turn(deck.a, a)) > deck.half then wall(model, Vector3.new(TAU * R / 40 + 1, 14, 1), onWall(a, deck.h + 6.5, -0.4)) end
		end
		for i = 1, 12 do
			local at = place(random:NextNumber(0, 7), deck.h, random:NextNumber(10, R - 14))
			stick(model, at, at + Vector3.new(0, 9, 0), 1, { Color = BARK[1], Material = Material.Wood })
			for k = 1, 3 do part(model, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(3.4, 8 - k * 2, 8 - k * 2), CFrame = CFrame.new(at + Vector3.new(0, 4 + k * 2.6, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color = LEAVES[3], Material = Material.LeafyGrass }) end
		end
	end
	local count = math.max(2, math.floor(deck.half * 2 * R / 2.4 + 0.5))
	for i = 1, count do
		local a = deck.a + ((i - 0.5) / count * 2 - 1) * deck.half
		local each = deck.half * 2 * (R + wide) / count
		part(model, { Size = Vector3.new(each + 0.2, 1.2, wide + 1), CFrame = onWall(a, deck.h - 0.6 - i % 2 * 0.03, wide / 2 - 0.5), CanCollide = true, CanQuery = true,
			Color = if map.cold then rgb(242, 248, 252) else look.colours[i % #look.colours + 1], Material = if map.cold then Material.Snow else look.material })
		-- It gets thinner below
		part(model, { Size = Vector3.new(each + 0.3, 1.6, wide * 0.62), CFrame = onWall(a, deck.h - 1.7, wide * 0.24) * CFrame.Angles(0.35, 0, random:NextNumber(-0.1, 0.1)), Color = look.colours[(i + 1) % #look.colours + 1], Material = look.material })
		if map.cold and i % 2 == 0 then -- icicles below the edge
			part(model, { Size = Vector3.new(0.3, random:NextNumber(1, 2), 0.3), CFrame = onWall(a, deck.h - 1.8, wide - 0.4), Color = rgb(190, 232, 252), Material = Material.Ice, Transparency = 0.15 })
		end
		wall(model, Vector3.new(each + 0.4, 14, 0.6), onWall(a, deck.h + 6.5, wide))
	end
	for _, s in { -1, 1 } do wall(model, Vector3.new(0.5, 14, wide + 1), onWall(deck.a + s * (deck.half + 0.1 / R), deck.h + 6.5, wide / 2)) end
	if deck.igloo then addIgloo(model, deck)
	elseif map.id == "cliff" then
		for i = 1, 3 do part(model, { Shape = Enum.PartType.Ball, Size = Vector3.one * 0.6, CFrame = onWall(deck.a + (i - 2) * deck.half * 0.5, deck.h + 0.25, wide - 0.9), Color = rgb(250, 220, 80) }) end
	end
end

-- Branches can come between the camera and the climber. TreeModel.clearView() makes those see-through
local function addBranch(model, b, branches)
	local random = Random.new(b.look)
	local base = place(b.a, b.h, R - 1)
	local middle = place(b.a + 0.03, b.h + b.rise * 0.35, R + b.length * 0.5)
	local tip = place(b.a - 0.04, b.h + b.rise, R + b.length)
	local own = { stick(model, base, middle, b.thick, { Color = BARK[1], Material = Material.Wood }), stick(model, middle, tip, b.thick * 0.65, { Color = BARK[3], Material = Material.Wood }) }
	for k = 1, 7 do
		local t = random:NextNumber(0.45, 1.05)
		table.insert(own, part(model, {
			Shape = Enum.PartType.Ball, Size = Vector3.one * random:NextNumber(2.6, 5), Color = LEAVES[k % 3 + 1], Material = Material.LeafyGrass,
			CFrame = CFrame.new(base:Lerp(tip, t) + Vector3.new(random:NextNumber(-2, 2), random:NextNumber(-0.5, 2), random:NextNumber(-2, 2))),
		}))
	end
	table.insert(branches, { parts = own, from = middle, to = tip, hidden = false })
end

-- ---------- From outside ----------

TreeModel = { coins = {}, snacks = {}, branches = {}, goats = {} }
local models = {}
local base: Folder? = nil

-- Takes away everything and gets ready for this map. nil is the lobby
function TreeModel.use(new)
	TreeModel.clear()
	if base then base:Destroy() end
	base = nil
	map = new
	if not map then return end
	R = map.radius
	if map.practice then return end -- the tower is a part of the lobby
	base = Instance.new("Folder")
	base.Name = "Base"
	-- The middle, so that nobody can look through. Parts cannot be longer than 2048 studs
	part(base, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(2000, R * 2 - 1.2, R * 2 - 1.2), Material = LOOK[map.id].material, Color = LOOK[map.id].core,
		CFrame = CFrame.new(map:middle(if map.pitches then 900 * Settings.studsPerMetre - 1003 else 990)) * CFrame.Angles(0, 0, math.pi / 2), CanCollide = true, CanQuery = true })
	if map.id == "tree" then
		local random = Random.new(3)
		for i = 1, 9 do
			local a = (i - 0.5) / 9 * TAU + random:NextNumber(-0.1, 0.1)
			local long = random:NextNumber(5, 9)
			local top, knee, tip = place(a, random:NextNumber(3, 4.2), R - 0.8), place(a + 0.05, 1, R + long * 0.4), place(a + 0.12, -0.6, R + long)
			stick(base, top, knee, 2.4, { Color = BARK[1], Material = Material.Wood, CanCollide = true })
			stick(base, knee, tip, 1.6, { Color = BARK[3], Material = Material.Wood, CanCollide = true })
		end
	end
	base.Parent = folder
end

-- It calls pause() now and then, where the game can go on with the next frame
function TreeModel.addSection(section, pause: (() -> ())?)
	local rest = pause or function() end
	local model = Instance.new("Model")
	model.Name = "Section " .. section.index
	local detail = Instance.new("Model") -- everything that goes away once it is far below
	detail.Name = "Detail"
	local random = Random.new(section.index)
	local low = if section.from == 0 then -2 else section.from
	if map.practice then rest() elseif map.id == "tree" then addBark(model, low, section.to, random, rest) elseif map.id == "gym" then addPanels(model, low, section.to, random, rest) else addRocks(model, low, section.to, random, rest) end
	for _, deck in section.decks do
		if deck.half then addLedge(model, deck, random) else addPlatform(model, deck) end
		rest()
	end
	for _, p in section.points do
		addHold(detail, p, TreeModel.snacks)
		rest()
	end
	for _, b in section.branches do
		addBranch(detail, b, TreeModel.branches)
		rest()
	end
	addVine(detail, section)
	for _, coin in section.coins do
		local worth = Maps.coinWorth(map, coin.id)
		local size = if worth > 1 then 1.35 else 0.95
		local spot = place(coin.a, coin.h, R + coin.out)
		local p = part(detail, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.18, size, size), Color = rgb(255, 200, 40), Material = Material.Neon, CastShadow = false, CFrame = CFrame.new(spot) })
		if worth > 1 then
			local light = Instance.new("PointLight")
			light.Color, light.Range, light.Brightness = rgb(255, 210, 80), 7, 3
			light.Parent = p
		end
		TreeModel.coins[coin.id] = { coin = coin, place = spot, part = p, taken = false }
	end
	rest()
	detail.Parent = model
	model.Parent = folder
	models[section] = model
end

-- Takes away the holds of a section that is far below. The wall and the platform stay, to see on the way down in a fall
function TreeModel.thinSection(section)
	local detail = models[section] and models[section]:FindFirstChild("Detail")
	if detail then detail:Destroy() end
	for _, coin in section.coins do TreeModel.coins[coin.id] = nil end
	for _, p in section.points do TreeModel.snacks[p], TreeModel.goats[p] = nil, nil end
	for i = #TreeModel.branches, 1, -1 do
		if not TreeModel.branches[i].parts[1].Parent then table.remove(TreeModel.branches, i) end
	end
end

-- Takes away all sections, to start again from the ground
function TreeModel.clear()
	for _, model in models do model:Destroy() end
	models = {}
	TreeModel.coins, TreeModel.snacks, TreeModel.branches, TreeModel.goats = {}, {}, {}, {}
end

function TreeModel.takeCoin(c)
	c.taken = true
	c.part.Transparency = 1
	local light = c.part:FindFirstChild("PointLight")
	if light then light.Enabled = false end
end

function TreeModel.eatSnack(p)
	local bar = TreeModel.snacks[p]
	if not bar or bar.Transparency == 1 then return false end
	bar.Transparency = 1
	for _, child in bar:GetChildren() do child.Transparency = 1 end
	return true
end

-- A new climb: every coin and energy bar is back
function TreeModel.fillUp()
	for _, c in TreeModel.coins do
		c.taken = false
		c.part.Transparency = 0
		local light = c.part:FindFirstChild("PointLight")
		if light then light.Enabled = true end
	end
	for _, bar in TreeModel.snacks do
		bar.Transparency = 0
		for _, child in bar:GetChildren() do child.Transparency = 0 end
	end
end

function TreeModel.spinCoins(h: number, now: number)
	for _, c in TreeModel.coins do
		if not c.taken and math.abs(c.place.Y - h) < 30 then c.part.CFrame = CFrame.new(c.place) * CFrame.Angles(0, now * 2.5 + c.place.Y, 0) end
	end
end

-- Makes the branches between the camera and the climber see-through
function TreeModel.clearView(camera: Vector3, climber: Vector3)
	local line = climber - camera
	for _, b in TreeModel.branches do
		local hide = false
		if math.abs(b.from.Y - camera.Y) < 25 then
			for _, t in { 0, 0.5, 1 } do
				local spot = b.from:Lerp(b.to, t)
				local along = math.clamp((spot - camera):Dot(line) / math.max(line:Dot(line), 0.01), 0, 1)
				if (camera + line * along - spot).Magnitude < 5.5 then hide = true end
			end
		end
		if hide ~= b.hidden then
			b.hidden = hide
			for _, p in b.parts do p.Transparency = if hide then 0.85 else 0 end
		end
	end
end

return TreeModel

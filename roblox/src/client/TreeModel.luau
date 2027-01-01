-- Makes the parts of the tree from the plan: bark, holds, platforms, branches, the vine and coins.
-- Each player's computer makes its own, and only the piece of tree near the climber exists.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Settings = require(ReplicatedStorage.Shared.Settings)
local TreePlan = require(ReplicatedStorage.Shared.TreePlan)

local R = Settings.trunkRadius
local TAU = math.pi * 2
local rgb = Color3.fromRGB
local place = TreePlan.place

local folder = Instance.new("Folder")
folder.Name = "Tree"
folder.Parent = workspace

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

-- Something on the bark: x goes to the right, y up, and z away from the tree
local function onBark(a: number, h: number, out: number): CFrame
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

local function addBark(model, from, to, random)
	part(model, {
		Shape = Enum.PartType.Cylinder, Size = Vector3.new(to - from, R * 2 - 0.8, R * 2 - 0.8), Material = Enum.Material.Wood, Color = BARK[2],
		CFrame = CFrame.new(0, (from + to) / 2, 0) * CFrame.Angles(0, 0, math.pi / 2), CanCollide = true, CanQuery = true,
	})
	-- Long ridges all the way around
	local AROUND = 24
	for i = 1, AROUND do
		local h = from
		while h < to do
			local long = math.min(random:NextNumber(7, 15), to - h)
			if to - h - long < 2 then long = to - h end
			local wide, deep = TAU * R / AROUND * random:NextNumber(0.85, 1.25), random:NextNumber(0.5, 0.95)
			part(model, {
				Size = Vector3.new(wide, long + 0.3, 1.4), Material = Enum.Material.Wood, Color = BARK[random:NextInteger(1, #BARK)],
				CFrame = onBark(i / AROUND * TAU, h + long / 2, deep - 1.45) * CFrame.Angles(0, random:NextNumber(-0.12, 0.12), random:NextNumber(-0.03, 0.03)),
			})
			h += long
		end
	end
end

local function addHold(model, p, snacks)
	local random = Random.new(p.look)
	local function ball(x, y, out, size, colour, material)
		part(model, { Shape = Enum.PartType.Ball, Size = Vector3.one * size, Color = colour, Material = material, CFrame = onBark(p.a, p.h, out) * CFrame.new(x, y, 0) * CFrame.Angles(random:NextNumber(0, 6), 0, random:NextNumber(0, 6)) })
	end
	if p.kind == "small" then
		ball(0, -0.1, 0, random:NextNumber(0.85, 1.05), rgb(196, 150, 98), Enum.Material.WoodPlanks)
		ball(random:NextNumber(-0.35, 0.35), -0.3, -0.05, 0.7, rgb(170, 124, 78), Enum.Material.Wood)
	elseif p.kind == "big" then
		ball(0, -0.1, 0, 1.5, rgb(214, 164, 104), Enum.Material.WoodPlanks)
		ball(-0.6, -0.25, -0.1, 1.05, rgb(190, 140, 88), Enum.Material.Wood)
		ball(0.6, -0.2, -0.1, 1.15, rgb(190, 140, 88), Enum.Material.Wood)
	elseif p.kind == "branch" then
		-- A short branch that sticks out, with some leaves at its end
		local base, tip = place(p.a, p.h - 0.7, R - 0.5), place(p.a, p.h + 0.2, R + 4)
		stick(model, base, tip, 0.9, { Color = rgb(150, 110, 74), Material = Enum.Material.Wood })
		for k = 1, 3 do
			part(model, { Shape = Enum.PartType.Ball, Size = Vector3.one * random:NextNumber(1.1, 1.7), Color = LEAVES[k], Material = Enum.Material.LeafyGrass,
				Position = tip + Vector3.new(random:NextNumber(-0.7, 0.7), random:NextNumber(-0.3, 0.8), random:NextNumber(-0.7, 0.7)) })
		end
	elseif p.kind == "vine" then
		ball(0, 0, 0.1, 0.6, rgb(178, 190, 112), Enum.Material.Wood)
	end
	if p.snack then
		local bar = part(model, { Size = Vector3.new(0.85, 0.35, 0.3), Color = rgb(255, 92, 60), Material = Enum.Material.SmoothPlastic, CFrame = onBark(p.a, p.h + 0.75, 0.75) * CFrame.Angles(0, 0, 0.25) })
		part(bar, { Size = Vector3.new(0.35, 0.37, 0.32), Color = rgb(255, 232, 130), Material = Enum.Material.Neon, CFrame = bar.CFrame })
		snacks[p] = bar
	end
end

local function addDeck(model, deck)
	local PLANKS, wide = 36, Settings.platformWidth
	local outer = R + wide
	local hatchPlanks = {}
	for _, hatch in deck.hatches do hatchPlanks[math.floor(hatch.a / TAU * PLANKS + 0.5) % PLANKS] = true end
	for i = 0, PLANKS - 1 do
		local a, leafy = i / PLANKS * TAU, hatchPlanks[i]
		part(model, {
			Size = Vector3.new(TAU * outer / PLANKS + 0.05, 0.7, wide + 0.6), CanCollide = true, CanQuery = true,
			Material = if leafy then Enum.Material.LeafyGrass else Enum.Material.WoodPlanks,
			Color = if leafy then LEAVES[2] else rgb(168, 122, 76):Lerp(rgb(146, 102, 62), i % 3 / 2),
			CFrame = onBark(a, deck.h - 0.35 - (i % 2) * 0.03 + (if leafy then 0.06 else 0), wide / 2 - 0.3),
		})
		-- An invisible wall, so that nobody walks off
		part(model, { Size = Vector3.new(TAU * outer / PLANKS + 0.3, 14, 0.6), CanCollide = true, Transparency = 1, CastShadow = false, CFrame = onBark(a, deck.h + 6.5, wide) })
		if i % 3 == 0 then
			local b = (i + 3) / PLANKS * TAU
			stick(model, place(a, deck.h - 0.7, outer - 0.3), place(a, deck.h + 2.6, outer - 0.3), 0.45, { Color = rgb(122, 86, 54), Material = Enum.Material.Wood })
			stick(model, place(a, deck.h + 2.2, outer - 0.3), place(b, deck.h + 2.2, outer - 0.3), 0.2, { Color = rgb(206, 178, 122), Material = Enum.Material.Fabric })
			stick(model, place(a, deck.h - 0.8, outer - 1.2), place(a, deck.h - 4, R - 0.4), 0.6, { Color = rgb(122, 86, 54), Material = Enum.Material.Wood })
		end
	end
end

-- Branches can come between the camera and the climber. TreeModel.clearView() makes those see-through
local function addBranch(model, b, branches)
	local random = Random.new(b.look)
	local base = place(b.a, b.h, R - 1)
	local middle = place(b.a + 0.03, b.h + b.rise * 0.35, R + b.length * 0.5)
	local tip = place(b.a - 0.04, b.h + b.rise, R + b.length)
	local own = { stick(model, base, middle, b.thick, { Color = BARK[1], Material = Enum.Material.Wood }), stick(model, middle, tip, b.thick * 0.65, { Color = BARK[3], Material = Enum.Material.Wood }) }
	for k = 1, 7 do
		local t = random:NextNumber(0.45, 1.05)
		table.insert(own, part(model, {
			Shape = Enum.PartType.Ball, Size = Vector3.one * random:NextNumber(2.6, 5), Color = LEAVES[k % 3 + 1], Material = Enum.Material.LeafyGrass,
			Position = base:Lerp(tip, t) + Vector3.new(random:NextNumber(-2, 2), random:NextNumber(-0.5, 2), random:NextNumber(-2, 2)),
		}))
	end
	table.insert(branches, { parts = own, from = middle, to = tip, hidden = false })
end

local TreeModel = { coins = {}, snacks = {}, branches = {} }
local models = {}

function TreeModel.addRoots()
	local random = Random.new(3)
	for i = 1, 9 do
		local a = (i - 0.5) / 9 * TAU + random:NextNumber(-0.1, 0.1)
		local long = random:NextNumber(5, 9)
		local top, knee, tip = place(a, random:NextNumber(3, 4.2), R - 0.8), place(a + 0.05, 1, R + long * 0.4), place(a + 0.12, -0.6, R + long)
		stick(folder, top, knee, 2.4, { Color = BARK[1], Material = Enum.Material.Wood, CanCollide = true })
		stick(folder, knee, tip, 1.6, { Color = BARK[3], Material = Enum.Material.Wood, CanCollide = true })
	end
end

-- It calls pause() now and then, where the game can go on with the next frame
function TreeModel.addSection(section, pause: (() -> ())?)
	local rest = pause or function() end
	local model = Instance.new("Model")
	model.Name = "Section " .. section.index
	local random = Random.new(section.index)
	local detail = Instance.new("Model") -- everything that goes away once it is far below
	detail.Name = "Detail"
	addBark(model, if section.from == 0 then -2 else section.from, section.to, random)
	addDeck(model, section.deck)
	rest()
	for _, p in section.points do
		addHold(detail, p, TreeModel.snacks)
		rest()
	end
	for _, b in section.branches do
		addBranch(detail, b, TreeModel.branches)
		rest()
	end
	for i = 2, #section.vine do
		local u, v = section.vine[i - 1], section.vine[i]
		stick(detail, place(u.a, u.h, R + 0.1), place(v.a, v.h, R + 0.1), 0.4, { Color = rgb(112, 128, 62), Material = Enum.Material.Wood })
		for side = -1, 1, 2 do
			part(detail, { Size = Vector3.new(0.75, 0.12, 0.6), Color = LEAVES[i % 3 + 1], Material = Enum.Material.Grass,
				CFrame = onBark(v.a, v.h, 0.35) * CFrame.new(side * 0.55, side * 0.2, 0) * CFrame.Angles(1, 0, side * 0.5) })
		end
	end
	for _, coin in section.coins do
		TreeModel.coins[coin.id] = { coin = coin, place = place(coin.a, coin.h, R + coin.out), part = part(detail, {
			Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.18, 0.95, 0.95), Color = rgb(255, 200, 40), Material = Enum.Material.Neon,
			CastShadow = false, CFrame = CFrame.new(place(coin.a, coin.h, R + coin.out)) }), taken = false }
	end
	rest()
	detail.Parent = model
	model.Parent = folder
	models[section] = model
end

-- Takes away the holds of a section that is far below. The trunk and the platform stay, to see on the way down in a fall
function TreeModel.thinSection(section)
	local detail = models[section] and models[section]:FindFirstChild("Detail")
	if detail then detail:Destroy() end
	for _, coin in section.coins do TreeModel.coins[coin.id] = nil end
	for _, p in section.points do TreeModel.snacks[p] = nil end
	for i = #TreeModel.branches, 1, -1 do
		if not TreeModel.branches[i].parts[1].Parent then table.remove(TreeModel.branches, i) end
	end
end

-- Takes away the whole tree, to start again from the ground
function TreeModel.clear()
	for _, model in models do model:Destroy() end
	models = {}
	TreeModel.coins, TreeModel.snacks, TreeModel.branches = {}, {}, {}
end

function TreeModel.takeCoin(c)
	c.taken = true
	c.part.Transparency = 1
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

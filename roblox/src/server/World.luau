-- The land around every map: forest, meadow, sea, snow and the valley of El Capitan.

local Maps = require(game:GetService("ReplicatedStorage").Shared.Maps)

local World = {}

local rgb = Color3.fromRGB
local EDGE = 130 -- you can walk this far from the middle

local function part(parent, props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.CollisionGroup = "Tree"
	for name, value in props do (p :: any)[name] = value end
	p.Parent = parent
	return p
end

local function trees(folder, map, random, count, near, far, style)
	local function between(lo, hi) return random:NextNumber(lo, hi) end
	for i = 1, count do
		local a, away = i * 2.4 + between(-0.3, 0.3), near + (far - near) * (i / count) + between(-6, 6)
		local x, z = map.x + math.sin(a) * away, math.cos(a) * away
		local tall, wide = between(26, 52), between(2.5, 4.5)
		part(folder, {
			Shape = Enum.PartType.Cylinder, Size = Vector3.new(tall, wide, wide), Material = Enum.Material.Wood,
			CFrame = CFrame.new(x, tall / 2 - 1, z) * CFrame.Angles(0, 0, math.pi / 2),
			Color = rgb(96, 70, 48):Lerp(rgb(128, 98, 70), random:NextNumber()),
		})
		for k = 1, 3 do
			if style == "pine" or style == "snowy" then
				-- Round layers that get smaller to the top
				local size = 19 - k * 4.5
				part(folder, {
					Shape = Enum.PartType.Cylinder, Size = Vector3.new(5, size, size), CanCollide = false,
					CFrame = CFrame.new(x, tall * 0.45 + k * 7.5, z) * CFrame.Angles(0, 0, math.pi / 2),
					Material = if style == "snowy" then Enum.Material.Snow else Enum.Material.LeafyGrass,
					Color = if style == "snowy" then rgb(226, 236, 242) else rgb(38, 78, 48):Lerp(rgb(62, 104, 58), random:NextNumber()),
				})
			else
				part(folder, {
					Shape = Enum.PartType.Ball, Size = Vector3.one * between(13, 20) * (1.15 - k * 0.15), Material = Enum.Material.LeafyGrass, CanCollide = false,
					CFrame = CFrame.new(x + between(-4, 4), tall - 6 + k * 5, z + between(-4, 4)),
					Color = rgb(52, 92, 42):Lerp(rgb(110, 150, 62), random:NextNumber()),
				})
			end
		end
	end
end

local function hills(map, random, material, low, high, size)
	for i = 1, 14 do
		local a = i / 14 * math.pi * 2 + random:NextNumber(-0.1, 0.1)
		local big = random:NextNumber(size * 0.7, size * 1.2)
		local away = random:NextNumber(low, high)
		workspace.Terrain:FillBall(map:place(a, -big * 0.55, away), big, material)
	end
end

local BUILD = {}
function BUILD.tree(folder, map, random)
	workspace.Terrain:FillBlock(CFrame.new(map.x, -6, 0), Vector3.new(1000, 12, 1000), Enum.Material.Grass)
	hills(map, random, Enum.Material.Grass, 300, 380, 100)
	trees(folder, map, random, 90, 62, 250)
end
function BUILD.cliff(folder, map, random)
	workspace.Terrain:FillBlock(CFrame.new(map.x, -6, 0), Vector3.new(1000, 12, 1000), Enum.Material.Grass)
	hills(map, random, Enum.Material.Rock, 340, 430, 130)
	hills(map, random, Enum.Material.Snow, 440, 470, 190)
	-- A lake on one side, and flowers
	workspace.Terrain:FillCylinder(CFrame.new(map.x + 78, -3, 40), 8, 34, Enum.Material.Water)
	local colours = { rgb(250, 220, 80), rgb(240, 130, 180), rgb(250, 250, 250), rgb(150, 120, 230) }
	for i = 1, 90 do
		local spot = map:place(random:NextNumber(0, 7), 0.7, random:NextNumber(26, 110))
		part(folder, { Shape = Enum.PartType.Ball, Size = Vector3.one * 0.7, CFrame = CFrame.new(spot), Color = colours[i % 4 + 1], CanCollide = false })
	end
	trees(folder, map, random, 30, 90, 250, "pine")
end
function BUILD.sea(folder, map, random)
	local terrain = workspace.Terrain
	terrain:FillBlock(CFrame.new(map.x, -26, 0), Vector3.new(1400, 8, 1400), Enum.Material.Sand)
	terrain:FillBlock(CFrame.new(map.x, -12, 0), Vector3.new(1400, 20, 1400), Enum.Material.Water)
	-- The flat rocks you start on
	part(folder, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(24, 2 * (map.radius + 13), 2 * (map.radius + 13)), CFrame = CFrame.new(map.x, -12, 0) * CFrame.Angles(0, 0, math.pi / 2), Color = rgb(96, 92, 92), Material = Enum.Material.Slate, CollisionGroup = "Default" })
	for i = 1, 26 do
		local a = i / 26 * math.pi * 2
		part(folder, { Size = Vector3.new(random:NextNumber(5, 9), random:NextNumber(3, 5.5), random:NextNumber(5, 8)), Color = rgb(84, 82, 86):Lerp(rgb(116, 108, 102), random:NextNumber()), Material = Enum.Material.Slate, CollisionGroup = "Default",
			CFrame = CFrame.new(map:place(a, -3, map.radius + 13.5)) * CFrame.Angles(random:NextNumber(-0.3, 0.3), a, random:NextNumber(-0.3, 0.3)) })
	end
	for i = 1, 9 do -- other rocks in the sea
		local spot = map:place(i * 2.4, 0, random:NextNumber(150, 380))
		for k = 1, 3 do part(folder, { Size = Vector3.new(26, 40, 26) * (1.1 - k * 0.22), CFrame = CFrame.new(spot + Vector3.new(0, k * 16 - 18, 0)) * CFrame.Angles(0.1, k + i, 0.08), Color = rgb(92, 88, 92), Material = Enum.Material.Slate }) end
	end
end
function BUILD.snow(folder, map, random)
	workspace.Terrain:FillBlock(CFrame.new(map.x, -6, 0), Vector3.new(1000, 12, 1000), Enum.Material.Snow)
	hills(map, random, Enum.Material.Snow, 260, 330, 90)
	hills(map, random, Enum.Material.Glacier, 360, 460, 200)
	trees(folder, map, random, 50, 60, 230, "snowy")
end
function BUILD.cap(folder, map, random)
	workspace.Terrain:FillBlock(CFrame.new(map.x, -6, 0), Vector3.new(1200, 12, 1200), Enum.Material.Grass)
	for i = 1, 8 do -- the other side of the valley
		workspace.Terrain:FillBall(map:place((i - 4.5) * 0.3, -60, 520), 190, Enum.Material.Rock)
	end
	trees(folder, map, random, 90, 100, 330, "pine")
end
function BUILD.gym(folder, map)
	local R = map.radius
	part(folder, { Size = Vector3.new(220, 4, 220), CFrame = CFrame.new(map.x, -2, 0), Color = rgb(70, 110, 190), Material = Enum.Material.Fabric, CollisionGroup = "Default" })
	-- A hall around it, so high that you never see the roof
	for i = 0, 7 do
		local a = i / 8 * math.pi * 2
		part(folder, { Size = Vector3.new(80, 900, 2), CFrame = CFrame.new(map.x, 440, 0) * CFrame.Angles(0, a, 0) * CFrame.new(0, 0, R + 76), Color = if i % 2 == 0 then rgb(226, 222, 214) else rgb(206, 214, 222), Material = Enum.Material.SmoothPlastic, CollisionGroup = "Default" })
		for h = 30, 870, 60 do
			part(folder, { Size = Vector3.new(44, 2, 1), CFrame = CFrame.new(map.x, h, 0) * CFrame.Angles(0, a, 0) * CFrame.new(0, 0, R + 74), Color = rgb(255, 250, 235), Material = Enum.Material.Neon })
		end
	end
end

function World.build()
	workspace.Terrain:SetMaterialColor(Enum.Material.Grass, rgb(92, 138, 62))
	workspace.Terrain.WaterColor = rgb(24, 74, 110)
	workspace.Terrain.WaterTransparency = 0.35
	workspace.Terrain.WaterWaveSize = 0.35
	for _, map in Maps.list do
		local folder = Instance.new("Folder")
		folder.Name = "Land " .. map.id
		BUILD[map.id](folder, map, Random.new(7))
		if map.id ~= "gym" then -- invisible walls
			local edge = if map.id == "sea" then map.radius + 12 elseif map.pitches then map.radius + 60 else EDGE
			for i = 1, 24 do
				part(folder, {
					Name = "Edge", Size = Vector3.new(edge * 2 * math.pi / 24 + 2, 60, 2), Transparency = 1, CollisionGroup = "Edge", CastShadow = false,
					CFrame = CFrame.new(map.x, 0, 0) * CFrame.Angles(0, i / 24 * math.pi * 2, 0) * CFrame.new(0, 30, edge),
				})
			end
		end
		folder.Parent = workspace
	end
end

return World

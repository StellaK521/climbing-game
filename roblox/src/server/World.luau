-- The forest floor, the hills and the trees around the big tree.

local World = {}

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

local EDGE = 130 -- you can walk this far from the middle

function World.build()
	local folder = Instance.new("Folder")
	folder.Name = "Forest"
	folder.Parent = workspace
	local random = Random.new(7)
	local function between(lo, hi) return random:NextNumber(lo, hi) end

	local terrain = workspace.Terrain
	terrain:SetMaterialColor(Enum.Material.Grass, Color3.fromRGB(92, 138, 62))
	terrain:FillBlock(CFrame.new(0, -6, 0), Vector3.new(1000, 12, 1000), Enum.Material.Grass)
	for i = 1, 16 do
		local a = i / 16 * math.pi * 2 + between(-0.1, 0.1)
		local size, away = between(70, 120), between(300, 380)
		terrain:FillBall(Vector3.new(math.sin(a) * away, -size * 0.55, math.cos(a) * away), size, Enum.Material.Grass)
	end

	local spawn = Instance.new("SpawnLocation")
	spawn.Size = Vector3.new(12, 1, 6)
	spawn.Position = Vector3.new(0, -0.4, 24)
	spawn.Anchored = true
	spawn.Transparency = 1
	spawn.CanCollide = false
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Parent = folder

	for i = 1, 90 do
		local a = i * 2.4 + between(-0.3, 0.3)
		local away = 62 + 190 * (i / 90) + between(-6, 6)
		local x, z = math.sin(a) * away, math.cos(a) * away
		local tall, wide = between(26, 52), between(2.5, 4.5)
		part(folder, {
			Shape = Enum.PartType.Cylinder, Size = Vector3.new(tall, wide, wide), Material = Enum.Material.Wood,
			CFrame = CFrame.new(x, tall / 2 - 1, z) * CFrame.Angles(0, 0, math.pi / 2),
			Color = Color3.fromRGB(96, 70, 48):Lerp(Color3.fromRGB(128, 98, 70), random:NextNumber()),
		})
		for k = 1, 3 do
			local size = between(13, 20) * (1.15 - k * 0.15)
			part(folder, {
				Shape = Enum.PartType.Ball, Size = Vector3.one * size, Material = Enum.Material.LeafyGrass, CanCollide = false,
				Position = Vector3.new(x + between(-4, 4), tall - 6 + k * 5, z + between(-4, 4)),
				Color = Color3.fromRGB(52, 92, 42):Lerp(Color3.fromRGB(110, 150, 62), random:NextNumber()),
			})
		end
	end

	-- Invisible walls, so that nobody walks off into the hills
	for i = 1, 24 do
		local a = i / 24 * math.pi * 2
		part(folder, {
			Size = Vector3.new(EDGE * 2 * math.pi / 24 + 2, 60, 2), Transparency = 1, CollisionGroup = "Default",
			CFrame = CFrame.Angles(0, a, 0) * CFrame.new(0, 30, EDGE), CastShadow = false,
		})
	end
end

return World

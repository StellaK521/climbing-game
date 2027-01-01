-- The lobby: a round square in the forest with a teleport for every map, and the shop.
-- It is made only of parts, and it is already in the place file, so you can see and change it in Studio.
-- To make it again from this file, delete the folder "Lobby" in the Workspace.

local Lobby = {}

local rgb = Color3.fromRGB
local PORTAL_AWAY = 46 -- how far the teleports are from the middle

local function part(parent, props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for name, value in props do (p :: any)[name] = value end
	p.Parent = parent
	return p
end
local function disc(parent, at: Vector3, wide: number, tall: number, props)
	props.Shape = Enum.PartType.Cylinder
	props.Size = Vector3.new(tall, wide, wide)
	props.CFrame = CFrame.new(at) * CFrame.Angles(0, 0, math.pi / 2)
	return part(parent, props)
end
local function ball(parent, at: Vector3, size: number, props)
	props.Shape = Enum.PartType.Ball
	props.Size = Vector3.new(size, size, size)
	props.CFrame = CFrame.new(at)
	return part(parent, props)
end
local function sign(parent, text: string, studs: Vector3, colour: Color3?)
	local gui = Instance.new("BillboardGui")
	gui.Name = "Sign"
	gui.Size = UDim2.fromScale(studs.X, studs.Y)
	gui.StudsOffsetWorldSpace = Vector3.new(0, studs.Z, 0)
	gui.LightInfluence = 0
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.FontFace = Font.fromEnum(Enum.Font.FredokaOne)
	label.TextScaled = true
	label.Text = text
	label.TextColor3 = colour or rgb(255, 250, 235)
	label.TextStrokeTransparency = 0
	label.TextStrokeColor3 = rgb(52, 32, 18)
	label.Parent = gui
	gui.Parent = parent
end

-- Something small beside each teleport that shows what the map is like
local DECOR = {}
function DECOR.gym(folder, at)
	for i, colour in { rgb(240, 80, 70), rgb(70, 150, 240), rgb(250, 200, 50) } do
		part(folder, { Size = Vector3.new(3, 3, 3), CFrame = at * CFrame.new(8.5 + (i % 2) * 2, 1.5 + (if i == 3 then 3 else 0), (i % 2) * 2.5) * CFrame.Angles(0, i, 0), Color = colour })
	end
end
function DECOR.tree(folder, at)
	disc(folder, (at * CFrame.new(9, 4, 0)).Position, 2.4, 9, { Color = rgb(104, 76, 52), Material = Enum.Material.Wood })
	for i = 1, 4 do ball(folder, (at * CFrame.new(9 + math.sin(i * 1.6) * 2, 9 + i * 0.7, math.cos(i * 1.6) * 2)).Position, 5, { Color = rgb(80, 128, 50), Material = Enum.Material.LeafyGrass }) end
end
function DECOR.cliff(folder, at)
	for i = 1, 4 do part(folder, { Size = Vector3.new(4.5 - i * 0.6, 3, 4.5 - i * 0.6), CFrame = at * CFrame.new(9, i * 2.2 - 1, 0) * CFrame.Angles(0.1 * i, i * 0.9, 0.06), Color = rgb(170, 150, 128), Material = Enum.Material.Slate }) end
end
function DECOR.sea(folder, at)
	disc(folder, (at * CFrame.new(9.5, 0.3, 0)).Position, 8, 0.8, { Color = rgb(70, 74, 84), Material = Enum.Material.Slate })
	disc(folder, (at * CFrame.new(9.5, 0.6, 0)).Position, 6.8, 0.5, { Color = rgb(30, 110, 190), Material = Enum.Material.Glass, Transparency = 0.15 })
	part(folder, { Size = Vector3.new(0.4, 2.4, 1.8), CFrame = at * CFrame.new(9.5, 1.4, 0) * CFrame.Angles(0.5, 0.6, 0), Color = rgb(84, 92, 104) })
end
function DECOR.snow(folder, at)
	for i = 1, 3 do ball(folder, (at * CFrame.new(9, 1 + (i - 1) * 2, 0)).Position, 4.2 - i * 0.9, { Color = rgb(245, 250, 255), Material = Enum.Material.Snow }) end
	part(folder, { Size = Vector3.new(0.3, 0.3, 1.1), CFrame = at * CFrame.new(9, 5.1, 1), Color = rgb(255, 140, 50) })
end
function DECOR.cap(folder, at)
	part(folder, { Size = Vector3.new(6, 13, 4), CFrame = at * CFrame.new(10, 6, -1) * CFrame.Angles(0, 0.3, 0.04), Color = rgb(226, 212, 192), Material = Enum.Material.Granite })
	part(folder, { Size = Vector3.new(4, 9, 3), CFrame = at * CFrame.new(11.5, 4, 1.5) * CFrame.Angles(0, -0.3, 0), Color = rgb(206, 178, 146), Material = Enum.Material.Granite })
end

local function addPortal(folder, map, a: number)
	local at = CFrame.new(math.sin(a) * PORTAL_AWAY, 0, -math.cos(a) * PORTAL_AWAY) * CFrame.Angles(0, -a, 0) -- its front looks at the middle
	local stone = { Color = rgb(150, 142, 132), Material = Enum.Material.Cobblestone }
	local model = Instance.new("Model")
	model.Name = "Teleport " .. map.id
	for _, x in { -4.6, 4.6 } do
		part(model, { Size = Vector3.new(2, 11, 2), CFrame = at * CFrame.new(x, 5.5, 0), Color = stone.Color, Material = stone.Material })
		ball(model, (at * CFrame.new(x, 12, 0)).Position, 2.2, { Color = map.colour, Material = Enum.Material.Neon })
	end
	part(model, { Size = Vector3.new(11.2, 1.8, 2.2), CFrame = at * CFrame.new(0, 11.4, 0), Color = stone.Color, Material = stone.Material })
	part(model, { Size = Vector3.new(11.2, 0.5, 6), CFrame = at * CFrame.new(0, 0.1, 0), Color = rgb(120, 112, 104), Material = Enum.Material.Slate })
	local door = part(model, { Name = "Door", Size = Vector3.new(7.4, 10.3, 0.5), CFrame = at * CFrame.new(0, 5.6, 0), Color = map.colour, Material = Enum.Material.Neon, Transparency = 0.35, CanCollide = false })
	door:SetAttribute("Map", map.id)
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = map.colour, 16, 1.5
	light.Parent = door
	local bits = Instance.new("ParticleEmitter")
	bits.Rate, bits.Lifetime, bits.Speed = 14, NumberRange.new(1, 2), NumberRange.new(1, 3)
	bits.Color, bits.LightEmission = ColorSequence.new(map.colour), 1
	bits.Size = NumberSequence.new(0.35, 0)
	bits.Parent = door
	sign(door, map.name, Vector3.new(13, 3, 9.2))
	DECOR[map.id](model, at)
	model.Parent = folder
end

local function addShop(folder)
	local at = CFrame.new(-44, 0, 16) * CFrame.Angles(0, -math.pi / 2 - 0.35, 0) -- its front (-Z) looks at the middle
	local model = Instance.new("Model")
	model.Name = "Shop"
	local wood = { rgb(168, 122, 76), rgb(140, 98, 60) }
	part(model, { Size = Vector3.new(22, 0.6, 16), CFrame = at * CFrame.new(0, 0.1, 2), Color = wood[2], Material = Enum.Material.WoodPlanks })
	part(model, { Size = Vector3.new(22, 11, 0.8), CFrame = at * CFrame.new(0, 5.5, 9.6), Color = wood[1], Material = Enum.Material.WoodPlanks })
	for _, x in { -10.6, 10.6 } do
		part(model, { Size = Vector3.new(0.8, 11, 11), CFrame = at * CFrame.new(x, 5.5, 4.4), Color = wood[1], Material = Enum.Material.WoodPlanks })
		part(model, { Size = Vector3.new(0.8, 10, 0.8), CFrame = at * CFrame.new(x, 5, -5.2), Color = wood[2], Material = Enum.Material.Wood })
	end
	part(model, { Size = Vector3.new(24, 0.8, 12), CFrame = at * CFrame.new(0, 11.3, 4.4), Color = rgb(122, 86, 54), Material = Enum.Material.WoodPlanks })
	for i = 0, 7 do -- a striped awning
		part(model, { Size = Vector3.new(3, 0.3, 5.4), CFrame = at * CFrame.new(-10.5 + i * 3, 10.4, -3.6) * CFrame.Angles(-0.32, 0, 0), Color = if i % 2 == 0 then rgb(230, 90, 60) else rgb(250, 244, 230), Material = Enum.Material.Fabric })
	end
	part(model, { Size = Vector3.new(16, 3.2, 2), CFrame = at * CFrame.new(0, 1.8, 2.5), Color = wood[2], Material = Enum.Material.Wood })
	part(model, { Size = Vector3.new(17, 0.4, 2.8), CFrame = at * CFrame.new(0, 3.6, 2.5), Color = rgb(206, 160, 108), Material = Enum.Material.Wood })
	-- Climbing holds on the wall, and clothes on a rail
	local colours = { rgb(240, 80, 70), rgb(70, 150, 240), rgb(250, 200, 50), rgb(90, 200, 90), rgb(240, 120, 200) }
	for i = 1, 14 do ball(model, (at * CFrame.new(-9 + (i * 3.7) % 18, 5 + (i * 2.3) % 5, 9.1)).Position, 1 + i % 3 * 0.25, { Color = colours[i % 5 + 1] }) end
	for i = 1, 6 do
		part(model, { Size = Vector3.new(0.35, 2.4, 1.7), CFrame = at * CFrame.new(-9.6 + 0.2, 6.4, -0.5 + i * 1.2), Color = colours[(i * 2) % 5 + 1], Material = Enum.Material.Fabric })
	end
	local pad = disc(model, (at * CFrame.new(0, 0.5, -2.2)).Position, 6, 0.3, { Name = "ShopPad", Color = rgb(255, 214, 70), Material = Enum.Material.Neon, CanCollide = false })
	pad:SetAttribute("Shop", true)
	sign(pad, "SHOP", Vector3.new(14, 4.6, 14), rgb(255, 214, 70))
	model.Parent = folder
end

function Lobby.build(parent, maps)
	local folder = Instance.new("Folder")
	folder.Name = "Lobby"
	local random = Random.new(21)
	local function between(lo, hi) return random:NextNumber(lo, hi) end
	disc(folder, Vector3.new(0, -2.5, 0), 420, 4, { Name = "Grass", Color = rgb(96, 146, 62), Material = Enum.Material.Grass })
	disc(folder, Vector3.new(0, -0.9, 0), 112, 1.8, { Name = "Square", Color = rgb(186, 176, 160), Material = Enum.Material.Cobblestone })
	disc(folder, Vector3.new(0, -0.85, 0), 52, 1.8, { Color = rgb(206, 196, 178), Material = Enum.Material.Slate })
	-- A little giant tree in the middle
	disc(folder, Vector3.new(0, 0.5, 0), 15, 1.6, { Color = rgb(150, 142, 132), Material = Enum.Material.Cobblestone })
	disc(folder, Vector3.new(0, 1.2, 0), 13, 0.6, { Color = rgb(88, 64, 44), Material = Enum.Material.Ground })
	disc(folder, Vector3.new(0, 11, 0), 4.4, 20, { Color = rgb(104, 76, 52), Material = Enum.Material.Wood })
	for i = 1, 9 do
		local a = i * 2.4
		ball(folder, Vector3.new(math.sin(a) * between(2, 6), 20 + between(-2, 5), math.cos(a) * between(2, 6)), between(7, 10), { Color = rgb(70, 118, 46):Lerp(rgb(110, 156, 62), random:NextNumber()), Material = Enum.Material.LeafyGrass, CanCollide = false })
		ball(folder, Vector3.new(math.sin(a) * 2.2, 2.4 + i * 1.5, math.cos(a) * 2.2), 0.9, { Color = rgb(214, 164, 104), Material = Enum.Material.WoodPlanks })
	end
	for i, map in maps do addPortal(folder, map, (i - (#maps + 1) / 2) * 0.48) end
	addShop(folder)
	-- Trees and bushes around the square
	for i = 1, 46 do
		local a = i * 2.4
		local away = 78 + (i % 12) * 9 + between(-4, 4)
		local x, z, tall = math.sin(a) * away, math.cos(a) * away, between(16, 32)
		disc(folder, Vector3.new(x, tall / 2 - 1, z), between(1.8, 3), tall, { Color = rgb(96, 70, 48), Material = Enum.Material.Wood })
		for k = 1, 3 do ball(folder, Vector3.new(x + between(-2, 2), tall - 4 + k * 3.4, z + between(-2, 2)), between(10, 14) - k * 1.5, { Color = rgb(56, 98, 42):Lerp(rgb(116, 158, 66), random:NextNumber()), Material = Enum.Material.LeafyGrass, CanCollide = false }) end
	end
	for i = 1, 20 do -- invisible walls
		part(folder, { Name = "Edge", Size = Vector3.new(26, 60, 2), Transparency = 1, CastShadow = false, CFrame = CFrame.Angles(0, i / 20 * math.pi * 2, 0) * CFrame.new(0, 28, 74) })
	end
	local spawn = Instance.new("SpawnLocation")
	spawn.Size, spawn.CFrame = Vector3.new(14, 0.4, 8), CFrame.new(0, 0, 30)
	spawn.Anchored, spawn.Transparency, spawn.CanCollide, spawn.Neutral, spawn.Duration = true, 1, false, true, 0
	spawn.Parent = folder
	folder.Parent = parent
	return folder
end

return Lobby

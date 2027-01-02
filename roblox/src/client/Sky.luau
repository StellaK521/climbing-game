-- The sky of each map. On the way up it changes: the ground, then clouds, and at last space.

local Lighting = game:GetService("Lighting")
local Settings = require(game:GetService("ReplicatedStorage").Shared.Settings)

local Sky = {}
local atmosphere = Lighting:WaitForChild("Atmosphere") :: Atmosphere
local rgb = Color3.fromRGB

-- What the air is like at the bottom of each map
local LOW = {
	lobby = { clock = 15, density = 0.1, haze = 0.3, colour = rgb(210, 226, 210) },
	gym = { clock = 13, density = 0, haze = 0, colour = rgb(230, 230, 230) },
	tree = { clock = 14, density = 0.34, haze = 1.6, colour = rgb(206, 224, 200) },
	cliff = { clock = 15, density = 0.26, haze = 0.8, colour = rgb(206, 224, 244) },
	sea = { clock = 16.4, density = 0.36, haze = 1.6, colour = rgb(178, 202, 222) },
	snow = { clock = 12, density = 0.45, haze = 2.4, colour = rgb(226, 236, 246) },
	cap = { clock = 16.8, density = 0.28, haze = 1.2, colour = rgb(248, 222, 190) },
}
local HIGH = {
	{ at = Settings.cloudMetres * 0.6, clock = 14.5, density = 0.28, haze = 1, colour = rgb(205, 225, 245) },
	{ at = Settings.cloudMetres, clock = 15.5, density = 0.4, haze = 2.2, colour = rgb(235, 240, 250) },
	{ at = Settings.cloudMetres * 1.4, clock = 17.3, density = 0.25, haze = 1, colour = rgb(255, 214, 190) },
	{ at = Settings.spaceMetres, clock = 20, density = 0.05, haze = 0, colour = rgb(90, 90, 150) },
	{ at = Settings.spaceMetres * 1.2, clock = 24, density = 0, haze = 0, colour = rgb(40, 40, 90) },
}
local steps = { LOW.lobby }

local function ball(folder, at: Vector3, size: number, props)
	local p = Instance.new("Part")
	p.Shape = Enum.PartType.Ball
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.CanQuery = false
	p.CastShadow = false
	p.Size = Vector3.one * size
	p.CFrame = CFrame.new(at)
	for name, value in props do (p :: any)[name] = value end
	p.Parent = folder
end

local folder: Folder? = nil
-- map: nil is the lobby
function Sky.use(map)
	if map and map.practice then map = nil end -- that is in the lobby
	if folder then folder:Destroy() end
	folder = nil
	LOW[if map then map.id else "lobby"].at = 0
	-- Inside, the lamps and the windows make the light
	local inside = not map or map.id == "gym"
	Lighting.Ambient = if inside then rgb(128, 120, 110) else rgb(115, 115, 115)
	Lighting.OutdoorAmbient = if inside then rgb(120, 118, 114) else rgb(128, 133, 140)
	steps = { LOW[if map then map.id else "lobby"] }
	-- The gym has a roof, and El Capitan is a real place without a way to space
	if not map or map.id == "gym" or map.pitches then return end
	for _, step in HIGH do table.insert(steps, step) end
	local new = Instance.new("Folder")
	new.Name = "Sky"
	local random = Random.new(11)
	local scale = Settings.studsPerMetre
	for _ = 1, 34 do
		local middle = map:place(random:NextNumber(0, 7), Settings.cloudMetres * scale + random:NextNumber(-55, 45), random:NextNumber(52, 190))
		for _ = 1, 4 do
			ball(new, middle + Vector3.new(random:NextNumber(-14, 14), random:NextNumber(-3, 3), random:NextNumber(-14, 14)), random:NextNumber(12, 24),
				{ Color = rgb(250, 251, 255), Material = Enum.Material.SmoothPlastic, Transparency = 0.15 })
		end
	end
	local space = map:middle(Settings.spaceMetres * scale)
	ball(new, space + Vector3.new(170, 90, -190), 70, { Color = rgb(222, 218, 204), Material = Enum.Material.Slate })
	ball(new, space + Vector3.new(-230, 190, -120), 90, { Color = rgb(214, 126, 84), Material = Enum.Material.Sandstone })
	ball(new, space + Vector3.new(60, 320, 260), 60, { Color = rgb(92, 150, 224), Material = Enum.Material.Marble })
	new.Parent = workspace
	folder = new
end

function Sky.update(metres: number)
	local low, high = steps[#steps], steps[#steps]
	for i = 1, #steps - 1 do
		if metres < steps[i + 1].at then
			low, high = steps[i], steps[i + 1]
			break
		end
	end
	local t = if low == high then 0 else math.clamp((metres - low.at) / (high.at - low.at), 0, 1)
	local function mix(name) return low[name] + (high[name] - low[name]) * t end
	Lighting.ClockTime = mix("clock") % 24
	atmosphere.Density = mix("density")
	atmosphere.Haze = mix("haze")
	atmosphere.Color = low.colour:Lerp(high.colour, t)
end

return Sky

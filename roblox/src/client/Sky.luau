-- The sky changes on the way up: a green forest, then clouds, and at last space.

local Lighting = game:GetService("Lighting")
local Settings = require(game:GetService("ReplicatedStorage").Shared.Settings)

local Sky = {}
local atmosphere = Lighting:WaitForChild("Atmosphere") :: Atmosphere
local rgb = Color3.fromRGB

local STEPS = {
	{ at = 0, clock = 14, density = 0.34, haze = 1.6, colour = rgb(206, 224, 200) },
	{ at = Settings.cloudMetres * 0.6, clock = 14.5, density = 0.28, haze = 1, colour = rgb(205, 225, 245) },
	{ at = Settings.cloudMetres, clock = 15.5, density = 0.4, haze = 2.2, colour = rgb(235, 240, 250) },
	{ at = Settings.cloudMetres * 1.4, clock = 17.3, density = 0.25, haze = 1, colour = rgb(255, 214, 190) },
	{ at = Settings.spaceMetres, clock = 20, density = 0.05, haze = 0, colour = rgb(90, 90, 150) },
	{ at = Settings.spaceMetres * 1.2, clock = 24, density = 0, haze = 0, colour = rgb(40, 40, 90) },
}

local function ball(folder, at: Vector3, size: number, props)
	local p = Instance.new("Part")
	p.Shape = Enum.PartType.Ball
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.CanQuery = false
	p.CastShadow = false
	p.Size = Vector3.one * size
	p.Position = at
	for name, value in props do (p :: any)[name] = value end
	p.Parent = folder
end

function Sky.build()
	local folder = Instance.new("Folder")
	folder.Name = "Sky"
	local random = Random.new(11)
	local scale = Settings.studsPerMetre
	for _ = 1, 34 do
		local a, away = random:NextNumber(0, 7), random:NextNumber(48, 190)
		local middle = Vector3.new(math.sin(a) * away, Settings.cloudMetres * scale + random:NextNumber(-55, 45), math.cos(a) * away)
		for _ = 1, 4 do
			ball(folder, middle + Vector3.new(random:NextNumber(-14, 14), random:NextNumber(-3, 3), random:NextNumber(-14, 14)), random:NextNumber(12, 24),
				{ Color = rgb(250, 251, 255), Material = Enum.Material.SmoothPlastic, Transparency = 0.15 })
		end
	end
	local space = Settings.spaceMetres * scale
	ball(folder, Vector3.new(170, space + 90, -190), 70, { Color = rgb(222, 218, 204), Material = Enum.Material.Slate })
	ball(folder, Vector3.new(-230, space + 190, -120), 90, { Color = rgb(214, 126, 84), Material = Enum.Material.Sandstone })
	ball(folder, Vector3.new(60, space + 320, 260), 60, { Color = rgb(92, 150, 224), Material = Enum.Material.Marble })
	folder.Parent = workspace
end

function Sky.update(metres: number)
	local low, high = STEPS[#STEPS], STEPS[#STEPS]
	for i = 1, #STEPS - 1 do
		if metres < STEPS[i + 1].at then
			low, high = STEPS[i], STEPS[i + 1]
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

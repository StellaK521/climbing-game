-- Puts the clothes from the shop on a character. They are thin shells around the parts of the body, so they fit every avatar.

local Catalog = require(game:GetService("ReplicatedStorage").Shared.Catalog)

local Outfit = {}

local function add(holder, on: BasePart, size: Vector3, at: CFrame, colour: Color3, props)
	local p = Instance.new("Part")
	p.Size = size
	p.Color = colour
	p.Material = Enum.Material.Fabric
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Massless = true
	p.CollisionGroup = "Players"
	for name, value in props or {} do (p :: any)[name] = value end
	p.CFrame = on.CFrame * at
	local weld = Instance.new("Weld")
	weld.Part0, weld.Part1, weld.C0 = on, p, at
	weld.Parent = p
	p.Parent = holder
	return p
end

local function words(part: BasePart, face: Enum.NormalId, text: string, ink: Color3?)
	local gui = Instance.new("SurfaceGui")
	gui.Face = face
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 60
	gui.LightInfluence = 1
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(0.86, 0.5)
	label.Position = UDim2.fromScale(0.07, 0.2)
	label.BackgroundTransparency = 1
	label.Font = Enum.Font.FredokaOne
	label.TextScaled = true
	label.TextColor3 = ink or Color3.fromRGB(255, 250, 235)
	label.Text = text
	label.Parent = gui
	gui.Parent = part
end

-- A shell around a whole part of the body. "from" and "to" say which piece of it: 0 is the bottom and 1 is the top
local function shell(holder, character, name, thick, colour, from, to, props)
	local on = character:FindFirstChild(name) :: BasePart?
	if not on then return nil end
	from, to = from or 0, to or 1
	local size = on.Size
	local tall = size.Y * (to - from)
	return add(holder, on, Vector3.new(size.X + thick, tall + thick * 0.5, size.Z + thick), CFrame.new(0, size.Y * ((from + to) / 2 - 0.5), 0), colour, props)
end

local SIDES = { "Left", "Right" }
local MAKE = {}

local function top(holder, character, item, thick, arms)
	local torso = shell(holder, character, "UpperTorso", thick, item.color)
	for _, side in SIDES do
		if arms >= 1 then shell(holder, character, side .. "UpperArm", thick, item.color, if arms == 1 then 0.35 else 0, 1) end
		if arms >= 2 then shell(holder, character, side .. "LowerArm", thick, item.color) end
		if arms >= 2 and item.A then shell(holder, character, side .. "LowerArm", thick + 0.04, item.A, 0, 0.2) end
	end
	if item.A then shell(holder, character, "UpperTorso", thick + 0.03, item.A, 0.72, 0.84) end
	if torso and item.front then words(torso, Enum.NormalId.Front, item.front, item.ink) end
	if torso and item.back then words(torso, Enum.NormalId.Back, item.back, item.ink) end
	return torso
end
local function hood(holder, character, item)
	local torso = character:FindFirstChild("UpperTorso")
	if torso then add(holder, torso, Vector3.new(torso.Size.X * 0.6, 0.45, 0.4), CFrame.new(0, torso.Size.Y / 2 - 0.05, torso.Size.Z / 2 + 0.16), item.color) end
end
function MAKE.tank(holder, character, item) top(holder, character, item, 0.1, 0) end
function MAKE.tee(holder, character, item) top(holder, character, item, 0.1, 1) end
function MAKE.long(holder, character, item) top(holder, character, item, 0.1, 2) end
function MAKE.hoodie(holder, character, item) top(holder, character, item, 0.14, 2) hood(holder, character, item) end
function MAKE.jacket(holder, character, item) top(holder, character, item, 0.16, 2) hood(holder, character, item) end
function MAKE.puffer(holder, character, item) top(holder, character, item, 0.3, 2) hood(holder, character, item) end

local function bottoms(holder, character, item, thick, legs, cuff)
	shell(holder, character, "LowerTorso", thick, item.color)
	for i, side in SIDES do
		local leg = character:FindFirstChild(side .. "UpperLeg")
		shell(holder, character, side .. "UpperLeg", thick, item.color, if legs == 1 then 0.1 else 0, 1)
		if legs == 2 then
			shell(holder, character, side .. "LowerLeg", thick, item.color)
			if cuff then shell(holder, character, side .. "LowerLeg", thick + cuff, item.color, 0, 0.5) end
		end
		if item.A then
			-- A stripe down the side
			for _, name in if legs == 2 then { "UpperLeg", "LowerLeg" } else { "UpperLeg" } do
				local on = character:FindFirstChild(side .. name)
				if on then add(holder, on, Vector3.new(0.05, on.Size.Y * 0.95, 0.22), CFrame.new((if i == 1 then -1 else 1) * (on.Size.X + thick) / 2, 0.03, 0), item.A) end
			end
		end
		if item.make == "cargo" and leg then
			add(holder, leg, Vector3.new(0.16, 0.5, 0.55), CFrame.new((if i == 1 then -1 else 1) * (leg.Size.X / 2 + 0.1), -0.25, 0), item.color:Lerp(Color3.new(), 0.15))
		end
	end
end
function MAKE.pants(holder, character, item) bottoms(holder, character, item, 0.1, 2) end
function MAKE.cargo(holder, character, item) bottoms(holder, character, item, 0.16, 2) end
function MAKE.flare(holder, character, item) bottoms(holder, character, item, 0.1, 2, 0.28) end
function MAKE.wide(holder, character, item) bottoms(holder, character, item, 0.26, 2) end
function MAKE.shorts(holder, character, item) bottoms(holder, character, item, 0.16, 1) end

function MAKE.boots(holder, character, item)
	for _, side in SIDES do
		shell(holder, character, side .. "Foot", 0.28, item.color, 0, 1, { Material = Enum.Material.SmoothPlastic })
		shell(holder, character, side .. "LowerLeg", 0.3, item.color, 0, 0.35, { Material = Enum.Material.SmoothPlastic })
		shell(holder, character, side .. "Foot", 0.34, Color3.fromRGB(30, 30, 34), -0.3, 0.1, { Material = Enum.Material.SmoothPlastic })
	end
end

local BALL = { Shape = Enum.PartType.Ball }
-- Things on the head. All sizes go with the size of the head
local function onHead(make)
	return function(holder, character, item)
		local head = character:FindFirstChild("Head") :: BasePart?
		if not head then return end
		local s = head.Size.Y / 1.2
		make(function(x, y, z, sx, sy, sz, colour, props, turn)
			return add(holder, head, Vector3.new(sx, sy, sz) * s, CFrame.new(Vector3.new(x, y, z) * s) * (turn or CFrame.new()), colour, props)
		end, item)
	end
end
MAKE.beanie = onHead(function(put, item)
	put(0, 0.3, 0, 1.36, 1.36, 1.36, item.color, BALL)
	put(0, 0.32, 0, 0.32, 1.44, 1.44, item.color:Lerp(Color3.new(), 0.12), { Shape = Enum.PartType.Cylinder }, CFrame.Angles(0, 0, math.pi / 2))
end)
MAKE.cap = onHead(function(put, item)
	put(0, 0.28, 0, 1.36, 1.36, 1.36, item.color, BALL)
	put(0, 0.3, -0.85, 1, 0.1, 0.75, item.A)
end)
MAKE.bucket = onHead(function(put, item)
	local round, up = { Shape = Enum.PartType.Cylinder }, CFrame.Angles(0, 0, math.pi / 2)
	put(0, 0.58, 0, 0.56, 1.36, 1.36, item.color, round, up)
	put(0, 0.3, 0, 0.14, 1.95, 1.95, item.color:Lerp(Color3.new(), 0.1), round, up)
end)
MAKE.fur = onHead(function(put, item)
	for i = 0, 7 do
		local a = i / 8 * math.pi * 2
		put(math.sin(a) * 0.52, 0.42, math.cos(a) * 0.52, 0.62, 0.62, 0.62, item.color:Lerp(Color3.new(1, 1, 1), i % 2 * 0.1), BALL)
	end
	put(0, 0.66, 0, 1.1, 1.1, 1.1, item.color, BALL)
end)
MAKE.frog = onHead(function(put, item)
	put(0, 0.3, 0, 1.4, 1.4, 1.4, item.color, BALL)
	for _, x in { -0.4, 0.4 } do
		put(x, 0.95, -0.2, 0.46, 0.46, 0.46, item.color, BALL)
		put(x, 1, -0.33, 0.3, 0.3, 0.3, Color3.new(1, 1, 1), BALL)
		put(x, 1, -0.45, 0.14, 0.14, 0.14, Color3.new(0, 0, 0), BALL)
	end
end)
MAKE.flower = onHead(function(put, item)
	for i = 0, 4 do
		local a = i / 5 * math.pi * 2
		put(0.62, 0.35 + math.sin(a) * 0.2, -0.15 + math.cos(a) * 0.2, 0.28, 0.28, 0.28, item.color, BALL)
	end
	put(0.72, 0.35, -0.15, 0.2, 0.2, 0.2, Color3.fromRGB(255, 220, 80), BALL)
end)
MAKE.shades = onHead(function(put, item)
	local shiny = { Material = Enum.Material.Glass }
	for _, x in { -0.28, 0.28 } do
		put(x, 0.12, -0.63, 0.48, 0.3, 0.08, item.color, shiny)
		put(x * 2.25, 0.18, -0.3, 0.06, 0.08, 0.7, item.A)
	end
	put(0, 0.2, -0.64, 1.1, 0.07, 0.08, item.A)
end)
MAKE.goggles = onHead(function(put, item)
	put(0, 0.14, -0.62, 1.12, 0.5, 0.16, item.A)
	put(0, 0.14, -0.67, 0.98, 0.38, 0.12, item.color, { Material = Enum.Material.Glass, Reflectance = 0.25 })
	put(0, 0.16, 0, 0.2, 1.34, 1.34, item.A, { Shape = Enum.PartType.Cylinder }, CFrame.Angles(0, 0, math.pi / 2))
end)

-- Dresses the character again from what the player wears and has
function Outfit.apply(player: Player)
	local character = player.Character
	if not character or not character:FindFirstChild("Head") then return end
	local old = character:FindFirstChild("ClimbingOutfit")
	if old then old:Destroy() end
	local holder = Instance.new("Model")
	holder.Name = "ClimbingOutfit"
	local onSnow = player:GetAttribute("Map") == "snow"
	local hat = false
	for _, slot in Catalog.slots do
		local item = Catalog.byId[player:GetAttribute("Wear_" .. slot[1]) or ""]
		if item and (item.slot ~= "boots" or onSnow) then
			MAKE[item.make](holder, character, item)
			if item.slot == "hat" then hat = item.make ~= "flower" end
		end
	end
	-- Climbing shoes, if there are no boots over them
	local pair = math.ceil((player:GetAttribute("Shoes") or 0) / 5)
	if pair > 0 and not (onSnow and player:GetAttribute("Wear_boots")) then
		for _, side in SIDES do
			shell(holder, character, side .. "Foot", 0.14, Catalog.shoes[pair], 0, 1, { Material = Enum.Material.SmoothPlastic })
			shell(holder, character, side .. "Foot", 0.18, Color3.fromRGB(28, 28, 30), 0, 0.3, { Material = Enum.Material.Rubber })
		end
	end
	-- The chalk bag hangs at the back
	local bag, hips = math.floor((player:GetAttribute("Chalk") or 0) / 5), character:FindFirstChild("LowerTorso") :: BasePart?
	if bag > 0 and hips then
		local at = CFrame.new(0, -0.05, hips.Size.Z / 2 + 0.32)
		add(holder, hips, Vector3.new(0.6, 0.6, 0.6), at * CFrame.Angles(0, 0, math.pi / 2), Catalog.bags[bag], { Shape = Enum.PartType.Cylinder })
		add(holder, hips, Vector3.new(0.12, 0.66, 0.66), at * CFrame.new(0, 0.3, 0) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(30, 30, 34), { Shape = Enum.PartType.Cylinder })
		add(holder, hips, Vector3.new(0.08, 0.5, 0.5), at * CFrame.new(0, 0.35, 0) * CFrame.Angles(0, 0, math.pi / 2), Color3.new(1, 1, 1), { Shape = Enum.PartType.Cylinder })
	end
	holder.Parent = character
	-- The avatar's own hats would stick out through a hat from the shop
	for _, thing in character:GetChildren() do
		if thing:IsA("Accessory") and thing.AccessoryType == Enum.AccessoryType.Hat then
			local handle = thing:FindFirstChild("Handle")
			if handle then handle.Transparency = if hat then 1 else 0 end
		end
	end
end

return Outfit

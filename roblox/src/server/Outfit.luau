-- Puts the clothes from the shop on a character. They are thin shells around the parts of the body, so they fit every avatar.

local Catalog = require(game:GetService("ReplicatedStorage").Shared.Catalog)

local Outfit = {}

local function fix(p: BasePart, holder, on: BasePart, at: CFrame, colour: Color3, props)
	p.Color = colour
	p.Material = Enum.Material.SmoothPlastic
	p.Transparency = 0
	p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch, p.Massless = false, false, false, false, true
	p.CollisionGroup = "Players"
	for name, value in props or {} do (p :: any)[name] = value end
	p.CFrame = on.CFrame * at
	local weld = Instance.new("Weld")
	weld.Part0, weld.Part1, weld.C0 = on, p, at
	weld.Parent = p
	p.Parent = holder
	return p
end
local function add(holder, on: BasePart, size: Vector3, at: CFrame, colour: Color3, props)
	local p = Instance.new("Part")
	p.Size = size
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	return fix(p, holder, on, at, colour, props)
end
-- An egg shape of any size
local function egg(holder, on: BasePart, size: Vector3, at: CFrame, colour: Color3, props)
	local p = add(holder, on, size, at, colour, props)
	local mesh = Instance.new("SpecialMesh")
	mesh.MeshType = Enum.MeshType.Sphere
	mesh.Parent = p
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

-- A piece of cloth around a part of the body: a copy of that part, a bit bigger. So it has the same shape as the avatar
-- and not the shape of a box. "from" and "to" say which piece of it: 0 is the bottom and 1 is the top
local function wrap(holder, character, name, wide, colour, from, to, props)
	local on = character:FindFirstChild(name) :: BasePart?
	if not on then return nil end
	from, to = from or 0, to or 1
	local p = on:Clone()
	p.Name = "Cloth"
	for _, child in p:GetChildren() do
		if not child:IsA("DataModelMesh") then child:Destroy() end -- no joints, and no picture of skin
	end
	if p:IsA("MeshPart") then p.TextureID = "" end
	local tall = (to - from) * on.Size.Y
	p.Size = Vector3.new(on.Size.X * wide, if to - from > 0.99 then tall * 1.03 else tall, on.Size.Z * wide)
	return fix(p, holder, on, CFrame.new(0, on.Size.Y * ((from + to) / 2 - 0.5), 0), colour, props)
end

local SIDES = { "Left", "Right" }
local MAKE = {}
local function darker(c: Color3, much: number): Color3 return c:Lerp(Color3.fromRGB(20, 18, 30), much) end
local function lighter(c: Color3, much: number): Color3 return c:Lerp(Color3.new(1, 1, 1), much) end

-- arms: 0 is none, 1 is short and 2 is long sleeves. Gives a function that puts something small on the chest: x and y go
-- from -1 to 1 over the chest, and "out" is how far in front of it
local function top(holder, character, item, wide, arms)
	local torso = character:FindFirstChild("UpperTorso") :: BasePart
	if not torso then return nil end
	wrap(holder, character, "UpperTorso", wide, item.color)
	for _, side in SIDES do
		if arms == 1 then
			wrap(holder, character, side .. "UpperArm", wide + 0.04, item.color, 0.2, 1)
			wrap(holder, character, side .. "UpperArm", wide + 0.06, darker(item.color, 0.1), 0.18, 0.26)
		elseif arms == 2 then
			wrap(holder, character, side .. "UpperArm", wide + 0.02, item.color)
			wrap(holder, character, side .. "LowerArm", wide + 0.02, item.color)
			wrap(holder, character, side .. "LowerArm", wide + 0.07, item.A or darker(item.color, 0.15), 0, 0.16)
		end
	end
	local size = torso.Size
	local function front(w, h, x, y, out, colour, turn, props)
		return add(holder, torso, Vector3.new(w, h, 0.05), CFrame.new(x * size.X / 2, y * size.Y / 2, -size.Z * wide / 2 - out) * CFrame.Angles(0, 0, turn or 0), colour, props)
	end
	for _, at in { { item.front, -1 }, { item.back, 1 } } do
		if at[1] then
			local sheet = add(holder, torso, Vector3.new(size.X * 0.8, size.Y * 0.6, 0.02), CFrame.new(0, size.Y * 0.1, at[2] * (size.Z * wide / 2 + 0.03)), item.color, { Transparency = 1 })
			words(sheet, if at[2] < 0 then Enum.NormalId.Front else Enum.NormalId.Back, at[1], item.ink)
		end
	end
	return front, torso, size
end
-- The band at the bottom of a sweater or a jacket, over the hips
local function hem(holder, character, wide, colour) wrap(holder, character, "LowerTorso", wide, colour, 0.45, 1) end
local function neck(holder, torso, size, wide, tall, colour, up)
	return egg(holder, torso, Vector3.new(size.X * wide, tall, size.Z * 0.98), CFrame.new(0, size.Y / 2 + up, 0.03), colour)
end

function MAKE.tank(holder, character, item)
	local _, torso, size = top(holder, character, item, 1.05, 0)
	if torso then neck(holder, torso, size, 0.56, 0.16, item.A or darker(item.color, 0.15), 0) end
end
function MAKE.tee(holder, character, item)
	local _, torso, size = top(holder, character, item, 1.06, 1)
	if torso then neck(holder, torso, size, 0.52, 0.18, darker(item.color, 0.1), 0.01) end
	hem(holder, character, 1.08, item.color)
end
function MAKE.long(holder, character, item)
	local _, torso, size = top(holder, character, item, 1.06, 2)
	if torso then neck(holder, torso, size, 0.52, 0.18, darker(item.color, 0.15), 0.01) end
	hem(holder, character, 1.08, item.color)
end
function MAKE.hoodie(holder, character, item)
	local front, torso, size = top(holder, character, item, 1.1, 2)
	if not front then return end
	hem(holder, character, 1.15, darker(item.color, 0.12))
	-- The hood lies on the back, and there are buttons, a pocket and two strings
	egg(holder, torso, Vector3.new(size.X * 0.72, 0.62, 0.62), CFrame.new(0, size.Y / 2 - 0.02, size.Z * 0.5 + 0.06), item.color)
	egg(holder, torso, Vector3.new(size.X * 0.5, 0.3, 0.4), CFrame.new(0, size.Y / 2 + 0.16, size.Z * 0.46), darker(item.color, 0.45))
	neck(holder, torso, size, 0.6, 0.26, darker(item.color, 0.12), 0.02)
	front(0.2, size.Y * 0.86, 0, 0, -0.01, darker(item.color, 0.16))
	for i = 0, 3 do front(0.1, 0.1, 0, 0.62 - i * 0.38, 0.02, Color3.fromRGB(240, 238, 230)) end
	for _, x in { -1, 1 } do
		front(size.X * 0.27, 0.42, x * 0.38, -0.58, -0.005, darker(item.color, 0.1), x * -0.12)
		front(0.05, 0.5, x * 0.2, 0.5, 0.01, Color3.fromRGB(245, 243, 236))
	end
end
local function jacket(holder, character, item, wide)
	local front, torso, size = top(holder, character, item, wide, 2)
	if not front then return end
	local second = item.A or darker(item.color, 0.3)
	hem(holder, character, wide + 0.05, second)
	-- A high collar, a zip, shoulders in the second colour and two slanted pockets
	neck(holder, torso, size, 0.58, 0.5, second, 0.06)
	egg(holder, torso, Vector3.new(size.X * 0.46, 0.2, size.Z * 0.8), CFrame.new(0, size.Y / 2 + 0.24, 0.03), darker(second, 0.45))
	wrap(holder, character, "UpperTorso", wide + 0.025, second, 0.74, 1)
	return front, torso, size, second
end
local function zip(front, size, item, second, out)
	front(0.07, size.Y * 0.98, 0, 0, out, darker(second, 0.4))
	front(0.09, 0.16, 0, 0.72, out + 0.03, Color3.fromRGB(222, 224, 228), 0, { Material = Enum.Material.Metal })
	for _, x in { -1, 1 } do front(0.05, size.Y * 0.28, x * 0.55, -0.45, out - 0.01, darker(item.color, 0.5), x * -0.3) end
end
function MAKE.jacket(holder, character, item)
	local front, _, size, second = jacket(holder, character, item, 1.1)
	if front then zip(front, size, item, second, 0.01) end
end
function MAKE.puffer(holder, character, item)
	local front, torso, size, second = jacket(holder, character, item, 1.1)
	if not front then return end
	-- Quilted: thick soft bands around the body and the arms, with a seam between them
	local function bands(name, count, much)
		for i = 0, count - 1 do
			local from, tall = i / count, 1 / count
			wrap(holder, character, name, much - 0.05, item.color, from + tall * 0.06, from + tall * 0.94)
			wrap(holder, character, name, much, lighter(item.color, 0.05), from + tall * 0.2, from + tall * 0.8)
		end
	end
	bands("UpperTorso", 4, 1.24)
	for _, side in SIDES do
		bands(side .. "UpperArm", 3, 1.26)
		bands(side .. "LowerArm", 2, 1.24)
	end
	zip(front, size, item, second, size.Z * 0.08)
end

-- low: how wide the lower leg is at the bottom
local function bottoms(holder, character, item, wide, low)
	local c = item.color
	wrap(holder, character, "LowerTorso", wide, c)
	wrap(holder, character, "LowerTorso", wide + 0.02, darker(c, 0.2), 0.78, 0.98)
	for i, side in SIDES do
		local out = if i == 1 then -1 else 1
		local upper, lower = character:FindFirstChild(side .. "UpperLeg") :: BasePart?, character:FindFirstChild(side .. "LowerLeg") :: BasePart?
		if not upper or not lower then continue end
		if low then
			wrap(holder, character, side .. "UpperLeg", wide + 0.02, c)
			wrap(holder, character, side .. "LowerLeg", wide + 0.02, c)
			-- Wider and wider to the bottom
			for k = 1, 8 do
				local w = wide + 0.02 + (low - wide) * k / 8
				if low > wide + 0.05 then wrap(holder, character, side .. "LowerLeg", w, c, 0.02, 0.96 - k * 0.1) end
			end
			wrap(holder, character, side .. "LowerLeg", math.max(low, wide) + 0.05, darker(c, 0.15), 0.01, 0.09)
		else -- shorts
			wrap(holder, character, side .. "UpperLeg", wide + 0.06, c, 0.12, 1)
			wrap(holder, character, side .. "UpperLeg", wide + 0.09, item.A or darker(c, 0.15), 0.1, 0.18)
		end
		-- The edge of a pocket, and a stripe down the side
		add(holder, upper, Vector3.new(0.3, 0.04, 0.04), CFrame.new(out * upper.Size.X * 0.2, upper.Size.Y * 0.34, -upper.Size.Z * wide / 2 - 0.01) * CFrame.Angles(0, 0, out * 0.6), darker(c, 0.4))
		if item.A and low then
			for _, on in { upper, lower } do egg(holder, on, Vector3.new(0.1, on.Size.Y * 1.04, 0.24), CFrame.new(out * on.Size.X * (wide + 0.02) / 2, 0, 0), item.A) end
		end
		if item.make == "cargo" then
			egg(holder, upper, Vector3.new(0.3, 0.62, 0.66), CFrame.new(out * upper.Size.X * 0.52, -upper.Size.Y * 0.2, 0), darker(c, 0.1))
			add(holder, upper, Vector3.new(0.1, 0.14, 0.5), CFrame.new(out * (upper.Size.X * 0.52 + 0.13), -upper.Size.Y * 0.2 + 0.18, 0), darker(c, 0.25))
		end
	end
end
function MAKE.pants(holder, character, item) bottoms(holder, character, item, 1.05, 1.07) end
function MAKE.cargo(holder, character, item) bottoms(holder, character, item, 1.12, 1.16) end
function MAKE.flare(holder, character, item) bottoms(holder, character, item, 1.05, 1.42) end
function MAKE.wide(holder, character, item) bottoms(holder, character, item, 1.14, 1.3) end
function MAKE.shorts(holder, character, item) bottoms(holder, character, item, 1.1, nil) end

local BLACK = Color3.fromRGB(30, 30, 34)
function MAKE.boots(holder, character, item)
	for _, side in SIDES do
		local foot, leg = character:FindFirstChild(side .. "Foot") :: BasePart?, character:FindFirstChild(side .. "LowerLeg") :: BasePart?
		if not foot or not leg then continue end
		wrap(holder, character, side .. "Foot", 1.2, item.color)
		wrap(holder, character, side .. "LowerLeg", 1.2, item.color, 0, 0.36)
		wrap(holder, character, side .. "LowerLeg", 1.24, darker(item.color, 0.35), 0.32, 0.4)
		add(holder, foot, Vector3.new(foot.Size.X * 1.22, 0.14, foot.Size.Z * 1.22), CFrame.new(0, -foot.Size.Y / 2 - 0.02, 0), BLACK)
		add(holder, leg, Vector3.new(0.07, leg.Size.Y * 0.34, 0.05), CFrame.new(0, -leg.Size.Y * 0.31, -leg.Size.Z * 0.61), BLACK)
		for i = 0, 3 do add(holder, foot, Vector3.new(0.08, 0.1, 0.08), CFrame.new((i % 2 - 0.5) * foot.Size.X * 0.6, -foot.Size.Y / 2 - 0.12, (i / 3 - 0.5) * foot.Size.Z * 0.8), Color3.fromRGB(190, 194, 200), { Material = Enum.Material.Metal }) end
	end
end

-- The avatar's own clothes would stick out through the ones from the shop, so they are hidden while you wear those
local T = Enum.AccessoryType
local OWN = {
	top = { [T.Shirt] = true, [T.TShirt] = true, [T.Jacket] = true, [T.Sweater] = true, [T.Front] = true, [T.Neck] = true },
	pants = { [T.Pants] = true, [T.Shorts] = true, [T.DressSkirt] = true },
	hat = { [T.Hat] = true },
	eyes = { [T.Eyebrow] = false },
	shoes = { [T.LeftShoe] = true, [T.RightShoe] = true },
}
local function hideOwn(character: Model, wears)
	for _, thing in character:GetChildren() do
		if thing:IsA("Accessory") then
			local handle = thing:FindFirstChild("Handle")
			if handle then
				local hidden = false
				for slot, kinds in OWN do
					if wears[slot] and kinds[thing.AccessoryType] then hidden = true end
				end
				handle.Transparency = if hidden then 1 else 0
			end
		elseif thing:IsA("Shirt") or thing:IsA("Pants") or thing:IsA("ShirtGraphic") then
			-- A picture on the skin. It comes back when you take the clothes off
			local name = if thing:IsA("Shirt") then "ShirtTemplate" elseif thing:IsA("Pants") then "PantsTemplate" else "Graphic"
			if thing:GetAttribute("Own") == nil then thing:SetAttribute("Own", (thing :: any)[name]) end
			local slot = if thing:IsA("Pants") then "pants" else "top";
			(thing :: any)[name] = if wears[slot] then "" else thing:GetAttribute("Own")
		end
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
	local wears = {}
	for _, slot in Catalog.slots do
		local item = Catalog.byId[player:GetAttribute("Wear_" .. slot[1]) or ""]
		if item and (item.slot ~= "boots" or onSnow) then
			MAKE[item.make](holder, character, item)
			wears[item.slot] = item.make ~= "flower"
			if item.slot == "boots" then wears.shoes = true end
		end
	end
	-- Climbing shoes, if there are no boots over them
	local pair = math.ceil((player:GetAttribute("Shoes") or 0) / 5)
	if pair > 0 and not (onSnow and player:GetAttribute("Wear_boots")) then
		for _, side in SIDES do
			local foot = character:FindFirstChild(side .. "Foot") :: BasePart?
			if not foot then continue end
			wears.shoes = true
			wrap(holder, character, side .. "Foot", 1.1, Catalog.shoes[pair])
			wrap(holder, character, side .. "Foot", 1.14, BLACK, 0, 0.34)
			egg(holder, foot, Vector3.new(foot.Size.X * 1.12, foot.Size.Y * 0.9, foot.Size.Z * 0.4), CFrame.new(0, -foot.Size.Y * 0.05, -foot.Size.Z * 0.38), BLACK)
			add(holder, foot, Vector3.new(foot.Size.X * 1.14, foot.Size.Y * 0.2, 0.2), CFrame.new(0, foot.Size.Y * 0.44, -foot.Size.Z * 0.05), lighter(Catalog.shoes[pair], 0.5))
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
	hideOwn(character, wears)
end

return Outfit

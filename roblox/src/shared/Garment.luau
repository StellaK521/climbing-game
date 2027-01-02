-- Clothes as they hang in the climbing shop, and on the cards of the shop window. They are made of many small flat
-- pieces that follow the outline of the real thing, with folds in them. What you wear yourself is made in Outfit.

local Garment = {}

local V = Vector3.new
local rgb = Color3.fromRGB
local SMOOTH = Enum.Material.SmoothPlastic

local function finish(p, colour, material)
	p.Anchored = true
	p.CanCollide, p.CanTouch, p.CanQuery = false, false, false
	p.CastShadow = false
	p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
	p.Color, p.Material = colour, material or SMOOTH
end
local function box(parent, size, at, colour, material)
	local p = Instance.new("Part")
	finish(p, colour, material)
	p.Size, p.CFrame = size, at
	p.Parent = parent
	return p
end
local function egg(parent, size, at, colour, material)
	local p = box(parent, size, at, colour, material)
	local mesh = Instance.new("SpecialMesh")
	mesh.MeshType = Enum.MeshType.Sphere
	mesh.Parent = p
	return p
end
local function rod(parent, long, thick, at, colour, material)
	local p = box(parent, V(long, thick, thick), at, colour, material)
	p.Shape = Enum.PartType.Cylinder
	return p
end
local UP = CFrame.Angles(0, 0, math.pi / 2)

-- A flat triangle of this thickness, made of two wedges. "out" says which side is its front
function Garment.triangle(parent, a: Vector3, b: Vector3, c: Vector3, out: Vector3, thick: number, colour: Color3, material, loose: boolean?)
	local ab, ac, bc = (b - a).Magnitude, (c - a).Magnitude, (c - b).Magnitude
	if ab > ac and ab > bc then a, c = c, a elseif ac > bc and ac > ab then a, b = b, a end
	local right = (c - a):Cross(b - a).Unit
	local back = (c - b).Unit
	local up = back:Cross(right).Unit
	local high = math.abs((b - a):Dot(up))
	local inside = -(if right:Dot(out) > 0 then right else -right) * thick / 2
	for _, w in { { b, right, back }, { c, -right, -back } } do
		local p = Instance.new("WedgePart")
		finish(p, colour, material)
		if not loose then p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = true, true, true, true end
		p.Size = V(thick, math.max(high, 0.05), math.max(math.abs((w[1] - a):Dot(back)), 0.05))
		p.CFrame = CFrame.fromMatrix((a + w[1]) / 2 + inside, w[2], up, w[3])
		p.Parent = parent
	end
end

-- Draws pieces of cloth between points { x, y, z } on both sides of the middle, or only on one
local function cloth(parent, at: CFrame, s: number, list, thick, sides)
	for _, side in sides or { -1, 1 } do
		for _, t in list do
			local function spot(p) return (at * CFrame.new(p[1] * side * s, p[2] * s, p[3] * s)).Position end
			Garment.triangle(parent, spot(t[1]), spot(t[2]), spot(t[3]), at.ZVector, thick * s, t[4], SMOOTH, true)
		end
	end
end
local function darker(c: Color3, much: number): Color3 return c:Lerp(rgb(20, 18, 30), much) end
local function lighter(c: Color3, much: number): Color3 return c:Lerp(rgb(255, 255, 255), much) end

-- "at" is where the hanger hangs, and the front is +Z
local function top(parent, at: CFrame, item, s: number)
	local c, second = item.color, item.A or darker(item.color, 0.25)
	local long = item.make ~= "tee" and item.make ~= "tank"
	local thick = if item.make == "puffer" then 0.42 elseif item.warm or item.make == "hoodie" then 0.3 else 0.16
	local puff = thick * 0.5
	local low = if item.make == "tank" then { 0, -0.42, puff } else { 0, -0.2, puff }
	local neck = { 0.21, -0.02, 0 }
	local shoulder = if item.make == "tank" then { 0.34, -0.06, 0 } else { 0.54, -0.12, 0 }
	local pit = { 0.56, -0.58, 0 }
	local fold, middle = { 0.3, -0.8, puff + 0.07 }, { 0, -0.85, puff + 0.02 }
	local hem, hemFold, hemMiddle = { 0.58, -1.62, 0 }, { 0.3, -1.65, puff - 0.02 }, { 0, -1.66, puff + 0.05 }
	local yoke = if item.A and item.warm then item.A else c
	local list = {
		{ low, neck, shoulder, yoke }, { low, shoulder, fold, yoke }, { shoulder, pit, fold, c }, { low, fold, middle, c },
		{ fold, pit, hem, darker(c, 0.06) }, { fold, hem, hemFold, c }, { fold, hemFold, middle, lighter(c, 0.04) }, { middle, hemFold, hemMiddle, c },
	}
	if item.make ~= "tank" then
		if long then
			local elbowOut, elbowIn, out, inn = { 0.86, -0.78, 0.05 }, { 0.62, -0.86, 0.02 }, { 0.93, -1.52, 0.08 }, { 0.68, -1.56, 0.08 }
			for _, t in { { shoulder, elbowOut, elbowIn, c }, { shoulder, elbowIn, pit, darker(c, 0.08) }, { elbowOut, out, inn, c }, { elbowOut, inn, elbowIn, darker(c, 0.05) } } do table.insert(list, t) end
		else
			local out, inn = { 0.95, -0.56, 0.02 }, { 0.72, -0.74, 0.02 }
			table.insert(list, { shoulder, out, inn, c })
			table.insert(list, { shoulder, inn, pit, darker(c, 0.08) })
		end
	end
	cloth(parent, at, s, list, thick)
	local function put(size, x, y, z, colour, turn) return box(parent, size * s, at * CFrame.new(x * s, y * s, z * s) * (turn or CFrame.new()), colour) end
	local function round(size, x, y, z, colour, turn) return egg(parent, size * s, at * CFrame.new(x * s, y * s, z * s) * (turn or CFrame.new()), colour) end
	local front = puff + 0.05
	if long then
		for _, x in { -1, 1 } do round(V(0.34, 0.16, thick * 0.9 + 0.06), x * 0.8, -1.53, 0.08 - thick / 2, second) end
	end
	if item.make == "puffer" then
		for i = 0, 4 do round(V(1.22, 0.36, 0.5), 0, -0.35 - i * 0.3, -0.02, if i % 2 == 0 then c else lighter(c, 0.06)) end
		for i = 0, 3 do for _, x in { -1, 1 } do round(V(0.42, 0.42, 0.42), x * (0.64 + i * 0.07), -0.38 - i * 0.32, -0.06, c) end end
		front = 0.24
	end
	if item.make == "jacket" or item.make == "puffer" then
		-- A high collar, a zip and two slanted pockets
		round(V(0.56, 0.4, 0.42), 0, 0.02, -thick / 2, second)
		round(V(0.42, 0.14, 0.3), 0, 0.17, -thick / 2, darker(second, 0.4))
		put(V(0.045, 1.5, 0.04), 0, -0.88, front, darker(second, 0.35))
		put(V(0.06, 0.1, 0.05), 0, -0.2, front + 0.02, rgb(220, 222, 226))
		for _, x in { -1, 1 } do put(V(0.035, 0.34, 0.04), x * 0.33, -1.14, front - 0.01, darker(c, 0.45), CFrame.Angles(0, 0, x * -0.3)) end
	elseif item.make == "hoodie" then
		round(V(0.74, 0.46, 0.42), 0, 0.02, -thick / 2 - 0.08, c)
		round(V(0.42, 0.28, 0.3), 0, 0, -0.02, darker(c, 0.5))
		put(V(0.64, 0.34, 0.05), 0, -1.26, front - 0.02, darker(c, 0.12))
		put(V(0.12, 1, 0.04), 0, -0.68, front - 0.01, darker(c, 0.18))
		for i = 0, 3 do rod(parent, 0.03 * s, 0.07 * s, at * CFrame.new(0, (-0.35 - i * 0.22) * s, (front + 0.025) * s) * CFrame.Angles(0, math.pi / 2, 0), rgb(240, 238, 230)) end
		for _, x in { -0.13, 0.13 } do put(V(0.03, 0.34, 0.03), x, -0.36, front + 0.02, rgb(245, 243, 236)) end
	else
		-- The ribbed edge of the neck
		for _, x in { -1, 1 } do put(V(0.26, 0.05, 0.1), x * 0.1, if item.make == "tank" then -0.28 else -0.13, puff * 0.6, second, CFrame.Angles(0, 0, x * (if item.make == "tank" then 1.05 else 0.72))) end
	end
	if item.front or item.back then
		local sheet = put(V(0.84, 0.5, 0.02), 0, -0.68, front + 0.05, c)
		sheet.Transparency = 1
		local gui = Instance.new("SurfaceGui")
		gui.Face = Enum.NormalId.Back
		gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
		gui.PixelsPerStud, gui.LightInfluence = 80, 1
		local label = Instance.new("TextLabel")
		label.Size, label.BackgroundTransparency = UDim2.fromScale(1, 1), 1
		label.FontFace = Font.fromEnum(Enum.Font.FredokaOne)
		label.TextScaled, label.Text, label.TextColor3 = true, item.front or item.back, item.ink or rgb(246, 241, 220)
		label.Parent = gui
		gui.Parent = sheet
	end
	-- The hanger
	for _, x in { -1, 1 } do rod(parent, 0.58 * s, 0.05 * s, at * CFrame.new(x * 0.26 * s, 0.05 * s, -0.08 * s) * CFrame.Angles(0, 0, x * -0.35), rgb(196, 148, 92), Enum.Material.Wood) end
	rod(parent, 0.3 * s, 0.035 * s, at * CFrame.new(0, 0.26 * s, -0.08 * s) * UP, rgb(170, 172, 176), Enum.Material.Metal)
end

local function bottom(parent, at: CFrame, item, s: number)
	local c = item.color
	local short = item.make == "shorts"
	local low = if short then -1.25 else -2.55
	local wide = if item.make == "flare" then 0.78 elseif item.make == "wide" then 0.7 elseif item.make == "cargo" then 0.64 elseif short then 0.68 else 0.56
	local thick = if item.warm then 0.3 else 0.18
	local w0, w1, hip, crotch = { 0, 0, 0.06 }, { 0.5, 0, 0 }, { 0.56, -0.5, 0 }, { 0, -0.78, 0.03 }
	local knee, kneeOut, kneeIn = { 0.33, low * 0.55, 0.12 }, { if short then 0.62 else math.max(0.52, wide - 0.14), low * 0.58, 0 }, { 0.1, low * 0.6 - 0.1, 0 }
	local out, middle, inn = { wide, low, 0 }, { (wide + 0.12) / 2, low - 0.03, 0.1 }, { 0.12, low, 0 }
	cloth(parent, at, s, {
		{ w0, w1, knee, c }, { w1, hip, knee, darker(c, 0.05) }, { w0, knee, crotch, lighter(c, 0.04) }, { hip, kneeOut, knee, c }, { crotch, knee, kneeIn, darker(c, 0.1) },
		{ knee, kneeOut, out, darker(c, 0.05) }, { knee, out, middle, c }, { knee, middle, inn, lighter(c, 0.04) }, { knee, inn, kneeIn, darker(c, 0.08) },
	}, thick)
	local function put(size, x, y, z, colour, turn) return box(parent, size * s, at * CFrame.new(x * s, y * s, z * s) * (turn or CFrame.new()), colour) end
	put(V(1.04, 0.15, thick + 0.08), 0, -0.04, -thick / 2 + 0.05, darker(c, 0.2))
	put(V(0.03, 0.42, 0.03), 0, -0.3, 0.07, darker(c, 0.35))
	rod(parent, 0.03 * s, 0.07 * s, at * CFrame.new(0, -0.04 * s, 0.11 * s) * CFrame.Angles(0, math.pi / 2, 0), rgb(214, 186, 120), Enum.Material.Metal)
	for _, x in { -1, 1 } do
		put(V(0.24, 0.03, 0.03), x * 0.36, -0.28, 0.07, darker(c, 0.35), CFrame.Angles(0, 0, x * 0.7))
		if item.A then put(V(0.06, math.abs(low) * 0.96, thick * 0.7), x * ((0.53 + wide) / 2 + 0.01), low / 2, -thick / 2, item.A, CFrame.Angles(0, 0, x * math.atan2(wide - 0.5, -low))) end
		if item.make == "cargo" then put(V(0.3, 0.38, 0.1), x * 0.46, low * 0.5, 0.06, darker(c, 0.12)) end
	end
end

local function hat(parent, at: CFrame, item, s: number)
	local c, second = item.color, item.A or darker(item.color, 0.15)
	local function round(size, x, y, z, colour, turn) return egg(parent, size * s, at * CFrame.new(x * s, y * s, z * s) * (turn or CFrame.new()), colour) end
	local function ring(tall, wide, y, colour) return rod(parent, tall * s, wide * s, at * CFrame.new(0, y * s, 0) * UP, colour) end
	if item.make == "beanie" then
		round(V(0.94, 0.9, 0.94), 0, 0.2, 0, c)
		for i = 0, 9 do -- ribs
			local a = i / 10 * math.pi * 2
			round(V(0.2, 0.72, 0.14), math.sin(a) * 0.39, 0.24, math.cos(a) * 0.39, if i % 2 == 0 then lighter(c, 0.06) else c, CFrame.Angles(0, a, 0) * CFrame.Angles(-0.25, 0, 0))
		end
		ring(0.34, 1.04, -0.1, darker(c, 0.1))
	elseif item.make == "cap" then
		round(V(0.95, 0.8, 0.98), 0, 0.25, 0, c)
		ring(0.26, 0.95, 0.05, c)
		round(V(0.74, 0.09, 0.9), 0, -0.04, 0.5, second, CFrame.Angles(0.12, 0, 0))
		round(V(0.12, 0.08, 0.12), 0, 0.64, 0, second)
	elseif item.make == "bucket" then
		ring(0.46, 0.84, 0.18, c)
		round(V(0.84, 0.2, 0.84), 0, 0.41, 0, c)
		ring(0.07, 0.88, -0.02, darker(c, 0.25))
		round(V(1.35, 0.26, 1.35), 0, -0.07, 0, darker(c, 0.06))
	elseif item.make == "fur" then
		round(V(0.95, 0.85, 0.95), 0, 0.15, 0, c)
		for i = 0, 11 do
			local a = i / 12 * math.pi * 2
			round(V(0.38, 0.42, 0.34), math.sin(a) * 0.42, -0.02, math.cos(a) * 0.42, lighter(c, i % 3 * 0.07))
		end
	elseif item.make == "frog" then
		round(V(1, 0.95, 1), 0, 0.05, 0, c)
		for _, x in { -0.28, 0.28 } do
			round(V(0.36, 0.38, 0.34), x, 0.5, 0.16, c)
			round(V(0.25, 0.27, 0.14), x, 0.53, 0.3, rgb(255, 255, 255))
			round(V(0.11, 0.14, 0.08), x, 0.53, 0.37, rgb(15, 15, 15))
		end
		round(V(0.5, 0.06, 0.1), 0, 0.02, 0.48, darker(c, 0.5))
	else -- a flower
		for i = 0, 4 do
			local a = i / 5 * math.pi * 2
			round(V(0.44, 0.3, 0.1), math.cos(a) * 0.27, 0.1 + math.sin(a) * 0.27, 0, if i % 2 == 0 then c else lighter(c, 0.1), CFrame.Angles(0, 0, a) * CFrame.Angles(0, -0.3, 0))
		end
		round(V(0.16, 0.16, 0.16), 0, 0.1, 0.06, darker(c, 0.3))
		round(V(0.06, 0.06, 0.36), 0, 0.12, 0.2, rgb(255, 214, 80))
	end
end

local function eyes(parent, at: CFrame, item, s: number)
	local goggles = item.make == "goggles"
	local glass = Enum.Material.Glass
	local function round(size, x, y, z, colour, material) return egg(parent, size * s, at * CFrame.new(x * s, y * s, z * s), colour, material) end
	if goggles then
		box(parent, V(1.5, 0.22, 0.05) * s, at * CFrame.new(0, 0, -0.2 * s), darker(item.A, 0.2))
		round(V(1.14, 0.64, 0.34), 0, 0, 0, item.A)
		round(V(0.98, 0.5, 0.3), 0, 0, 0.08, item.color, glass)
		round(V(0.3, 0.1, 0.06), -0.24, 0.1, 0.22, lighter(item.color, 0.7))
		return
	end
	for _, x in { -1, 1 } do
		round(V(0.52, 0.38, 0.1), x * 0.29, 0, 0, item.A)
		round(V(0.45, 0.31, 0.1), x * 0.29, 0, 0.03, item.color, glass)
		round(V(0.12, 0.05, 0.03), x * 0.29 - 0.08, 0.07, 0.08, lighter(item.color, 0.7))
		box(parent, V(0.05, 0.06, 0.6) * s, at * CFrame.new(x * 0.54 * s, 0.06 * s, -0.3 * s), item.A)
	end
	box(parent, V(0.2, 0.06, 0.06) * s, at * CFrame.new(0, 0.07 * s, 0.01 * s), item.A)
end

local function boots(parent, at: CFrame, item, s: number)
	local c = item.color
	for _, x in { -0.32, 0.32 } do
		local one = at * CFrame.new(x * s, 0, 0)
		local function round(size, y, z, colour, turn) return egg(parent, size * s, one * CFrame.new(0, y * s, z * s) * (turn or CFrame.new()), colour) end
		round(V(0.5, 0.46, 1.05), 0.27, 0.18, c)
		rod(parent, 0.72 * s, 0.48 * s, one * CFrame.new(0, 0.62 * s, -0.12 * s) * UP, c)
		round(V(0.54, 0.18, 0.54), 0.97, -0.12, darker(c, 0.3))
		round(V(0.54, 0.2, 1.12), 0.1, 0.18, rgb(32, 32, 36))
		box(parent, V(0.05, 0.62, 0.04) * s, one * CFrame.new(0, 0.62 * s, 0.13 * s), rgb(40, 40, 44))
		for i = 0, 2 do box(parent, V(0.34, 0.05, 0.06) * s, one * CFrame.new(0, (0.38 + i * 0.1) * s, (0.42 - i * 0.1) * s) * CFrame.Angles(0.8, 0, 0), rgb(240, 240, 240)) end
		for i = 0, 3 do box(parent, V(0.06, 0.1, 0.06) * s, one * CFrame.new((i % 2 - 0.5) * 0.24 * s, -0.01, (0.5 - i * 0.24) * s), rgb(190, 194, 200), Enum.Material.Metal) end
	end
end

local MAKE = { top = top, pants = bottom, hat = hat, eyes = eyes, boots = boots }
function Garment.make(parent, at: CFrame, item, size: number?)
	MAKE[item.slot](parent, at, item, size or 1)
end

-- A picture of it for the shop window: a small world with its own camera
local LOOK = { top = { -0.78, 2.9 }, pants = { -1.28, 3.9 }, hat = { 0.1, 2.1 }, eyes = { 0, 1.9 }, boots = { 0.45, 2.3 } }
function Garment.picture(frame: ViewportFrame, item)
	frame.Ambient, frame.LightColor, frame.LightDirection = rgb(170, 168, 176), rgb(255, 250, 240), V(-0.5, -0.9, -1)
	Garment.make(frame, CFrame.new(), item, 1)
	local camera = Instance.new("Camera")
	camera.FieldOfView = 40
	local look = LOOK[item.slot]
	local turn = if item.slot == "top" or item.slot == "pants" then 0.25 else 0.55
	camera.CFrame = CFrame.lookAt(V(math.sin(turn) * look[2], look[1] + 0.35, math.cos(turn) * look[2]), V(0, look[1], 0))
	camera.Parent = frame
	frame.CurrentCamera = camera
end

return Garment

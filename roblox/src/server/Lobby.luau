-- The lobby: the climbing gym of the browser game, with a doorway for every map, and the climbing shop.
-- It is made only of parts, and it is already in the place file, so you can see and change it in Studio.
-- To make it again from this file, delete the folder "Lobby" in the Workspace.

local Lobby = {}

local rgb = Color3.fromRGB
local M, V = Enum.Material, Vector3.new
local SIDES = 12
local TURN = math.pi * 2 / SIDES
local WALL = 62 -- from the middle to the walls
local STOREY, ROOF = 30, 53 -- where the upper floor is, and the roof
local HALF = WALL * math.tan(TURN / 2) -- half of one wall

local PLY = { rgb(226, 196, 152), rgb(216, 184, 138), rgb(234, 207, 166), rgb(207, 174, 128) }
local BEAM = { rgb(84, 58, 40), rgb(96, 68, 47), rgb(72, 50, 35), rgb(104, 74, 52) }
local BOARDS = { rgb(217, 212, 201), rgb(227, 222, 211), rgb(210, 204, 192) }
-- The colours of the holds, and how many there are of each
local HOLDS = {}
for _, c in { { rgb(11, 79, 196), 5 }, { rgb(207, 18, 32), 4 }, { rgb(247, 181, 0), 4 }, { rgb(106, 31, 134), 3 }, { rgb(24, 24, 27), 3 }, { rgb(233, 230, 223), 3 } } do
	for _ = 1, c[2] do table.insert(HOLDS, c[1]) end
end
local WHITE, STEEL, BLACK = rgb(250, 247, 240), rgb(74, 77, 82), rgb(36, 37, 40)
local PEG = rgb(233, 205, 160)

local random: any
local function between(lo, hi) return random:NextNumber(lo, hi) end
local function pick(list) return list[math.min(#list, 1 + math.floor(random:NextNumber(0, #list)))] end

-- ---------- Shapes ----------

local function part(parent, size: Vector3, at: CFrame, colour: Color3, material, props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Size, p.CFrame, p.Color, p.Material = size, at, colour, material or M.SmoothPlastic
	for name, value in props or {} do (p :: any)[name] = value end
	p.Parent = parent
	return p
end
-- Small things: nobody bumps into them
local LOOSE = { CanCollide = false, CanTouch = false, CanQuery = false, CastShadow = false }
local function bit(parent, size, at, colour, material) return part(parent, size, at, colour, material, LOOSE) end
-- An egg shape of any size
local function egg(parent, size, at, colour, material)
	local p = bit(parent, size, at, colour, material)
	local mesh = Instance.new("SpecialMesh")
	mesh.MeshType = Enum.MeshType.Sphere
	mesh.Parent = p
	return p
end
-- Round, along the X of "at"
local function rod(parent, long, thick, at, colour, material)
	return part(parent, V(long, thick, thick), at, colour, material, { Shape = Enum.PartType.Cylinder, CanCollide = false, CanTouch = false, CanQuery = false, CastShadow = thick > 1 })
end
local function disc(parent, at: Vector3, wide, tall, colour, material)
	return part(parent, V(tall, wide, wide), CFrame.new(at) * CFrame.Angles(0, 0, math.pi / 2), colour, material, { Shape = Enum.PartType.Cylinder })
end
-- From one place to another
local function beam(parent, from: Vector3, to: Vector3, wide, tall, colour, material)
	return part(parent, V(wide, tall, (to - from).Magnitude), CFrame.lookAt((from + to) / 2, to), colour, material or M.Wood)
end
-- A closed or open line of round pieces, for ropes and straps
local function tube(parent, points: { Vector3 }, thick, colour, closed, second: Color3?)
	for i = 1, if closed then #points else #points - 1 do
		local p, q = points[i], points[i % #points + 1]
		rod(parent, (q - p).Magnitude + thick * 0.35, thick, CFrame.lookAt((p + q) / 2, q) * CFrame.Angles(0, math.pi / 2, 0), if second and i % 3 == 0 then second else colour, M.Fabric)
	end
end
-- A flat triangle of this thickness, made of two wedges. "out" says which side is its front
local function triangle(parent, a: Vector3, b: Vector3, c: Vector3, out: Vector3, thick, colour, material)
	local ab, ac, bc = (b - a).Magnitude, (c - a).Magnitude, (c - b).Magnitude
	if ab > ac and ab > bc then a, c = c, a elseif ac > bc and ac > ab then a, b = b, a end
	local long = c - b
	local right = (c - a):Cross(b - a).Unit
	local up, back = long:Cross(right).Unit, long.Unit
	local high = math.abs((b - a):Dot(up))
	local inside = -(if right:Dot(out) > 0 then right else -right) * thick / 2
	for _, w in { { b, right, back }, { c, -right, -back } } do
		local p = Instance.new("WedgePart")
		p.Anchored = true
		p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
		p.Size = V(thick, math.max(high, 0.05), math.max(math.abs((w[1] - a):Dot(back)), 0.05))
		p.CFrame = CFrame.fromMatrix((a + w[1]) / 2 + inside, w[2], up, w[3])
		p.Color, p.Material = colour, material
		p.Parent = parent
	end
end

-- Words on the front (+Z) of a part
local function words(p, text: string, ink: Color3, font, face)
	local gui = Instance.new("SurfaceGui")
	gui.Face = face or Enum.NormalId.Back
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 40
	gui.LightInfluence = 1
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(0.94, 0.84)
	label.Position = UDim2.fromScale(0.03, 0.08)
	label.BackgroundTransparency = 1
	label.FontFace = Font.fromEnum(font or Enum.Font.FredokaOne)
	label.TextScaled = true
	label.Text = text
	label.TextColor3 = ink
	label.Parent = gui
	gui.Parent = p
end
local function lamp(parent, class: string, range, bright, shadows, face)
	local light = Instance.new(class) :: any
	light.Color, light.Range, light.Brightness, light.Shadows = rgb(255, 236, 208), range, bright, shadows
	if class == "SpotLight" then light.Angle, light.Face = 95, face or Enum.NormalId.Bottom end
	light.Parent = parent
end

-- In front of wall k. Its +Z looks at the middle of the hall, and +X is to the right if you look at the wall.
-- Wall 0 is straight ahead when you arrive
local function wallAt(k: number, along: number?): CFrame
	local a = k * TURN
	return CFrame.new(math.sin(a) * WALL, 0, -math.cos(a) * WALL) * CFrame.Angles(0, -a, 0) * CFrame.new(along or 0, 0, 0)
end
local function corner(k: number, away: number, h: number): Vector3
	local a = (k + 0.5) * TURN
	return V(math.sin(a) * away, h, -math.cos(a) * away)
end
local function inPlane(away: number): number return away / math.cos(TURN / 2) end

-- ---------- Climbing walls ----------

-- One hold, on a flat piece of wall: a few lumps, a bolt, and chalk where hands go
local function hold(parent, at: CFrame, big: boolean)
	local colour = pick(HOLDS)
	local size = if big then between(0.85, 1.35) else between(0.38, 0.68)
	local wide = size * between(1.1, 1.6)
	egg(parent, V(wide, size * 0.85, size * 0.8), at, colour)
	if big then
		egg(parent, V(size * 0.8, size * 0.8, size * 0.75), at * CFrame.new(wide * 0.33, size * 0.16, 0.05), colour)
		egg(parent, V(wide * 0.6, size * 0.3, size * 0.45), at * CFrame.new(-wide * 0.08, size * 0.3, size * 0.16), colour:Lerp(rgb(238, 236, 230), 0.6), M.Sand)
		rod(parent, 0.08, 0.17, at * CFrame.new(-wide * 0.1, -size * 0.08, size * 0.37) * CFrame.Angles(0, math.pi / 2, 0), rgb(20, 20, 20), M.Metal)
	end
end

-- A plywood panel with holds, bolt holes and now and then a grey volume
local function panel(parent, a, b, c, out: Vector3, holds: number)
	triangle(parent, a, b, c, out, 0.35, pick(PLY), M.Wood)
	local n = (b - a):Cross(c - a).Unit
	if n:Dot(out) < 0 then n = -n end
	local across = Vector3.yAxis:Cross(n)
	across = if across.Magnitude > 0.05 then across.Unit else Vector3.xAxis
	local flat = CFrame.fromMatrix(Vector3.zero, across, n:Cross(across), n)
	local function inside(edge)
		local u, v = between(edge, 1 - edge), between(edge, 1 - edge)
		if u + v > 1 - edge then u, v = (1 - u) * (1 - edge), (1 - v) * (1 - edge) end
		return a + (b - a) * u + (c - a) * v
	end
	for _ = 1, holds do hold(parent, CFrame.new(inside(0.1)) * flat * CFrame.Angles(0, 0, between(0, 6)), random:NextNumber(0, 1) < 0.35) end
	for _ = 1, if holds > 4 then 3 else 0 do rod(parent, 0.05, 0.14, CFrame.new(inside(0.05)) * flat * CFrame.Angles(0, math.pi / 2, 0), rgb(75, 53, 36), M.Metal) end
	if holds > 4 and random:NextNumber(0, 1) < 0.35 then
		local middle, turn, size = (a + b + c) / 3, between(0, 6), 1.7
		local corners = {}
		for i = 1, 3 do corners[i] = middle + flat:VectorToWorldSpace(V(math.cos(turn + i * 2.09), math.sin(turn + i * 2.09), 0)) * size end
		for i = 1, 3 do triangle(parent, corners[i], corners[i % 3 + 1], middle + n, n + (corners[i] + corners[i % 3 + 1]) / 2 - middle, 0.2, rgb(122, 126, 134), M.Concrete) end
	end
end

-- Along a wall of the hall, from one place to another: it leans into the room, and its top is not straight
local function climbingWall(parent, k: number, from: number, to: number, base: number, high: number)
	local holds = if base > 0 then 3 else 6 -- fewer upstairs, where nobody comes close
	local at, columns = wallAt(k), math.max(1, math.floor((to - from) / 7.5 + 0.5))
	local out = at.ZVector
	local rows = { {}, {}, {} }
	local lean = between(2.6, 5)
	for i = 0, columns do
		local u = from + (to - from) * i / columns
		local move = if i > 0 and i < columns then between(-1.2, 1.2) else 0
		rows[1][i] = (at * CFrame.new(u + move, base, between(1.8, 2.8))).Position
		rows[2][i] = (at * CFrame.new(u - move, base + high * between(0.36, 0.6), 1.6 + lean * between(0.1, 0.9))).Position
		rows[3][i] = (at * CFrame.new(u + move * 0.6, base + high * between(0.82, 1), 1.6 + lean * between(0.5, 1.2))).Position
	end
	for j = 1, 2 do
		for i = 0, columns - 1 do
			local p, q, r, s = rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]
			if random:NextNumber(0, 1) < 0.5 then
				panel(parent, p, q, r, out, holds)
				panel(parent, p, r, s, out, holds)
			else
				panel(parent, p, q, s, out, holds)
				panel(parent, q, r, s, out, holds)
			end
		end
	end
	-- Closes the gaps between the panels and the wall
	for _, i in { 0, columns } do
		for j = 1, 2 do
			local p, q = rows[j][i], rows[j + 1][i]
			local function back(v: Vector3) return v - out * ((at:PointToObjectSpace(v)).Z - 0.3) end
			local side = at.XVector * (if i == 0 then -1 else 1)
			triangle(parent, p, q, back(q), side, 0.3, PLY[4], M.Wood)
			triangle(parent, p, back(q), back(p), side, 0.3, PLY[4], M.Wood)
		end
	end
end

-- The tower in the middle: seven plywood sides, and every other row leans out
local function tower(parent)
	local AROUND, TALL = 7, 6.6
	local corners = {}
	local function at(i, j) return corners[j][i % AROUND] end
	for j = 0, 8 do
		corners[j] = {}
		for i = 0, AROUND - 1 do
			local a = (i + j / 2 + (if j > 1 then between(-0.16, 0.16) else 0)) / AROUND * math.pi * 2
			local away = 5 + 3.2 * math.clamp((if j % 2 == 1 then 0.15 else 0.75) + between(-0.3, 0.3), 0, 1)
			corners[j][i] = V(math.sin(a) * away, if j == 0 then 0 else 1.6 + (j - 1) * TALL + (if j > 1 and j < 8 then between(-1, 1) else 0), math.cos(a) * away)
		end
	end
	for j = 0, 7 do
		for i = 0, AROUND - 1 do
			local p, q, r, s = at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)
			local count = if j == 0 then 0 elseif j < 5 then 6 else 3
			panel(parent, p, q, r, (p + q + r) * V(1, 0, 1), count)
			panel(parent, q, s, r, (q + s + r) * V(1, 0, 1), count)
		end
	end
	part(parent, V(ROOF, 7, 7), CFrame.new(0, ROOF / 2, 0) * CFrame.Angles(0, 0, math.pi / 2), PLY[4], M.Wood, { Shape = Enum.PartType.Cylinder })
	for i = 1, 4 do -- ropes to climb on hang beside it
		local a = i * 1.57 + 0.5
		local spot = V(math.sin(a) * 10.5, 0, math.cos(a) * 10.5)
		rod(parent, STOREY - 6, 0.14, CFrame.new(spot + V(0, STOREY / 2 - 1, 0)) * CFrame.Angles(0, 0, math.pi / 2), pick({ rgb(47, 127, 214), rgb(236, 106, 77), rgb(67, 176, 92) }), M.Fabric)
		for k = 0, 2 do
			local ring = {}
			for n = 1, 10 do ring[n] = spot + V(math.cos(n * 0.628) * (1 + k * 0.16), 0.12 + k * 0.1, math.sin(n * 0.628) * (1 + k * 0.16)) end
			tube(parent, ring, 0.15, rgb(236, 106, 77), true, rgb(255, 227, 184))
		end
	end
end

-- ---------- The hall ----------

-- White boards, one over the other, with room for the windows: { x, from, to }
local function boards(parent, k, low, high, windows)
	local at, tall = wallAt(k), 2.15
	local function row(y, h, deep, out, colour)
		local x = -HALF - 0.2
		for _, w in windows do
			if y + h > w.low + 0.01 and y < w.high - 0.01 then
				local stop = w.x - w.wide / 2
				part(parent, V(stop - x, h, deep), at * CFrame.new((x + stop) / 2, y + h / 2, out), colour, M.WoodPlanks)
				x = w.x + w.wide / 2
			end
		end
		part(parent, V(HALF + 0.2 - x, h, deep), at * CFrame.new((x + HALF + 0.2) / 2, y + h / 2, out), colour, M.WoodPlanks)
	end
	local y = low
	while y < high - 0.1 do
		local h = math.min(tall, high - y)
		row(y, h - 0.08, 0.6, 0.05, pick(BOARDS))
		y += h
	end
	-- Something dark behind the gaps between them
	local w = windows[1]
	for _, zone in if w then { { low, w.low }, { w.low, w.high }, { w.high, high } } else { { low, high } } do row(zone[1], zone[2] - zone[1], 0.4, -0.4, rgb(120, 113, 102)) end
	for _, w in windows do
		local middle, iron = at * CFrame.new(w.x, (w.low + w.high) / 2, 0), rgb(57, 66, 74)
		local tall_ = w.high - w.low
		part(parent, V(w.wide, tall_, 0.15), middle, rgb(222, 238, 246), M.Glass, { Transparency = 0.45 })
		for i = 0, 4 do part(parent, V(if i % 4 == 0 then 0.36 else 0.16, tall_ + 0.3, 0.9), middle * CFrame.new((i / 4 - 0.5) * w.wide, 0, 0), iron, M.Metal) end
		local count = math.floor(tall_ / 2 + 0.5)
		for i = 0, count do part(parent, V(w.wide + 0.3, if i % count == 0 then 0.36 else 0.16, 0.85), middle * CFrame.new(0, (i / count - 0.5) * tall_, 0), iron, M.Metal) end
		part(parent, V(w.wide + 1, 0.3, 1.8), middle * CFrame.new(0, -tall_ / 2 - 0.25, 0.5), WHITE, M.Wood)
	end
end

local function slats(parent, p: Vector3, q: Vector3, low, high, count)
	for i = 0, count - 1 do
		for s = 0, 1 do
			local from, to = p:Lerp(q, i / count), p:Lerp(q, (i + 1) / count)
			beam(parent, V(from.X, if s == 0 then low else high, from.Z), V(to.X, if s == 0 then high else low, to.Z), 0.25 + s * 0.14, 0.42, pick(BEAM))
		end
	end
end

local function roofOf(parent)
	local low, high, open = STOREY - 5.6, STOREY - 1, 17
	for k = 0, SIDES - 1 do
		-- Posts in the corners, and trusses from the walls to the opening in the middle
		beam(parent, corner(k, inPlane(WALL) - 0.9, 0), corner(k, inPlane(WALL) - 0.9, ROOF), 1.5, 1.5, pick(BEAM))
		local near, far = corner(k, open, 0), corner(k, inPlane(WALL), 0)
		for _, y in { low, high } do beam(parent, near + V(0, y, 0), far + V(0, y, 0), 1, 1.2, pick(BEAM)) end
		slats(parent, near, far, low, high, 9)
		for _, ring in { open, 31 } do
			local p, q = corner(k, ring, 0), corner(k + 1, ring, 0)
			for _, y in { low, high } do beam(parent, p + V(0, y, 0), q + V(0, y, 0), 0.9, if ring == open then 1.3 else 0.9, pick(BEAM)) end
			slats(parent, p, q, low, high, if ring == open then 3 else 5)
		end
		-- The upper floor, along the walls, with a railing
		local edge = WALL - 11
		local p, q, r, s = corner(k, inPlane(edge), STOREY), corner(k + 1, inPlane(edge), STOREY), corner(k + 1, inPlane(WALL), STOREY), corner(k, inPlane(WALL), STOREY)
		triangle(parent, p, q, r, Vector3.yAxis, 0.6, rgb(104, 76, 54), M.WoodPlanks)
		triangle(parent, p, r, s, Vector3.yAxis, 0.6, rgb(104, 76, 54), M.WoodPlanks)
		beam(parent, p - V(0, 0.2, 0), q - V(0, 0.2, 0), 0.4, 1.2, WHITE)
		for _, y in { 1.5, 3 } do beam(parent, p + V(0, y, 0), q + V(0, y, 0), 0.2, 0.2, BLACK, M.Metal) end
		for i = 0, 4 do
			local foot = p:Lerp(q, i / 5)
			beam(parent, foot, foot + V(0, 3, 0), 0.2, 0.2, BLACK, M.Metal)
		end
		-- The roof, with glass in the middle
		local a, b, c, d = corner(k, 20, ROOF + 4), corner(k + 1, 20, ROOF + 4), corner(k + 1, inPlane(WALL + 1), ROOF), corner(k, inPlane(WALL + 1), ROOF)
		triangle(parent, a, b, c, -Vector3.yAxis, 0.6, rgb(132, 98, 68), M.WoodPlanks)
		triangle(parent, a, c, d, -Vector3.yAxis, 0.6, rgb(132, 98, 68), M.WoodPlanks)
		beam(parent, a - V(0, 1.2, 0), d - V(0, 1.2, 0), 1, 1.6, pick(BEAM))
		beam(parent, a, b, 1, 1.6, pick(BEAM))
		beam(parent, V(0, ROOF + 4.5, 0), a, 0.4, 0.6, rgb(57, 66, 74), M.Metal)
		-- Long lights under the trusses
		local function strip(from, to, light)
			local tube_ = beam(parent, from, to, 0.5, 0.25, rgb(255, 248, 234), M.Neon)
			beam(parent, from + V(0, 0.3, 0), to + V(0, 0.3, 0), 0.9, 0.4, rgb(42, 37, 35), M.Metal)
			if light then lamp(tube_, "SpotLight", 50, 2.2, k % 4 == 0) end
		end
		local hang = V(0, low - 1.4, 0)
		strip(corner(k - 0.74, 27, 0) + hang, corner(k - 0.26, 27, 0) + hang, k % 2 == 0)
		if k % 2 == 1 then strip(corner(k - 0.5, 38, 0) + hang, corner(k - 0.5, 48, 0) + hang, true) end
	end
	disc(parent, V(0, ROOF + 4.2, 0), 40, 0.2, rgb(222, 238, 246), M.Glass).Transparency = 0.5
end

local function fan(parent, at: CFrame)
	rod(parent, 0.4, 8.8, at * CFrame.Angles(0, math.pi / 2, 0), rgb(60, 61, 65), M.Metal)
	local ring = {}
	for i = 1, 20 do ring[i] = (at * CFrame.new(math.cos(i * 0.314) * 4.4, math.sin(i * 0.314) * 4.4, 0.4)).Position end
	for i = 1, 20 do beam(parent, ring[i], ring[i % 20 + 1], 0.8, 0.8, BLACK, M.Metal) end
	for i = 1, 6 do bit(parent, V(1.5, 3.7, 0.15), at * CFrame.Angles(0, 0, i * 1.047) * CFrame.new(0, 2.2, 0.55) * CFrame.Angles(0, 0.45, 0), rgb(150, 152, 156), M.DiamondPlate) end
	egg(parent, V(1.6, 1.6, 0.9), at * CFrame.new(0, 0, 0.6), BLACK, M.Metal)
end

-- A thick mat for falls, with straps
local function crashPad(parent, at: CFrame, wide, high, front, stripe, side)
	part(parent, V(wide, high, 0.55), at * CFrame.new(0, 0, -0.32), side, M.Fabric)
	part(parent, V(wide, high, 0.55), at * CFrame.new(0, 0, 0.32), front, M.Fabric)
	if stripe then bit(parent, V(wide * 0.26, high - 0.1, 0.06), at * CFrame.new(wide * 0.16, 0, 0.61), stripe, M.Fabric) end
	for _, s in { -1, 1 } do bit(parent, V(0.25, 0.3, 1.3), at * CFrame.new(s * wide * 0.33, high / 2, 0), BLACK, M.Fabric) end
end

local function hall(parent)
	-- The mats on the floor
	disc(parent, V(0, -1.05, 0), inPlane(WALL) * 2 + 2, 2, rgb(44, 46, 50), M.Rubber)
	local TILE = 11
	for i = -6, 6 do
		for j = -6, 6 do
			local x, z = i * TILE, j * TILE
			if math.sqrt(x * x + z * z) < WALL + 6 then
				part(parent, V(TILE - 0.12, 0.5, TILE - 0.12), CFrame.new(x, -0.25, z), rgb(96, 99, 106):Lerp(rgb(82, 85, 92), random:NextNumber(0, 1)), M.Leather, { Reflectance = 0.04 })
			end
		end
	end
	local function windows(list, low, high, wide)
		local all = {}
		for _, x in list do table.insert(all, { x = x, low = low, high = high, wide = wide }) end
		return all
	end
	for k = 0, SIDES - 1 do
		-- Walls 10 to 3 have the doorways, and 9 the shop
		local doorway, shop = k <= 3 or k >= 10, k == 9
		local bright = k % 2 == 1 and not shop
		boards(parent, k, 0, STOREY, if not bright then {} elseif doorway then windows({ -10.9, 10.9 }, 8.6, 21.5, 6) else windows({ -9, 0, 9 }, 8.6, 21.5, 6))
		boards(parent, k, STOREY, ROOF, if k % 3 == 1 then windows({ -8, 8 }, 34.3, 47.2, 7) else {})
		if k % 3 ~= 1 then climbingWall(parent, k, -HALF + 2.5, HALF - 2.5, STOREY, 17) end
		if doorway and not bright then
			climbingWall(parent, k, -HALF + 1.6, -7.2, 0, 21)
			climbingWall(parent, k, 7.2, HALF - 1.6, 0, 21)
		end
	end
	climbingWall(parent, 4, -HALF + 1.6, HALF - 1.6, 0, 21)
	climbingWall(parent, 8, -HALF + 1.6, HALF - 1.6, 0, 21)
	-- Straight behind you: the fan, and the number of the floor
	local back = wallAt(6)
	fan(parent, back * CFrame.new(-6.5, 13, 0.6))
	local number = part(parent, V(9, 10, 0.1), back * CFrame.new(6.5, 13, 0.4), BOARDS[1], M.SmoothPlastic, { Transparency = 1, CanCollide = false })
	words(number, "1", rgb(200, 32, 44))
	-- Blocks to sit on, and crash pads against the wall
	for _, k in { 5, 7 } do
		local at = wallAt(k)
		part(parent, V(13, 1.9, 4), at * CFrame.new(0, 0.95, 3.4), rgb(42, 43, 47), M.Leather)
		part(parent, V(5, 1.7, 3.6), at * CFrame.new(3.4, 2.75, 3.3), rgb(142, 27, 37), M.Leather)
		part(parent, V(4, 1.6, 4), at * CFrame.new(-9.6, 0.8, 3.6) * CFrame.Angles(0, 0.3, 0), rgb(47, 95, 168), M.Leather)
		crashPad(parent, at * CFrame.new(11.2, 2.5, 1.7) * CFrame.Angles(-0.16, 0, 0), 4, 5, rgb(30, 167, 196), rgb(232, 68, 47), BLACK)
	end
	-- Bins with chalk, and bags of climbers on the floor
	for i, a in { 0.9, 2.5, 3.9, 5.3 } do
		local spot = CFrame.new(math.sin(a) * 17, 0, math.cos(a) * 17) * CFrame.Angles(0, a + 0.4, 0)
		local colour = ({ rgb(47, 95, 168), rgb(190, 60, 44), rgb(60, 120, 84), rgb(70, 72, 78) })[i]
		rod(parent, 2.9, 1.35, spot * CFrame.new(0, 0.65, 0), colour, M.Fabric)
		for _, x in { -1, 1 } do
			egg(parent, V(0.5, 1.3, 1.3), spot * CFrame.new(x * 1.45, 0.65, 0), colour:Lerp(BLACK, 0.4), M.Fabric)
			rod(parent, 0.14, 1.39, spot * CFrame.new(x * 0.75, 0.66, 0), BLACK, M.Fabric)
		end
		tube(parent, { (spot * CFrame.new(-0.8, 1.2, 0)).Position, (spot * CFrame.new(-0.4, 2, 0)).Position, (spot * CFrame.new(0.4, 2, 0)).Position, (spot * CFrame.new(0.8, 1.2, 0)).Position }, 0.14, BLACK, false)
		rod(parent, 1.3, 0.55, spot * CFrame.new(2.4, 0.3, 0.5) * CFrame.Angles(0, 0.7, 0), rgb(120, 190, 220), M.Glass)
	end
	tower(parent)
	roofOf(parent)
end

-- ---------- The doorways ----------

-- What you see through the doorway of each map. x from -4 to 4, y from 0 to 10, and z from 0 (the back) to 4
local SCENE = {}
local function rocks(parent, at, list, colours, material)
	for i, r in list do
		part(parent, V(r[4], r[5], r[6] or 2), at * CFrame.new(r[1], r[2], r[3]) * CFrame.Angles(between(-0.1, 0.1), between(-0.3, 0.3), between(-0.08, 0.08)), colours[i % #colours + 1], material)
	end
end
function SCENE.gym(parent, at)
	for i = -1, 1 do
		for j = 0, 1 do
			local function p(x, y) return (at * CFrame.new(x, y, 0.5 + (x * 3 + y * 2) % 1.3)).Position end
			local x, y = i * 2.8, 0.3 + j * 4.8
			panel(parent, p(x - 1.4, y), p(x + 1.4, y), p(x - 1.4, y + 4.8), at.ZVector, 3)
			panel(parent, p(x + 1.4, y), p(x + 1.4, y + 4.8), p(x - 1.4, y + 4.8), at.ZVector, 3)
		end
	end
	part(parent, V(8.4, 0.5, 3.6), at * CFrame.new(0, 0.3, 2), rgb(47, 95, 168), M.Leather)
end
function SCENE.tree(parent, at)
	part(parent, V(8.4, 0.4, 4), at * CFrame.new(0, 0.2, 2), rgb(84, 126, 56), M.Grass)
	rod(parent, 10, 3.6, at * CFrame.new(0.4, 5, 1.3) * CFrame.Angles(0, 0, math.pi / 2), rgb(92, 68, 48), M.Wood)
	for i = 1, 9 do part(parent, V(0.7, 10, 0.5), at * CFrame.new(0.4, 5, 1.3) * CFrame.Angles(0, (i - 5) * 0.33, between(-0.03, 0.03)) * CFrame.new(0, 0, 1.75), rgb(104, 78, 54):Lerp(rgb(76, 56, 40), i % 3 / 2), M.Wood) end
	for i = 1, 4 do rod(parent, 2.6, 0.7, at * CFrame.new(0.4, 0.6, 1.3) * CFrame.Angles(0, -i * 0.63, 0.55) * CFrame.new(2.4, 0, 0), rgb(92, 68, 48), M.Wood) end
	for i = 1, 7 do egg(parent, V(between(2, 3), between(1.3, 2), 1.6), at * CFrame.new(between(-3.6, 3.6), between(7.6, 9.6), between(1, 3)), rgb(66, 110, 46):Lerp(rgb(112, 152, 66), random:NextNumber(0, 1)), M.LeafyGrass) end
end
function SCENE.cliff(parent, at)
	rocks(parent, at, { { -2.6, 2.4, 1, 3.4, 5 }, { 0.6, 1.8, 1, 3.6, 4 }, { 3, 3.4, 1, 3, 7 }, { -1.4, 6.6, 0.7, 4, 4.4 }, { 1.8, 7.8, 0.7, 3.4, 4 }, { 0.2, 3.7, 2, 3, 0.7, 2.4 } }, { rgb(164, 146, 126), rgb(148, 134, 118), rgb(180, 162, 138) }, M.Slate)
	part(parent, V(8.4, 0.4, 4), at * CFrame.new(0, 0.2, 2), rgb(96, 136, 66), M.Grass)
	-- A goat on a rock
	local goat, wool = at * CFrame.new(0.2, 4.05, 2.2), rgb(240, 236, 226)
	egg(parent, V(1.7, 1, 0.9), goat * CFrame.new(0, 1, 0), wool, M.Fabric)
	egg(parent, V(0.75, 0.6, 0.5), goat * CFrame.new(-0.95, 1.65, 0), wool, M.Fabric)
	for _, x in { -0.5, 0.5 } do for _, z in { -0.2, 0.2 } do bit(parent, V(0.2, 0.9, 0.2), goat * CFrame.new(x, 0.45, z), wool, M.Fabric) end end
	for _, z in { -0.12, 0.12 } do bit(parent, V(0.12, 0.6, 0.12), goat * CFrame.new(-0.8, 2.1, z) * CFrame.Angles(0, 0, -0.45), rgb(64, 56, 50)) end
end
function SCENE.sea(parent, at)
	rocks(parent, at, { { 2.8, 3.2, 0.9, 3.4, 6 }, { 3.2, 7.4, 0.9, 2.8, 5 }, { 1.2, 1.6, 1, 2, 3 }, { -3.6, 1, 1, 1.6, 2 } }, { rgb(96, 92, 94), rgb(84, 82, 88), rgb(116, 106, 98) }, M.Slate)
	part(parent, V(8.4, 1.1, 4), at * CFrame.new(0, 0.55, 2), rgb(28, 92, 134), M.Glass, { Transparency = 0.1 })
	for i = 1, 6 do egg(parent, V(between(1, 2), 0.16, 0.3), at * CFrame.new(between(-3, 3), 1.12, between(1, 3.6)), rgb(232, 244, 248)) end
	for i = 0, 3 do bit(parent, V(1.5 - i * 0.34, 0.42, 0.22), at * CFrame.new(-1.4 + i * 0.14, 1.3 + i * 0.4, 2.3), rgb(88, 98, 110)) end -- the fin
end
function SCENE.snow(parent, at)
	rocks(parent, at, { { -2.8, 2.4, 0.9, 3.2, 5 }, { 0.2, 4.6, 0.7, 4, 7 }, { 3, 2.8, 0.9, 3, 6 }, { -1.6, 7, 0.6, 3, 4 } }, { rgb(112, 124, 140), rgb(98, 108, 124), rgb(132, 142, 156) }, M.Rock)
	for _, s in { { -2.8, 5.1, 3.4 }, { 0.2, 8.3, 4.2 }, { 3, 6, 3.2 }, { -1.8, 1.2, 5 } } do egg(parent, V(s[3], 1.1, 2.6), at * CFrame.new(s[1], s[2], 1), rgb(244, 248, 252), M.Snow) end
	part(parent, V(8.4, 0.6, 4), at * CFrame.new(0, 0.3, 2), rgb(244, 248, 252), M.Snow)
	for i = 1, 7 do egg(parent, V(0.3, between(1, 2.2), 0.3), at * CFrame.new(i * 1.1 - 4.4, 9.6, 3), rgb(196, 232, 250), M.Ice) end
	egg(parent, V(3, 2.9, 2.4), at * CFrame.new(1.9, 0.7, 2.4), rgb(226, 240, 250), M.Ice)
	egg(parent, V(1.3, 1.5, 0.5), at * CFrame.new(1.9, 0.75, 3.5), rgb(255, 150, 60), M.Neon)
end
function SCENE.cap(parent, at)
	local pale, orange, dark = rgb(222, 210, 192), rgb(214, 158, 106), rgb(104, 98, 92)
	rocks(parent, at, { { -2.6, 5.4, 0.9, 3.2, 10 }, { 0, 5.2, 1.2, 2.8, 10 }, { 2.8, 5.4, 0.8, 3.4, 10 }, { 1.3, 7.4, 1.2, 0.7, 5 }, { -1.3, 6, 1.3, 0.5, 8 } }, { pale, pale, orange, dark, pale }, M.Granite)
	part(parent, V(8.4, 0.4, 4), at * CFrame.new(0, 0.2, 2), rgb(96, 128, 62), M.Grass)
	for i = 1, 5 do
		for j = 0, 2 do egg(parent, V(1.1 - j * 0.28, 1, 1.1 - j * 0.28), at * CFrame.new(i * 1.5 - 4.5, 0.8 + j * 0.6, 2.9 + i % 2 * 0.5), rgb(44, 78, 46), M.LeafyGrass) end
	end
end
local SKY = { gym = rgb(217, 212, 201), tree = rgb(164, 204, 226), cliff = rgb(150, 196, 230), sea = rgb(170, 206, 226), snow = rgb(196, 216, 234), cap = rgb(244, 212, 176) }

local function doorway(parent, map, k: number)
	local model = Instance.new("Model")
	model.Name = "Teleport " .. map.id
	local at = wallAt(k) * CFrame.new(0, 0, 0.6)
	-- A deep box in the wall, with a small piece of the map in it
	local front = 6.2
	bit(model, V(9, 10.4, 0.2), at * CFrame.new(0, 5.2, 0.1), SKY[map.id])
	for _, x in { -4.6, 4.6 } do
		part(model, V(0.5, 10.6, front), at * CFrame.new(x, 5.3, front / 2), rgb(60, 44, 33), M.WoodPlanks)
		part(model, V(1.1, 11.6, 1.1), at * CFrame.new(x + math.sign(x) * 0.3, 5.8, front), pick(BEAM), M.Wood)
	end
	part(model, V(9.7, 0.5, front), at * CFrame.new(0, 10.6, front / 2), rgb(60, 44, 33), M.WoodPlanks)
	part(model, V(11.6, 1.2, 1.3), at * CFrame.new(0, 11.3, front), pick(BEAM), M.Wood)
	for _, s in { -1, 1 } do beam(model, (at * CFrame.new(s * 4.7, 8.2, front)).Position, (at * CFrame.new(s * 2.6, 10.8, front)).Position, 0.6, 0.6, pick(BEAM)) end
	SCENE[map.id](model, at * CFrame.new(0, 0, 0.3))
	local door = bit(model, V(8.2, 10.2, 0.15), at * CFrame.new(0, 5.2, front - 0.9), map.colour:Lerp(rgb(255, 255, 255), 0.5), M.Glass)
	door.Name, door.Transparency = "Door", 0.72
	door:SetAttribute("Map", map.id)
	local inside = bit(model, V(6, 0.2, 0.3), at * CFrame.new(0, 10.2, front - 1.7), rgb(255, 250, 238), M.Neon)
	lamp(inside, "SpotLight", 14, 3, false)
	-- A wooden sign on two chains, and a mat in front
	local sign = part(model, V(10.6, 2.3, 0.35), at * CFrame.new(0, 13.5, front + 0.3), rgb(70, 50, 36), M.Wood)
	words(sign, map.name, rgb(250, 240, 218))
	part(model, V(11, 2.7, 0.25), at * CFrame.new(0, 13.5, front + 0.1), pick(PLY), M.Wood)
	for _, x in { -4.4, 4.4 } do rod(model, 9.5, 0.14, at * CFrame.new(x, 19.5, front + 0.2) * CFrame.Angles(0, 0, math.pi / 2), rgb(120, 122, 126), M.Metal) end
	part(model, V(8, 0.2, 3.6), at * CFrame.new(0, 0.1, front + 2.4), map.colour:Lerp(rgb(40, 40, 44), 0.62), M.Carpet)
	model.Parent = parent
end

-- ---------- The climbing shop ----------

-- A rope as it hangs in a shop: long loops with a paper band
local function hangingRope(parent, at: CFrame, main, fleck, band)
	for k = 0, 3 do
		local loop, a = {}, k * 1.57
		for i = 1, 12 do
			local t = i * 0.5236
			local s, c = math.sin(t), math.cos(t)
			loop[i] = (at * CFrame.new(math.sign(c) * math.abs(c) ^ 0.6 * (0.34 + 0.08 * math.cos(a)), s * (1.05 + k % 3 * 0.06), 0.35 + 0.2 * math.sin(a))).Position
		end
		tube(parent, loop, 0.13, main, true, fleck)
	end
	part(parent, V(0.62, 0.95, 0.8), at * CFrame.new(0, 0, 0.35) * CFrame.Angles(0, 0, math.pi / 2), rgb(246, 241, 228), M.SmoothPlastic, { Shape = Enum.PartType.Cylinder, CanCollide = false })
	part(parent, V(0.2, 0.97, 0.82), at * CFrame.new(0, 0, 0.35) * CFrame.Angles(0, 0, math.pi / 2), band, M.SmoothPlastic, { Shape = Enum.PartType.Cylinder, CanCollide = false })
	rod(parent, 0.9, 0.09, at * CFrame.new(0, 1, 0.35) * CFrame.Angles(0, math.pi / 2, 0), rgb(107, 102, 97), M.Metal)
end
-- A rope in a round heap
local function ropeHeap(parent, at: CFrame, main, fleck)
	for k = 0, 5 do
		local loop, r = {}, 0.5 + k % 3 * 0.17
		for i = 1, 11 do loop[i] = (at * CFrame.new(math.cos(i * 0.571) * r * 1.2, 0.07 + math.floor(k / 3) * 0.13, math.sin(i * 0.571) * r)).Position end
		tube(parent, loop, 0.15, main, true, fleck)
	end
end
-- A harness: a padded belt, two leg loops, and a loop for the rope
local function harness(parent, at: CFrame, main, trim)
	local function ring(x, y, rx, ry, rz, thick, colour, n)
		local loop = {}
		for i = 1, n do
			local t = i / n * math.pi * 2
			loop[i] = (at * CFrame.new(x + math.cos(t) * rx, y + math.sin(t) * ry, 0.5 + math.sin(t) * rz)).Position
		end
		tube(parent, loop, thick, colour, true)
	end
	ring(0, 0, 0.62, 0.17, 0.34, 0.26, main, 12)
	ring(0, 0.03, 0.64, 0.18, 0.38, 0.12, trim, 12)
	for _, s in { -1, 1 } do
		ring(s * 0.36, -0.95, 0.32, 0.16, 0.22, 0.2, main, 9)
		tube(parent, { (at * CFrame.new(s * 0.12, -0.1, 0.75)).Position, (at * CFrame.new(s * 0.28, -0.8, 0.7)).Position }, 0.1, trim, false)
	end
	ring(0, -0.25, 0.09, 0.15, 0.02, 0.09, rgb(232, 68, 58), 7)
end
-- A climbing shoe, with its toe to +Z: rubber sole, soft upper, straps
local function shoe(parent, at: CFrame, main, second)
	egg(parent, V(0.46, 0.2, 1.1), at * CFrame.new(0, 0.1, 0) * CFrame.Angles(0.06, 0, 0), BLACK, M.Rubber)
	egg(parent, V(0.42, 0.42, 0.82), at * CFrame.new(0, 0.25, 0.12), main, M.Fabric)
	egg(parent, V(0.38, 0.56, 0.5), at * CFrame.new(0, 0.34, -0.26), second, M.Fabric)
	egg(parent, V(0.42, 0.3, 0.3), at * CFrame.new(0, 0.17, 0.42), BLACK, M.Rubber)
	bit(parent, V(0.45, 0.07, 0.14), at * CFrame.new(0, 0.42, 0.04) * CFrame.Angles(0.3, 0, 0), second, M.Fabric)
end
-- A shirt or a jacket on a hanger. Its front is +Z
local function shirt(parent, at: CFrame, item, size: number?)
	local s, long = size or 1, item.make ~= "tee" and item.make ~= "tank"
	local function piece(w, h, d, place, colour) return bit(parent, V(w, h, d) * s, at * CFrame.new(place.Position * s) * place.Rotation, colour, M.Fabric) end
	local thick = if item.warm then 0.5 else 0.3
	local body = piece(1.15, 1.55, thick, CFrame.new(0, -0.9, 0), item.color)
	piece(0.72, 0.16, thick * 0.95, CFrame.new(0, -0.1, 0), item.A or item.color)
	for _, x in { -1, 1 } do
		if item.make ~= "tank" then piece(0.42, if long then 1.6 else 0.72, thick * 0.92, CFrame.new(x * (if long then 0.78 else 0.72), if long then -0.94 else -0.48, 0) * CFrame.Angles(0, 0, x * (if long then 0.17 else 0.5)), item.color) end
	end
	if item.warm or item.make == "hoodie" then
		piece(0.06, 1.5, 0.04, CFrame.new(0, -0.9, thick / 2), item.A or BLACK)
		piece(0.66, 0.34, thick * 1.1, CFrame.new(0, 0.04, 0), item.A or item.color)
	end
	if item.front then words(body, item.front, item.ink or rgb(246, 241, 220)) end
	tube(parent, { (at * CFrame.new(-0.5 * s, 0, 0)).Position, (at * CFrame.new(0, 0.26 * s, 0)).Position, (at * CFrame.new(0.5 * s, 0, 0)).Position }, 0.06, rgb(150, 152, 156), false)
end
local function trousers(parent, at: CFrame, item)
	bit(parent, V(1.05, 0.4, 0.34), at * CFrame.new(0, -0.2, 0), item.color, M.Fabric)
	local short = item.make == "shorts"
	for _, x in { -1, 1 } do bit(parent, V(0.5, if short then 0.9 else 2.3, 0.32), at * CFrame.new(x * 0.29, if short then -0.75 else -1.45, 0) * CFrame.Angles(0, 0, x * 0.04), item.color, M.Fabric) end
	if item.A then bit(parent, V(1.07, 0.12, 0.36), at * CFrame.new(0, -0.08, 0), item.A, M.Fabric) end
end
local function hat(parent, at: CFrame, item)
	egg(parent, V(0.8, 0.85, 0.85), at * CFrame.new(0, 0.1, 0), item.color, M.Fabric)
	if item.make == "beanie" then rod(parent, 0.26, 0.86, at * CFrame.Angles(0, 0, math.pi / 2), item.color:Lerp(rgb(0, 0, 0), 0.1), M.Fabric)
	elseif item.make == "cap" then egg(parent, V(0.7, 0.1, 0.8), at * CFrame.new(0, 0, 0.5), item.A or item.color, M.Fabric)
	elseif item.make == "bucket" then rod(parent, 0.14, 1.25, at * CFrame.new(0, -0.1, 0) * CFrame.Angles(0, 0, math.pi / 2), item.color, M.Fabric) end
end

local function shop(parent, catalog)
	local model = Instance.new("Model")
	model.Name = "Shop"
	local items = catalog.byId
	local at = wallAt(9) * CFrame.new(0, 0, 0.5) -- the back wall is z = 0, and the middle of the hall is +Z
	local W, DEEP, HIGH = 15.2, 15, 13
	local LOW, TOP = 3, 9.6 -- the board with holes
	local function put(size, x, y, z, colour, material) return part(model, size, at * CFrame.new(x, y, z), colour, material) end

	-- Floor, white walls at the sides, and a ceiling with wooden beams
	put(V(W * 2 + 1, 0.3, DEEP), 0, 0.1, DEEP / 2, rgb(172, 163, 149), M.Concrete)
	for _, s in { -1, 1 } do
		put(V(0.6, HIGH, 9), s * (W + 0.3), HIGH / 2, 4.5, rgb(240, 235, 224), M.Plaster)
		put(V(1, HIGH, 1), s * (W + 0.2), HIGH / 2, DEEP - 0.5, pick(BEAM), M.Wood)
		put(V(0.9, 1, DEEP), s * (W + 0.2), HIGH, DEEP / 2, pick(BEAM), M.Wood)
	end
	put(V(W * 2 + 1, 0.3, DEEP), 0, HIGH + 0.9, DEEP / 2, rgb(226, 206, 172), M.WoodPlanks)
	for i = -6, 6 do put(V(0.4, 0.8, DEEP), i * 2.4, HIGH + 0.4, DEEP / 2, rgb(186, 134, 78), M.Wood) end
	put(V(W * 2 + 1.4, 1.4, 0.8), 0, HIGH + 0.1, DEEP - 0.4, pick(BEAM), M.Wood)

	-- The board with holes, drawers below it and a white shelf on top, with a pink light
	put(V(W * 2, HIGH, 0.1), 0, HIGH / 2, 0.02, rgb(243, 238, 228), M.Plaster)
	for i = 0, 5 do
		local board = put(V(W / 3 - 0.02, TOP - LOW, 0.2), -W + (i + 0.5) * W / 3, (TOP + LOW) / 2, 0.16, PEG, M.Wood)
		words(board, string.rep(string.rep("•  ", 13) .. "•\n", 17) .. string.rep("•  ", 13) .. "•", rgb(122, 86, 50), Enum.Font.SourceSans)
	end
	for i = 0, 9 do
		local x = -W + (i + 0.5) * W / 5
		put(V(W / 5 - 0.1, 2, 2), x, 1.5, 1.15, if i % 2 == 0 then rgb(236, 208, 162) else rgb(228, 198, 148), M.Wood)
		bit(model, V(0.8, 0.08, 0.1), at * CFrame.new(x, 2.2, 2.2), STEEL, M.Metal)
	end
	put(V(W * 2, 0.4, 1.9), 0, 0.35, 1, rgb(76, 69, 62), M.Wood)
	put(V(W * 2, 0.22, 2.4), 0, 2.65, 1.25, rgb(240, 216, 174), M.Wood)
	put(V(W * 2, 0.35, 2.3), 0, TOP + 0.2, 1.15, WHITE, M.SmoothPlastic)
	bit(model, V(W * 2 - 0.4, 0.1, 0.14), at * CFrame.new(0, TOP - 0.05, 0.6), rgb(255, 128, 198), M.Neon)
	for _, x in { -10, 0, 10 } do
		local glow = bit(model, V(0.1, 0.1, 0.1), at * CFrame.new(x, TOP - 0.6, 1.2), WHITE)
		glow.Transparency = 1
		local light = Instance.new("PointLight")
		light.Color, light.Range, light.Brightness = rgb(255, 120, 196), 7, 0.9
		light.Parent = glow
	end
	for _, x in { -W + 0.1, -9.3, -5.2, 5.2, 10.1, W - 0.1 } do put(V(0.22, TOP - LOW, 0.9), x, (TOP + LOW) / 2, 0.6, WHITE, M.SmoothPlastic) end

	-- The signs of the brands on the shelf, and crash pads between them
	local function brand(x, w, h, text, back, ink, font)
		local board = put(V(w, h, 0.2), x, TOP + 0.45 + h / 2, 1.6, back, M.SmoothPlastic)
		words(board, text, ink, font)
	end
	brand(0, 7.6, 2.4, "GURTH BOSSES\nCLIMBING SHOP", rgb(35, 48, 45), rgb(255, 210, 63))
	brand(-7.3, 3.6, 1.4, "patagurth", rgb(240, 139, 182), rgb(51, 35, 45))
	brand(7.5, 4, 1.4, "GURTHTERYX", rgb(44, 58, 42), rgb(232, 240, 216))
	brand(12.6, 4, 1.4, "GURTHCOSTER", rgb(226, 71, 47), rgb(255, 255, 255))
	crashPad(model, at * CFrame.new(-11.2, TOP + 1.75, 1.2), 3, 2.7, rgb(30, 167, 196), rgb(232, 68, 47), rgb(34, 37, 41))
	crashPad(model, at * CFrame.new(-13.9, TOP + 1.6, 1.2), 2.2, 2.4, rgb(216, 226, 58), rgb(43, 46, 52), rgb(58, 61, 66))

	-- Ropes on the left
	local ropes = { { rgb(47, 127, 214), WHITE, rgb(244, 194, 43) }, { rgb(236, 106, 77), rgb(255, 227, 184), rgb(58, 155, 122) }, { rgb(67, 176, 92), rgb(255, 243, 107), rgb(226, 82, 126) }, { rgb(138, 99, 201), rgb(243, 211, 255), rgb(64, 183, 201) } }
	for i, r in ropes do
		hangingRope(model, at * CFrame.new(-15.6 + i * 1.35, 8, 0.3), r[1], r[2], r[3])
		local o = ropes[i % 4 + 1]
		hangingRope(model, at * CFrame.new(-15.6 + i * 1.35, 5, 0.3), o[3], o[1], r[1])
	end
	-- Jackets and fleeces of patagurth, then the shirts of the Gurth Bosses in the middle
	shirt(model, at * CFrame.new(-8.2, 8.9, 0.7), items["top-fleece"], 1.05)
	shirt(model, at * CFrame.new(-6.2, 8.9, 0.7), items["top-snow-pink"], 1.05)
	trousers(model, at * CFrame.new(-8.1, 6, 0.6), items["pants-snow-plum"])
	trousers(model, at * CFrame.new(-6.3, 6, 0.6), items["pants-snow-teal"])
	shirt(model, at * CFrame.new(-3.6, 8.9, 0.7), items["top-bosses"], 1.15)
	shirt(model, at * CFrame.new(3.6, 8.9, 0.7), items["top-murphy"], 1.15)
	shirt(model, at * CFrame.new(-1.3, 8.9, 0.7), items["top-keep"], 1)
	shirt(model, at * CFrame.new(1.2, 8.9, 0.7), items["top-blue"], 1)
	-- Chalk bags and hats below them
	for i, colour in catalog.bags do
		local bag = at * CFrame.new(-4.7 + i * 1.1, 5.6, 0.75)
		rod(model, 0.85, 0.66, bag * CFrame.Angles(0, 0, math.pi / 2), colour, M.Fabric)
		rod(model, 0.2, 0.74, bag * CFrame.new(0, 0.45, 0) * CFrame.Angles(0, 0, math.pi / 2), rgb(240, 236, 226), M.Fabric)
		tube(model, { (bag * CFrame.new(-0.3, 0.5, 0)).Position, (bag * CFrame.new(0, 1, -0.2)).Position, (bag * CFrame.new(0.3, 0.5, 0)).Position }, 0.06, BLACK, false)
	end
	for i, id in { "hat-beanie", "hat-teal", "hat-cap", "hat-sand", "hat-blue" } do hat(model, at * CFrame.new(1.2 + (i - 1) * 0.95, if i % 2 == 0 then 4.9 else 5.9, 0.75), items[id]) end
	for i = 0, 8 do -- quickdraws
		local draw = at * CFrame.new(-4.4 + i * 0.5, 4.3, 0.4)
		for _, y in { 0.35, -0.5 } do egg(model, V(0.2, 0.42, 0.08), draw * CFrame.new(0, y, 0), if i % 2 == 0 then rgb(201, 206, 212) else rgb(240, 166, 58), M.Metal) end
		bit(model, V(0.12, 0.55, 0.06), draw * CFrame.new(0, -0.07, 0), ropes[i % 4 + 1][1], M.Fabric)
	end
	-- Harnesses, and the shoes on their shelves
	for i, h in { { rgb(226, 69, 47), rgb(32, 37, 43) }, { rgb(42, 111, 184), rgb(243, 168, 59) }, { rgb(60, 64, 72), rgb(127, 209, 59) }, { rgb(122, 79, 181), rgb(233, 227, 247) }, { rgb(31, 143, 122), rgb(246, 208, 77) } } do
		harness(model, at * CFrame.new(5.4 + i * 1.62, 9, 0.3), h[1], h[2])
	end
	for row = 0, 2 do
		local y = 3.5 + row * 1.35
		put(V(9.5, 0.12, 1.3), 10.05, y, 0.9, rgb(93, 90, 87), M.Metal)
		bit(model, V(9.5, 0.22, 0.06), at * CFrame.new(10.05, y - 0.02, 1.57), rgb(247, 243, 234))
		for i = 0, 6 do
			local pair = (i + row) % #catalog.shoes + 1
			for _, s in { -0.25, 0.25 } do shoe(model, at * CFrame.new(6.1 + i * 1.32 + s, y + 0.06, 0.95) * CFrame.Angles(0, 0.35, 0), catalog.shoes[pair], ({ WHITE, rgb(120, 124, 130), rgb(40, 196, 190), rgb(106, 31, 134) })[pair]) end
			bit(model, V(0.5, 0.15, 0.04), at * CFrame.new(6.1 + i * 1.32, y - 0.02, 1.62), rgb(226, 82, 126))
		end
	end
	for i, colour in { rgb(214, 69, 127), rgb(40, 163, 168), rgb(240, 180, 41), rgb(47, 95, 168), rgb(236, 231, 220) } do -- folded shirts
		put(V(1.5, 0.24, 1.2), -9.8 + i % 2 * 0.06, 2.72 + i * 0.25, 1.4, colour, M.Fabric)
		put(V(1.5, 0.24, 1.2), -7.9 - i % 2 * 0.06, 2.72 + i * 0.25, 1.4, rgb(255, 255, 255):Lerp(colour, 0.6), M.Fabric)
	end

	-- The rail with clothes, at the left
	local rail = at * CFrame.new(-10.4, 0, 7.6) * CFrame.Angles(0, 0.45, 0)
	rod(model, 6.6, 0.16, rail * CFrame.new(0, 5.6, 0), rgb(58, 59, 63), M.Metal)
	for _, x in { -3.1, 3.1 } do
		rod(model, 5.6, 0.16, rail * CFrame.new(x, 2.8, 0) * CFrame.Angles(0, 0, math.pi / 2), rgb(58, 59, 63), M.Metal)
		rod(model, 2, 0.16, rail * CFrame.new(x, 0.35, 0) * CFrame.Angles(0, math.pi / 2, 0), rgb(58, 59, 63), M.Metal)
	end
	for i, id in { "top-ridge", "top-snow-camo", "top-hoodie", "top-mustard", "top-snow-pink", "top-white", "top-murphy", "top-fleece", "top-pink" } do
		shirt(model, rail * CFrame.new(-3 + i * 0.6, 5.25, 0) * CFrame.Angles(0, math.pi / 2 - 0.25, 0), { color = items[id].color, A = items[id].A, make = items[id].make, warm = items[id].warm }, 1.15)
	end

	-- The table with boots, ropes and a bench to try shoes on, at the right
	local desk = at * CFrame.new(10, 0, 8.4)
	part(model, V(6.6, 0.25, 3), desk * CFrame.new(0, 2.7, 0), WHITE, M.SmoothPlastic)
	part(model, V(6.2, 2.5, 2.6), desk * CFrame.new(0, 1.35, 0), STEEL, M.Metal)
	part(model, V(5.6, 0.35, 1.6), desk * CFrame.new(-0.3, 1.5, 2.5), rgb(70, 72, 78), M.Leather)
	for _, x in { -2.8, 2.2 } do part(model, V(0.25, 1.3, 1.4), desk * CFrame.new(x, 0.75, 2.5), BLACK, M.Metal) end
	ropeHeap(model, desk * CFrame.new(-2.3, 2.83, 0.2), rgb(143, 209, 74), rgb(234, 255, 208))
	ropeHeap(model, desk * CFrame.new(2.3, 2.83, 0.2), rgb(240, 122, 60), rgb(255, 226, 196))
	for i, id in { "boots-gurtiva-black", "boots-gurtiva-blue", "boots-gurtiva-pink" } do
		local boot = desk * CFrame.new(-1.8 + i * 0.9, 2.85, 0)
		egg(model, V(0.5, 0.45, 1.1), boot * CFrame.new(0, 0.25, 0.15), items[id].color, M.Leather)
		rod(model, 0.8, 0.46, boot * CFrame.new(0, 0.62, -0.15) * CFrame.Angles(0, 0, math.pi / 2), items[id].color, M.Leather)
		bit(model, V(0.5, 0.14, 1.1), boot * CFrame.new(0, 0.06, 0.12), BLACK, M.Rubber)
	end

	-- Lamps on a rail under the beams
	rod(model, 27, 0.12, at * CFrame.new(0, HIGH - 0.4, 6.6), rgb(60, 60, 64), M.Metal)
	for i = -3, 3 do
		local spot = part(model, V(0.9, 0.55, 0.55), at * CFrame.new(i * 4, HIGH - 0.9, 6.4) * CFrame.Angles(-0.6, 0, 0) * CFrame.Angles(0, 0, math.pi / 2), WHITE, M.Metal, { Shape = Enum.PartType.Cylinder, CanCollide = false })
		egg(model, V(0.4, 0.4, 0.2), at * CFrame.new(i * 4, HIGH - 1.3, 6.15), rgb(255, 246, 226), M.Neon)
		if i % 3 == 0 then
			local aim = bit(model, V(0.2, 0.2, 0.2), at * CFrame.new(i * 3.3, HIGH - 1.4, 7) * CFrame.Angles(0.95, 0, 0), WHITE)
			aim.Transparency = 1
			lamp(aim, "SpotLight", 20, 2.6, false)
		end
		spot.CastShadow = false
	end
	-- The sign at the front, and the mat to stand on
	local sign = put(V(12, 2.6, 0.4), 0, HIGH + 2.3, DEEP - 0.2, rgb(70, 50, 36), M.Wood)
	words(sign, "CLIMBING SHOP", rgb(255, 210, 63))
	put(V(12.5, 3, 0.2), 0, HIGH + 2.3, DEEP - 0.4, PLY[1], M.Wood)
	local pad = bit(model, V(5.4, 0.12, 3.6), at * CFrame.new(0, 0.3, 9), rgb(48, 50, 56), M.Carpet)
	pad.Name = "ShopPad"
	pad:SetAttribute("Shop", true)
	words(pad, "STAND HERE\nTO SHOP", rgb(246, 236, 214), nil, Enum.NormalId.Top)
	model.Parent = parent
end

-- ---------- Everything ----------

function Lobby.build(parent, maps, catalog)
	random = Random.new(21)
	local folder = Instance.new("Folder")
	folder.Name = "Lobby"
	hall(folder)
	for i, map in maps do doorway(folder, map, (i - 3) % SIDES) end
	shop(folder, catalog)
	-- Outside the windows: grass and trees
	disc(folder, V(0, -4.1, 0), 420, 4, rgb(96, 146, 62), M.Grass)
	for i = 1, 40 do
		local a = i * 2.4
		local away = 92 + (i % 12) * 7
		local x, z, tall = math.sin(a) * away, math.cos(a) * away, between(18, 34)
		disc(folder, V(x, tall / 2 - 3, z), between(1.8, 3), tall, rgb(96, 70, 48), M.Wood)
		for k = 1, 3 do egg(folder, V(1, 0.8, 1) * (between(13, 17) - k * 2), CFrame.new(x + between(-2, 2), tall - 6 + k * 3.4, z + between(-2, 2)), rgb(56, 98, 42):Lerp(rgb(116, 158, 66), random:NextNumber(0, 1)), M.LeafyGrass) end
	end
	local spawn = Instance.new("SpawnLocation")
	spawn.Size, spawn.CFrame = V(14, 0.4, 8), CFrame.new(0, -0.1, 30)
	spawn.Anchored, spawn.Transparency, spawn.CanCollide, spawn.Neutral, spawn.Duration = true, 1, false, true, 0
	spawn.Parent = folder
	folder.Parent = parent
	return folder
end

return Lobby

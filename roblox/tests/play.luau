-- Plays the built place file without Roblox: a stand-in for the engine, the real scripts, and a player that climbs.
-- Every property the scripts set is checked against Roblox's own list, so a wrong name is an error.
--   rojo build -o /tmp/dyno.rbxl && lune run tests/play /tmp/dyno.rbxl [seed] [seconds] [skill]
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local roblox = require("@lune/roblox")
local database = roblox.getReflectionDatabase()
local file, seed, LIMIT, SKILL = process.args[1], tonumber(process.args[2] or "1"), tonumber(process.args[3] or "120"), tonumber(process.args[4] or "1")
local dice = math.random
math.randomseed(seed)

-- Virtual time
local now, sleeping = 0, {}
local function run(thread, ...)
	local ok, problem = coroutine.resume(thread, ...)
	if not ok then error(tostring(problem) .. "\n" .. debug.traceback(thread), 0) end
end
local function start(f, ...)
	local thread = if type(f) == "thread" then f else coroutine.create(f)
	run(thread, ...)
	return thread
end
local function later(s, f, ...) table.insert(sleeping, { at = now + s, f = f, args = { ... } }) end
local fakeTask = {
	wait = function(s) later(s or 0, coroutine.running()); return coroutine.yield() end,
	spawn = start, defer = start, delay = later,
}
local function signal()
	local s = { list = {} }
	function s:Connect(f) local c = { f = f }; function c:Disconnect() c.f = nil end; table.insert(s.list, c); return c end
	function s:Fire(...) for _, c in table.clone(s.list) do if c.f then start(c.f, ...) end end end
	function s:Wait() error("waits for a signal that the test never fires") end
	return s
end

-- Instances
local function findProperty(class, name)
	while class do
		local info = database:GetClass(class)
		if not info then return nil end
		if info.Properties[name] then return info.Properties[name] end
		class = info.Superclass
	end
	return nil
end
local function isA(class, wanted)
	while class do
		if class == wanted then return true end
		local info = database:GetClass(class)
		class = info and info.Superclass
	end
	return false
end
local EVENTS = {}
for name in string.gmatch("PreSimulation CharacterAdded PlayerAdded PlayerRemoving Heartbeat InputBegan WindowFocusReleased Died Activated CharacterAppearanceLoaded OnServerEvent OnClientEvent DescendantAdded Changed", "%S+") do EVENTS[name] = true end
local methods, mt, made = {}, {}, 0
local player
local function new(class)
	assert(database:GetClass(class), "No class " .. class)
	made += 1
	return setmetatable({ _ = { class = class, props = { Name = class }, kids = {}, signals = {}, attributes = {} } }, mt)
end
function mt.__index(t, k)
	local me = rawget(t, "_")
	if k == "ClassName" then return me.class end
	if methods[k] then return methods[k] end
	if EVENTS[k] then me.signals[k] = me.signals[k] or signal(); return me.signals[k] end
	if k == "Parent" then return me.parent end
	if isA(me.class, "BasePart") then
		if k == "Position" then return (me.props.CFrame or roblox.CFrame.new()).Position end
		if k == "CFrame" then return me.props.CFrame or roblox.CFrame.new() end
	end
	if me.props[k] ~= nil then return me.props[k] end
	for kid in me.kids do if kid.Name == k then return kid end end
	local info = findProperty(me.class, k)
	if info then
		local class = me.class
		while class do
			local c = database:GetClass(class)
			if c.DefaultProperties[k] ~= nil then return c.DefaultProperties[k] end
			class = c.Superclass
		end
		return nil
	end
	error(`{k} is not a member of {me.class} "{me.props.Name}"`, 2)
end
function mt.__newindex(t, k, v)
	local me = rawget(t, "_")
	if k == "Parent" then
		if me.parent then rawget(me.parent, "_").kids[t] = nil end
		me.parent = v
		if v then rawget(v, "_").kids[t] = true end
		return
	end
	if k == "OnServerInvoke" then me.invoke = v return end
	local info = findProperty(me.class, k) or error(`{k} is not a property of {me.class}`, 2)
	local want, got = tostring(info.Datatype), typeof(v)
	if got == "EnumItem" then
		assert(want == "Enum<" .. tostring(v.EnumType) .. ">" or want:find(tostring(v.EnumType), 1, true), `{me.class}.{k} is {want}, not {v}`)
	elseif want ~= got and v ~= nil then
		local fine = (got == "number" and (want:find("Int") or want:find("Float"))) or (got == "string" and want == "String") or (got == "boolean" and want == "Bool") or (got == "table" and want == "Ref")
			or (k == "Position" and got == "Vector3") or (want == "OptionalCFrame") or (k == "Font")
		if not fine then error(`{me.class}.{k} wants {want} and got {got}`, 2) end
	end
	if isA(me.class, "BasePart") then
		if typeof(v) == "Vector3" and (v.X ~= v.X or v.Y ~= v.Y or v.Z ~= v.Z) then error(`{k} is not a number`, 2) end
		if k == "Position" then me.props.CFrame = roblox.CFrame.new(v) return end
		if k == "CFrame" and v.X ~= v.X then error("CFrame is not a number", 2) end
	end
	me.props[k] = v
end
function methods:FindFirstChild(name) for kid in rawget(self, "_").kids do if kid.Name == name then return kid end end return nil end
function methods:WaitForChild(name) return self:FindFirstChild(name) or error(`waits forever for {name} in {self.Name}`, 2) end
function methods:GetChildren() local l = {}; for kid in rawget(self, "_").kids do table.insert(l, kid) end; return l end
function methods:GetDescendants() local l = {}; local function add(x) for kid in rawget(x, "_").kids do table.insert(l, kid); add(kid) end end; add(self); return l end
function methods:IsA(class) return isA(self.ClassName, class) end
function methods:Destroy() for _, kid in self:GetChildren() do kid:Destroy() end; self.Parent = nil end
function methods:SetAttribute(k, v) rawget(self, "_").attributes[k] = v end
function methods:GetAttribute(k) return rawget(self, "_").attributes[k] end
function methods:GetService(name) for kid in rawget(self, "_").kids do if kid.ClassName == name then return kid end end local s = new(name); s.Parent = self; return s end
function methods:BindToClose(f) rawget(self, "_").close = f end
function methods:GetPlayers() return if player then { player } else {} end
function methods:ChangeState() end
function methods:FireServer(...) self.OnServerEvent:Fire(player, ...) end
function methods:FireClient(_, ...) self.OnClientEvent:Fire(...) end
local groups = {}
function methods:RegisterCollisionGroup(name) groups[name] = true end
function methods:CollisionGroupSetCollidable(x, y) assert((groups[x] or x == "Default") and (groups[y] or y == "Default")) end
function methods:SetMaterialColor() end
function methods:FillBlock() end
function methods:FillCylinder() end
function methods:IsStudio() return true end
function methods:HasAppearanceLoaded() return true end
function methods:InvokeServer(...) return rawget(self, "_").invoke(player, ...) end
function methods:FindFirstChildOfClass(class) for kid in rawget(self, "_").kids do if kid.ClassName == class then return kid end end return nil end
function methods:Clone()
	local copy = new(self.ClassName)
	for k, v in rawget(self, "_").props do rawget(copy, "_").props[k] = v end
	for _, kid in self:GetChildren() do kid:Clone().Parent = copy end
	return copy
end
function methods:FillBall() end
function methods:GetGuiInset() return roblox.Vector2.new(0, 36), roblox.Vector2.zero end
function methods:WorldToViewportPoint(p)
	local o = self.CFrame:PointToObjectSpace(p)
	local s = 360 / math.tan(math.rad(35)) / math.max(-o.Z, 0.01)
	return roblox.Vector3.new(640 + o.X * s, 360 - o.Y * s, -o.Z), true
end
local render, actions = {}, {}
function methods:BindToRenderStep(_, _, f) table.insert(render, f) end
function methods:BindActionAtPriority(_, f, _, _, ...) for _, key in { ... } do actions[key] = f end end
local saved = {}
function methods:GetDataStore() return { GetAsync = function(_, k) return saved[k] end, UpdateAsync = function(_, k, f) saved[k] = f(saved[k]) end } end
local function press(key, down)
	return actions[key]("", if down then roblox.Enum.UserInputState.Begin else roblox.Enum.UserInputState.End, { KeyCode = key })
end

-- The place file, with its scripts
local game_ = new("DataModel")
local sources = {}
local function copy(from, to)
	for _, kid in from:GetChildren() do
		if not database:GetClass(kid.ClassName) then continue end
		local own = new(kid.ClassName)
		own.Name = kid.Name
		if kid:IsA("Part") or kid:IsA("WedgePart") then
			for _, name in { "Size", "CFrame", "Color", "Material", "Transparency", "Shape" } do if name == "Shape" and not kid:IsA("Part") then continue end own[name] = (kid :: any)[name] end
			for name, value in kid:GetAttributes() do own:SetAttribute(name, value) end
		end
		if kid:IsA("LuaSourceContainer") then sources[own] = kid.Source end
		own.Parent = to
		copy(kid, own)
	end
end
copy(roblox.deserializePlace(fs.readFile(file)), game_)
local workspace_ = game_:GetService("Workspace")
if not workspace_:FindFirstChild("Terrain") then new("Terrain").Parent = workspace_ end
local view = new("Camera")
view.Parent = workspace_
view.CFrame = roblox.CFrame.new(0, 8, 36)
workspace_.CurrentCamera = view
rawget(view, "_").props.ViewportSize = roblox.Vector2.new(1280, 720)

-- Lune has no Random, so this one is different from Roblox's, but it repeats in the same way
local function makeRandom(s)
	local state = (s or 12345) % 4294967296
	local function nextOne()
		state = (state + 0x6d2b79f5) % 4294967296
		local t = bit32.bxor(state, bit32.rshift(state, 15))
		t = (t * 2654435 + 12345) % 4294967296
		t = bit32.bxor(t, bit32.rshift(t, 13))
		t = (t * 1664525 + 1013904223) % 4294967296
		return bit32.bxor(t, bit32.rshift(t, 16)) / 4294967296
	end
	return { NextNumber = function(_, a, b) return (a or 0) + nextOne() * ((b or 1) - (a or 0)) end, NextInteger = function(_, a, b) return a + math.floor(nextOne() * (b - a + 1)) end }
end

local ticks = 0
local function side()
	local loaded, env = {}, {}
	local function load(script)
		local own = table.clone(env)
		own.script = script
		return luau.load(luau.compile(sources[script]), { debugName = script.Name, environment = own, injectGlobals = true })
	end
	for _, name in { "Vector3", "Vector2", "CFrame", "Color3", "UDim", "UDim2", "Enum", "NumberSequence", "NumberRange", "ColorSequence", "Font" } do env[name] = roblox[name] end
	env.game, env.workspace, env.task = game_, workspace_, fakeTask
	env.Random = { new = function(s) return makeRandom(s or seed) end }
	env.Instance = { new = new }
	env.os = setmetatable({ clock = function() ticks += 1e-5; return now + ticks % 0.015 end }, { __index = os })
	env.warn = function(...) print("WARN", ...) end
	env.require = function(m)
		if loaded[m] == nil then loaded[m] = { load(m)() } end
		return loaded[m][1]
	end
	return load, env
end

local function find(class, name) for _, s in game_:GetDescendants() do if s.ClassName == class and s.Name == name then return s end end error(name) end
local runServer = side()
start(runServer(find("Script", "Server")))
print("server started, parts:", made)

player = new("Player")
player.Parent = game_:GetService("Players")
local players = game_:GetService("Players")
rawget(players, "_").props.LocalPlayer = player
new("PlayerGui").Parent = player
local character = new("Model")
character.Name = "Me"
local function body(name, x, y, z) local p = new("Part"); p.Name = name; p.Size = roblox.Vector3.new(x, y, z); p.Parent = character; return p end
local root = body("HumanoidRootPart", 2, 2, 1)
-- The joints of a normal blocky body, old or new
local NEW_JOINTS = process.args[7] == "new"
local parts = { HumanoidRootPart = root }
local order = {}
local function joint(name, parent, size, a, b)
	local V, CF = roblox.Vector3.new, roblox.CFrame.new
	local p = body(name, table.unpack(size))
	parts[name] = p
	local j = new(if NEW_JOINTS then "AnimationConstraint" else "Motor6D")
	if NEW_JOINTS then
		local x, y = new("Attachment"), new("Attachment")
		x.CFrame, y.CFrame, x.Parent, y.Parent = CF(table.unpack(a)), CF(table.unpack(b)), parts[parent], p
		j.Attachment0, j.Attachment1 = x, y
	else j.C0, j.C1, j.Part0, j.Part1 = CF(table.unpack(a)), CF(table.unpack(b)), parts[parent], p end
	j.Name, j.Parent = name .. "Joint", p
	p.Color = if name:find("Arm") or name:find("Hand") or name == "Head" then roblox.Color3.new(1, 0.8, 0.6) elseif name:find("Torso") then roblox.Color3.new(0.9, 0.2, 0.2) else (if name:find("Left") then roblox.Color3.new(0.2, 0.3, 0.9) else roblox.Color3.new(0.1, 0.5, 0.8))
	table.insert(order, { j = j, parent = parts[parent], child = p, a = CF(table.unpack(a)), b = CF(table.unpack(b)) })
end
joint("LowerTorso", "HumanoidRootPart", { 2, 0.4, 1 }, { 0, -1, 0 }, { 0, -0.2, 0 })
joint("UpperTorso", "LowerTorso", { 2, 1.6, 1 }, { 0, 0.2, 0 }, { 0, -0.8, 0 })
joint("Head", "UpperTorso", { 1.2, 1.2, 1.2 }, { 0, 0.8, 0 }, { 0, -0.6, 0 })
for s, x in { Left = -1, Right = 1 } do
	joint(s .. "UpperArm", "UpperTorso", { 1, 1.17, 1 }, { x, 0.56, 0 }, { -x * 0.5, 0.39, 0 })
	joint(s .. "LowerArm", s .. "UpperArm", { 1, 1.05, 1 }, { 0, -0.33, 0 }, { 0, 0.26, 0 })
	joint(s .. "Hand", s .. "LowerArm", { 1, 0.3, 1 }, { 0, -0.5, 0 }, { 0, 0.12, 0 })
	joint(s .. "UpperLeg", "LowerTorso", { 1, 1.22, 1 }, { x * 0.5, -0.2, 0 }, { 0, 0.42, 0 })
	joint(s .. "LowerLeg", s .. "UpperLeg", { 1, 1.19, 1 }, { 0, -0.4, 0 }, { 0, 0.38, 0 })
	joint(s .. "Foot", s .. "LowerLeg", { 1, 0.3, 1 }, { 0, -0.55, 0 }, { 0, 0.1, 0 })
end
local function applyJoints()
	for _, o in order do o.child.CFrame = o.parent.CFrame * o.a * (o.j.Transform or roblox.CFrame.new()) * o.b:Inverse() end
end
local humanoid = new("Humanoid")
humanoid.RigType, humanoid.HipHeight = roblox.Enum.HumanoidRigType.R15, 2
humanoid.Parent = character
new("Animator").Parent = humanoid
root.CFrame = roblox.CFrame.new(0, 3, 24)
player.Character, character.Parent = character, workspace_
players.PlayerAdded:Fire(player)

local loadClient, env = side()
if process.args[9] == "short" then
	local maps = find("ModuleScript", "Maps")
	sources[maps] = sources[maps]:gsub("pitches = FREERIDER", 'pitches = { { "First", 30, 0.5 }, { "Last", 55, 1 } }')
end
-- The test looks at "me" from inside the climb script
local climb = find("LocalScript", "Climb")
sources[climb] = sources[climb] .. "\nTEST.me, TEST.plan, TEST.map, TEST.turn = me, function() return plan end, function() return map and map.id end, turn"
env.TEST = {}
local clock = os.clock()
start(loadClient(climb))
print(("client started, parts: %d, %.0f ms"):format(made, (os.clock() - clock) * 1000))
local me = env.TEST.me
local Maps = env.require(find("ModuleScript", "Maps"))
local WANTED, walk = process.args[8] or "tree", 1
local stats

-- Writes all parts to a file, to make a picture of them
local FALL, SHOTS = tonumber(process.args[5] or ""), process.args[6]
local SPECIAL = process.args[9] -- "goat": goes to goats, "freeze": no fires, "short": El Capitan with only its last pitch
local function shoot(n)
	local lines = {}
	for _, p in workspace_:GetDescendants() do
		if p.ClassName ~= "Part" and p.ClassName ~= "WedgePart" or p.Transparency == 1 or p == root or (p.Position - root.Position).Magnitude > (if string.find(n, "%d") then 45 else 130) then continue end
		local c = p.Color
		table.insert(lines, `[{if p.ClassName == "WedgePart" then 3 elseif p:FindFirstChildOfClass("SpecialMesh") then 1 elseif p.Shape == roblox.Enum.PartType.Ball then 1 elseif p.Shape == roblox.Enum.PartType.Cylinder then 2 else 0},{p.Size.X},{p.Size.Y},{p.Size.Z},{table.concat({ p.CFrame:GetComponents() }, ",")},{c.R},{c.G},{c.B},{p.Transparency}]`)
	end
	local hands = {}
	for _, a in {} do table.insert(hands, `[{a.WorldPosition.X},{a.WorldPosition.Y},{a.WorldPosition.Z}]`) end
	fs.writeFile(`{SHOTS}{n}.json`, `\{"focus":[{root.Position.X},{root.Position.Y},{root.Position.Z}],"mode":"{me.mode}","hands":[{table.concat(hands, ",")}],"camera":[{table.concat({ view.CFrame:GetComponents() }, ",")}],"parts":[{table.concat(lines, ",")}]}`)
end

-- Nothing may jump from one frame to the next, except when somebody misses and falls
local last, jump = {}, { far = 0 }
local function checkBody()
	for name, p in parts do
		local at = p.Position - root.Position * 0
		if last[name] and me.mode ~= "foot" and me.mode ~= "fall" and last.mode ~= "foot" then
			local far = (at - last[name]).Magnitude
			if far > jump.far then jump = { far = far, name = name, mode = me.mode, kind = me.move and me.move.kind, now = now } end
		end
		last[name] = at
	end
	last.mode = me.mode
end
-- A picture every few frames of the first reach, dyno and climb onto a platform
local seen, filming = {}, nil
local function film()
	if not SHOTS then return end
	local kind = if me.aim and me.mode == "hold" then (if me.aim.dyno then "dyno" else "reach") elseif me.move and me.move.kind == "stand" then "stand" else nil
	if not filming and kind and not seen[kind] and now > 3 then seen[kind] = true; filming = { kind = kind, n = 0, at = now } end
	if filming and now >= filming.at then
		shoot("-" .. filming.kind .. filming.n)
		filming.n += 1
		filming.at += if filming.kind == "stand" then 0.16 else 0.13
		if filming.n == 10 then filming = nil end
	end
end

local function findButton(text, parent)
	for _, b in (parent or player:FindFirstChild("PlayerGui")):GetDescendants() do if b.ClassName == "TextButton" and b.Text == text then return b end end
	error("no button " .. text)
end
-- Walks to the shop, buys what is needed for the snowy mountain, and goes through the teleport
local visit = 0
function visitLobby()
	if player:FindFirstChild("leaderstats") then visit += 1 end
	local function stand(name, id)
		for _, item in workspace_:FindFirstChild("Lobby"):GetDescendants() do
			if item.Name == name and (not id or item:GetAttribute("Map") == id) then root.CFrame = roblox.CFrame.new(item.Position.X, 3, item.Position.Z) end
		end
	end
	if visit == 5 and SHOTS then shoot("-lobby") end
	if visit == 10 and WANTED == "snow" then stand("Door", "snow")
	elseif visit == 14 then assert(not env.TEST.map() and me.mode == "foot"); stand("ShopPad")
	elseif visit == 20 then
		for _, want in { { "Upgrades" }, { "Tops", "Plum fleece" }, { "Pants", "Plum snow pants" }, { "Hats", "Frog hat" }, { "Glasses", "Pink Gurthley goggles" }, { "Snow boots", "Black La Gurtiva snow boots" } } do
			findButton(want[1]).Activated:Fire()
			if not want[2] then findButton("Upgrade: 20 coins").Activated:Fire() continue end
			for _, t in player:FindFirstChild("PlayerGui"):GetDescendants() do
				if t.ClassName == "TextLabel" and t.Text == want[2] then
					for _, b in t.Parent:GetChildren() do if b.ClassName == "TextButton" then b.Activated:Fire() break end end
					break
				end
			end
		end
		print("in the shop, coins left:", player:FindFirstChild("leaderstats").Coins.Value, "strength", player:GetAttribute("Strength"), "hat", player:GetAttribute("Wear_hat"))
		if SHOTS then shoot("-shop") end
		findButton("X").Activated:Fire()
	elseif visit == 30 then if WANTED == "tutorial" then findButton("TUTORIAL").Activated:Fire() else stand("Door", WANTED) end end
end

-- What the tutorial does
local card, lastStep
local function watchTutorial()
	card = card or env.require(find("ModuleScript", "Tutorial"))
	if card.step ~= lastStep then print(("%.1f s: tutorial step %s, %s, height %.1f"):format(now, tostring(card.step), me.mode, root.Position.Y)); lastStep = card.step
		if SHOTS and card.step then shoot("-tut-" .. card.step) end
	end
end

-- The player
local DT = 1 / 60
local SPACE = roblox.Enum.KeyCode.Space
local run_, pressed
local slowest, was
run_, pressed, stats, slowest, was = game_:GetService("RunService"), 0, { reach = 0, dyno = 0, falls = 0, rest = 0, top = 0, slip = 0 }, 0, "foot"
local reasons, think = {}, 0
while now < LIMIT do
	now += DT
	for i = #sleeping, 1, -1 do
		local s = sleeping[i]
		if s and s.at <= now then table.remove(sleeping, i); start(s.f, table.unpack(s.args)) end
	end
	-- Physics: only falling, and standing on whatever is below
	local plan, map = env.TEST.plan(), Maps.byId[env.TEST.map() or ""]
	if not map then
		if me.mode == "foot" then visitLobby() end
	elseif me.mode == "fall" and not me.animal then
		local v = root.AssemblyLinearVelocity - roblox.Vector3.new(0, 196 * DT, 0)
		local p = root.Position + v * DT
		local floor = if map.id == "sea" and map:flat(p).Magnitude > map.radius + 13 then -19 else 1
		if p.Y < floor then p, v = roblox.Vector3.new(p.X, floor, p.Z), roblox.Vector3.zero end
		root.AssemblyLinearVelocity, root.CFrame = v, roblox.CFrame.new(p)
	elseif me.mode == "foot" then
		humanoid.FloorMaterial = roblox.Enum.Material.Grass
		local a = map:angle(root.Position)
		local deck = plan:deckBelow(root.Position.Y, a)
		-- Walk to the wall, and along it until there is a hold
		if deck.igloo and me.warm < 0.6 then a += math.clamp(-env.TEST.turn(deck.a, a), -DT * 0.5, DT * 0.5)
		elseif not me.aim and not me.target then
			a += DT * 0.5 * walk
			if deck.half and math.abs(env.TEST.turn(deck.a, a)) > deck.half then walk = -walk; a += DT * walk end
		end
		if deck.top then stats.summit = now; if SHOTS then shoot("-top") end break end
		root.CFrame = roblox.CFrame.new(map:place(a, deck.h + 3, map.radius + 3))
	end
	if SPECIAL == "goat" and me.mode == "hold" and not me.aim then
		for _, p in me.options do if p.goat then me.target = p end end
	elseif SPECIAL == "freeze" and me.mode == "hold" and me.at.h > 40 and me.warm > 0.02 and not me.frozen then me.warm, me.frozen = 0.02, true end
	if me.duel and SHOTS and not seen.duel then seen.duel = true; shoot("-duel") end
	if me.gull and me.gull.t > 1.3 and SHOTS and not seen.gull then seen.gull = true; shoot("-gull") end
	if me.mode == "foot" and me.high > 30 and SHOTS and not seen.ledge then seen.ledge = true; shoot("-ledge") end
	if me.mode == "hold" and me.at.h > 70 and SHOTS and not seen.high then seen.high = true; shoot("-high") end
	if me.duel and not me.duel.over and me.duel.t > 0.3 and math.abs(me.duel.x - me.duel.red) < 0.05 and dice() < SKILL ^ 20 then stats.goats = (stats.goats or 0) + 1; press(SPACE, true); press(SPACE, false) end
	if me.gull and me.gull.left and me.gull.left < 0.4 and not me.gull.away and not me.gull.seen then
		me.gull.seen = true
		if dice() < SKILL ^ 20 then stats.gulls = (stats.gulls or 0) + 1; findButton("CLICK!").Activated:Fire() end
	end
	if me.animal and me.fallTime - me.landed > (if me.after == "shark" then 0.75 else 1.6) and SHOTS and not seen.animal then seen.animal = true; shoot("-animal") end
	if me.mode ~= was then
		if me.mode == "fall" then stats.falls += 1; reasons[#reasons + 1] = math.floor(me.high / 1.2) end
		was = me.mode
	end
	think -= DT
	plan = env.TEST.plan()
	if FALL and now > FALL and me.mode == "hold" and me.at.h > 60 and me.at.h - plan:deckBelow(me.at.h, me.at.a).h > 10 then me.strength, FALL = 0, nil end -- falls once from high up
	film()
	watchTutorial()
	if me.aim then
		stats.worst = math.max(stats.worst or 0, me.aim.t)
		if me.aim.on and (me.aim.wait or dice() < 0.25) or (me.aim.t > 0.4 and dice() > SKILL ^ DT) then
			stats[if me.aim.dyno then "dyno" else "reach"] += 1
			press(SPACE, false)
		end
		think = 0.25
	elseif lastStep == "choose" and me.mode == "hold" then press(roblox.Enum.KeyCode.W, true); press(roblox.Enum.KeyCode.W, false)
	elseif think <= 0 and lastStep ~= "rest" and lastStep ~= "end" and me.target and not me.duel and (me.mode == "hold" or (me.mode == "foot" and me.strength > 74 and (not map.cold or me.warm > 0.5 or not plan:deckBelow(root.Position.Y, map:angle(root.Position)).igloo))) then
		if SHOTS and seen.reach and not filming and not seen.dyno and me.mode == "hold" then
			for _, p in me.options do if p.kind == "big" and p.h > me.at.h + 3.4 then me.target = p end end -- a dyno, for the pictures
		end
		press(SPACE, true)
	end
	local t = os.clock()
	run_.PreSimulation:Fire(DT)
	applyJoints()
	checkBody()
	for _, f in render do f(DT) end
	slowest = math.max(slowest, os.clock() - t)
	stats.top = math.max(stats.top, me.high / 1.2)
end

local board = player:FindFirstChild("leaderstats")
print(("seed %d: top %.0f m, best on the server %d, coins %d, %d reaches, %d dynos, %d falls at [%s] m, slowest frame %.0f ms, parts made %d"):format(
	seed, stats.top, board.Best.Value, board.Coins.Value, stats.reach, stats.dyno, stats.falls, table.concat(reasons, " "), slowest * 1000, made))
print(("farthest jump in one frame: %.2f studs, %s in %s %s at %.1f s"):format(jump.far, tostring(jump.name), tostring(jump.mode), tostring(jump.kind), jump.now or 0))
local live = 0
for _ in workspace_:GetDescendants() do live += 1 end
print("parts there now:", live, "goats", stats.goats, "gulls", stats.gulls, "warm", me.warm, "summit", stats.summit, "map", env.TEST.map())
game_:GetService("Players").PlayerRemoving:Fire(player)
for k, v in saved do print("saved", v.best[WANTED], v.coins) end

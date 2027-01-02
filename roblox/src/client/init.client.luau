-- The climb: choosing a hold, aiming, moving, strength, falling and the camera. This runs on each player's own computer.
--
-- mode: "foot"   walking on the ground or on a platform, with the normal Roblox controls
--       "hold"   hanging from a hold
--       "move"   on the way to the next hold (a reach or a dyno), or onto a platform
--       "fall"   falling, and lying on the ground for a moment
--       "gone"   there is no character right now, or it is on the way to another map
--
-- "map" is the map you are on. In the lobby there is none

local ContextActionService = game:GetService("ContextActionService")
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Settings = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Settings"))
local Catalog = require(ReplicatedStorage.Shared:WaitForChild("Catalog"))
local Maps = require(ReplicatedStorage.Shared:WaitForChild("Maps"))
local TreePlan = require(ReplicatedStorage.Shared:WaitForChild("TreePlan"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local Creatures = require(script:WaitForChild("Creatures"))
local Hud = require(script:WaitForChild("Hud"))
local Pose = require(script:WaitForChild("Pose"))
local Shop = require(script:WaitForChild("Shop"))
local Sky = require(script:WaitForChild("Sky"))
local TreeModel = require(script:WaitForChild("TreeModel"))
local Tutorial = require(script:WaitForChild("Tutorial"))

local player = Players.LocalPlayer
local METRE = Settings.studsPerMetre
local turn = TreePlan.turn

while not workspace:GetAttribute("TreeSeed") do workspace:GetAttributeChangedSignal("TreeSeed"):Wait() end
local map: any, plan: any, R: number = nil, nil, 10
local function place(a: number, h: number, rad: number): Vector3 return map:place(a, h, rad) end

local me = {
	mode = "gone",
	strength = Settings.maxStrength,
	holdLeft = 1,
	hand = 1, -- the hand that moved last: -1 is left, 1 is right
	hands = { [-1] = Vector3.zero, [1] = Vector3.zero },
	at = nil :: any, -- the hold, or the place on a platform you reach from
	target = nil :: any,
	options = {} :: any,
	aim = nil :: any,
	move = nil :: any,
	swing = 0, -- how much you swing after a dyno, and for how long already
	swingTime = 0,
	high = 0, -- the highest height of this climb, in studs
	moves = 0,
	fallTime = 0,
	warm = 1, -- on the snowy mountain: 0 is frozen
	duel = nil :: any, -- with a goat
	gull = nil :: any, gullIn = 0,
	rest = nil :: any, -- where you last stood on a platform
	introUntil = 0,
}
local pose: any, root: any, humanoid: any, character: any = nil, nil, nil, nil
local held = {} -- direction keys that are down
local camera = { a = 0, h = 0, rad = 0 }

-- What the upgrades give
local function level(upgrade: string): number return player:GetAttribute(upgrade) or 0 end
local function maxStrength(): number return Settings.maxStrength + Settings.strengthPerTier * level("Strength") end

local function smooth(t: number): number
	t = math.clamp(t, 0, 1)
	return t * t * (3 - 2 * t)
end

-- ---------- The body ----------

local function setGroup(name: string)
	for _, part in character:GetDescendants() do
		if part:IsA("BasePart") then part.CollisionGroup = name end
	end
end

local function standHeight(): number
	return humanoid.HipHeight + root.Size.Y / 2
end

local function feetHeight(): number
	return root.Position.Y - standHeight()
end

local function handPlace(p): Vector3
	return place(p.a, p.h, R + TreePlan.outOf(p))
end

-- ---------- How the body moves ----------
-- The body hangs on springs below the hand, so it swings, sinks and pulls up like something heavy.

local body = { p = Vector3.zero, v = Vector3.zero, roll = 0, rollV = 0, out = 0 }

local function bodyFrame(): CFrame
	return CFrame.lookAt(body.p, map:middle(body.p.Y)) * CFrame.Angles(0, 0, body.roll)
end

-- Starts from where the character is now
local function startBody()
	body.p, body.v, body.roll, body.rollV = root.Position, Vector3.zero, 0, 0
end

-- To the right of somebody who looks at the trunk from this angle
local function rightOf(a: number): Vector3 return Vector3.new(math.cos(a), 0, -math.sin(a)) end
local function awayFrom(a: number): Vector3 return Vector3.new(math.sin(a), 0, math.cos(a)) end

local function spring(goal: Vector3, stiff: number, damp: number, dt: number)
	-- In small steps, or a slow computer would make it jump
	local steps = math.ceil(dt / 0.01)
	for _ = 1, steps do
		body.v += ((goal - body.p) * stiff - body.v * damp) * (dt / steps)
		body.p += body.v * (dt / steps)
	end
	-- Never into the trunk
	if map:flat(body.p).Magnitude < R + 1.05 then body.p = map:onWall(body.p, 1.05) end
end

-- The hips come after the shoulders, so the body leans when it moves to the side
local function leanBody(lean: number, dt: number)
	local want = math.clamp(lean - body.v:Dot(rightOf(map:angle(body.p))) * 0.045, -0.7, 0.7)
	local steps = math.ceil(dt / 0.01)
	for _ = 1, steps do
		body.rollV += ((want - body.roll) * 90 - body.rollV * 11) * (dt / steps)
		body.roll += body.rollV * (dt / steps)
	end
end

local function moveRoot(dt: number)
	root.CFrame = bodyFrame()
	-- Just enough to cancel gravity until the next frame
	root.AssemblyLinearVelocity, root.AssemblyAngularVelocity = Vector3.new(0, workspace.Gravity * dt / 2, 0), Vector3.zero
end

local function keepsOld(): boolean
	return me.prev ~= nil and (handPlace(me.prev) - handPlace(me.at)).Magnitude < pose.arm * 1.35 and me.prev.h > me.at.h - pose.arm * 1.25
end

-- Where the body hangs below a hold: one shoulder is under the hand, and the arm is almost straight
local function hangPlace(p, hand: number, aside: number): Vector3
	local out = R + 1.45 + math.max(0, TreePlan.outOf(p) - 0.75)
	return place(p.a - hand * aside / R, p.h - pose.shoulder.Y - pose.arm * 0.9, out)
end

-- The closest the body has to come, from "start", for this hand to get to a place
local function reachPlace(spot: Vector3, hand: number, start: Vector3): Vector3
	-- The shoulder comes below the hand, and the body goes up just as far as the arm needs
	local a = map:angle(start)
	local right = rightOf(a)
	local offset = right * hand * pose.shoulder.X + Vector3.new(0, pose.shoulder.Y, 0)
	local goal = start + right * (spot - start - offset):Dot(right) * 0.85
	local way = spot - (goal + offset)
	local long = pose.arm * 0.92
	local beside = Vector3.new(way.X, 0, way.Z).Magnitude
	local below = math.sqrt(math.max(0.04, long * long - math.min(beside, long * 0.95) ^ 2))
	if way.Y > below then goal += Vector3.new(0, way.Y - below, 0) end
	return map:onWall(goal, 1.4)
end

local function standFrame(a: number, deckH: number): CFrame
	local spot = place(a, deckH + standHeight() + 0.1, R + 3.4)
	return CFrame.lookAt(spot, map:middle(spot.Y))
end

local function showPose(mode: string, lead: number?)
	pose.lead = lead
	pose:set(mode, me.hands[-1], me.hands[1])
	if mode == "none" or mode == "fall" then Remotes.Pose:FireServer(mode) else Remotes.Pose:FireServer(mode, me.hands[-1], me.hands[1], lead) end
end

-- From walking to hanging: now the game moves the body, and not the Roblox controls
local function takeOver()
	humanoid.PlatformStand = true
	startBody()
	me.prev = nil
	setGroup("Climber")
	workspace.CurrentCamera.CameraType = Enum.CameraType.Scriptable
	local look = workspace.CurrentCamera.CFrame.Position
	camera.a, camera.h, camera.rad = map:angle(look), look.Y, math.max(map:flat(look).Magnitude, R + 6)
	GuiService.TouchControlsEnabled = false
end

local function giveBack()
	humanoid.PlatformStand = false
	humanoid.WalkSpeed = 16
	humanoid:ChangeState(Enum.HumanoidStateType.GettingUp)
	setGroup("Players")
	workspace.CurrentCamera.CameraType = Enum.CameraType.Custom
	GuiService.TouchControlsEnabled = true
	pose.reach, pose.deck, pose.letGo, pose.dangle = nil, nil, nil, nil
	showPose("none")
	me.mode, me.at, me.target, me.move, me.aim = "foot", nil, nil, nil, nil
	me.holdLeft = 1
	me.duel = nil
	if map then
		local deck = plan:deckBelow(feetHeight() + 1.5, map:angle(root.Position))
		me.rest = if deck.ground then nil else { a = map:angle(root.Position), h = deck.h }
	end
end

-- ---------- Choosing a hold ----------

local DIRECTIONS = {
	[Enum.KeyCode.W] = Vector2.new(0, 1), [Enum.KeyCode.Up] = Vector2.new(0, 1),
	[Enum.KeyCode.S] = Vector2.new(0, -1), [Enum.KeyCode.Down] = Vector2.new(0, -1),
	[Enum.KeyCode.A] = Vector2.new(-1, 0), [Enum.KeyCode.Left] = Vector2.new(-1, 0),
	[Enum.KeyCode.D] = Vector2.new(1, 0), [Enum.KeyCode.Right] = Vector2.new(1, 0),
}

local lastDirection = Vector2.zero
-- Picks a hold in the direction of the held keys. Pressing the same direction again goes to the next one that way
local function pickTarget(pressed: boolean)
	local wanted = Vector2.zero
	for key in held do wanted += DIRECTIONS[key] end
	if wanted.Magnitude < 0.5 then return end
	wanted = wanted.Unit
	local found = {}
	for _, p in me.options do
		local way = Vector2.new(turn(me.at.a, p.a) * R, p.h - me.at.h)
		local off = math.acos(math.clamp(way.Unit:Dot(wanted), -1, 1))
		if off < 1.05 then
			local hard = if plan:isDyno(me.at, p) and (p.kind == "small" or p.kind == "vine") then 1.5 else 1
			table.insert(found, { p = p, cost = way.Magnitude * (1 + off * 1.3) * hard })
		end
	end
	if #found == 0 then return end
	table.sort(found, function(x, y) return x.cost < y.cost end)
	local now = 0
	for i, f in found do
		if f.p == me.target then now = i end
	end
	local again = pressed and now > 0 and wanted == lastDirection
	me.target = found[if again then now % #found + 1 else 1].p
	lastDirection = wanted
end

local function suggestTarget()
	me.options = plan:reachable(me.at, level("Strength") * Settings.dynoPerTier)
	if Tutorial.step and not me.at.floor then
		local easy = {}
		for _, p in me.options do
			local dyno = plan:isDyno(me.at, p)
			if Tutorial.allows(dyno) and (not dyno or p.kind ~= "hatch" and p.h > me.at.h + 1 and plan:distance(me.at, p) < 5) then table.insert(easy, p) end
		end
		if #easy > 0 then me.options = easy end
	end
	me.target = plan:suggest(me.at, me.options)
	if me.mode == "hold" then pickTarget(false) end
end

-- The platform close below, if you can step down onto it from this hold
local function floorBelow()
	if me.mode ~= "hold" then return nil end
	local deck = plan:deckBelow(me.at.h, me.at.a)
	return if me.at.h - deck.h < 8 then deck else nil
end

local function stepDown(): boolean
	local deck = floorBelow()
	if not deck or me.duel or Tutorial.step then return false end
	me.aim = nil
	local a = plan:footing(deck, me.at.a)
	me.move = { kind = "down", t = 0, seconds = 0.55, start = body.p, finish = standFrame(a, deck.h).Position }
	me.mode = "move"
	pose.reach, pose.dangle = nil, true
	return true
end

-- ---------- Aiming ----------

local function startAim()
	if me.aim or me.duel or not me.target or not (me.mode == "hold" or me.mode == "foot") then return end
	local distance = plan:distance(me.at, me.target)
	local dyno = plan:isDyno(me.at, me.target)
	-- Hands take turns. But for a hold to the side it is the hand on that side, or the arms would cross
	local across = turn(me.at.a, me.target.a) * R
	local right = if across > 0 then 1 else -1
	local hand = if me.mode == "foot" then right else -me.hand
	if not dyno and math.abs(across) > 0.6 then hand = right end
	me.aim = { t = 0, turn = math.pi / 2, flip = if math.random() < 0.5 then -1 else 1, distance = distance, dyno = dyno, hand = hand, on = false, lastOn = -1, x = 0, h = 0, out = 0 }
	if me.mode == "foot" then humanoid.WalkSpeed = 0 end
end

local function aimPlace(): Vector3
	return place(me.at.a + me.aim.x / R, me.at.h + me.aim.h, R + me.aim.out)
end

-- The end of the line goes through the middle of the target in a figure of eight
local function updateAim(dt: number)
	local aim = me.aim
	local before = aim.t
	aim.t += dt
	local way = Vector2.new(turn(me.at.a, me.target.a) * R, me.target.h - me.at.h)
	local u = if way.Magnitude > 0.01 then way.Unit else Vector2.new(0, 1)
	local swing = Settings.aimSwing + aim.distance * Settings.aimSwingPerStud
	local speed = Settings.aimSpeed + aim.distance * Settings.aimSpeedPerStud
	if map.pitches then speed *= Settings.capLine + (Settings.capLineHard - Settings.capLine) * me.target.section.hard end
	local EXTEND = Settings.aimExtendSeconds
	if Tutorial.step then speed *= Tutorial.speed(aim.on) end
	aim.turn += (math.max(aim.t, EXTEND) - math.max(before, EXTEND)) * speed
	local side, along = math.sin(aim.turn) * swing * aim.flip, math.sin(aim.turn * 2) * swing * 0.45
	local grow = smooth(aim.t / EXTEND)
	aim.x = (way.X + u.X * along - u.Y * side) * grow
	aim.h = (way.Y + u.Y * along + u.X * side) * grow
	local startOut = if me.at.floor then 1 else TreePlan.outOf(me.at)
	aim.out = startOut + (TreePlan.outOf(me.target) - startOut) * grow
	aim.on = aim.t >= EXTEND and (Vector2.new(aim.x, aim.h) - way).Magnitude <= me.target.r
	if aim.on then aim.lastOn = aim.t end
end

local function letGo()
	local aim = me.aim
	if not aim then return end
	if me.mode == "foot" then humanoid.WalkSpeed = 16 end
	if aim.t < Settings.aimExtendSeconds then -- too early: the line was not there yet
		me.aim = nil
		if Tutorial.step then Tutorial.missed("quick") end
		return
	end
	local caught = aim.on or (aim.lastOn > 0 and aim.t - aim.lastOn <= (if Tutorial.step then 0.15 else Settings.aimForgive))
	if Tutorial.step and not caught then -- just another try
		me.aim = nil
		Tutorial.missed(if aim.lastOn > 0 then "late" else "early")
		return
	end
	me.strength = math.max(0, me.strength - (if aim.dyno then Settings.dynoCost else Settings.reachCost) * plan:moveCost(me.at) * (1 - Settings.chalkPerStep * level("Chalk")))
	me.moves += 1
	local to, spot = me.target, aimPlace()
	me.aim = nil
	if me.mode == "foot" then
		takeOver()
		-- Both hands start on the bark
		for _, hand in { -1, 1 } do me.hands[hand] = place(me.at.a + hand * 0.8 / R, me.at.h, R + 0.35) end
	end
	me.swing = 0
	pose.reach, pose.dangle = nil, nil
	if caught then spot = handPlace(to) end
	me.move = {
		kind = if aim.dyno then "dyno" else "reach", to = to, caught = caught, hand = aim.hand, t = 0,
		seconds = if aim.dyno then 0.44 + aim.distance * 0.036 else 0.15, spot = spot, start = body.p, distance = aim.distance,
	}
	if aim.dyno then
		me.move.finish = if caught then hangPlace(to, aim.hand, 0.5) else map:onWall(spot - Vector3.new(0, pose.arm + pose.shoulder.Y, 0), 1.9)
	end
	me.mode = "move"
	me.target = nil
	me.options = {}
	me.hands[aim.hand] = spot
	showPose(if aim.dyno then "fly" else "hang", aim.hand)
end

-- ---------- Falling ----------

local freshTree, updateLobby -- see below

local function fall(reason: string)
	if Tutorial.step then return end -- not while you learn
	if me.mode == "foot" then takeOver() end
	me.mode, me.move, me.aim, me.target, me.options = "fall", nil, nil, nil, {}
	me.fallTime, me.landed, me.duel = 0, nil, nil
	pose.reach = nil
	showPose("fall")
	local out = map:flat(root.Position).Unit
	-- On the Shark cliff you always end up in the sea
	local far = if map.id == "sea" then math.clamp((R + 24 - map:flat(root.Position).Magnitude) / math.sqrt(2 * (root.Position.Y + 6) / workspace.Gravity), 12, 60) else 20
	root.AssemblyLinearVelocity = out * far + Vector3.new(0, 8, 0)
	root.AssemblyAngularVelocity = out:Cross(Vector3.yAxis) * (if math.random() < 0.5 then -3 else 3)
	Hud.say(reason, 2)
end

-- The body does not fall any more: an animal has it
local function carry(at: CFrame, dt: number)
	root.CFrame = at
	root.AssemblyLinearVelocity, root.AssemblyAngularVelocity = Vector3.new(0, workspace.Gravity * dt / 2, 0), Vector3.zero
end

-- What happens after a fall, for each place. They get the seconds since then, and give true when it is over
local AFTER = {}
function AFTER.lie(t: number) return t > 1.5 end
function AFTER.shark(t: number, dt: number)
	local spot = me.spot
	if not me.animal then me.animal = Creatures.shark(workspace, CFrame.new(spot - Vector3.new(0, 40, 0))) end
	-- It comes straight up with an open mouth, closes it, and goes down again
	local up = if t < 1 then -34 + 31 * smooth((t - 0.35) / 0.65) else -3 - 40 * smooth((t - 1.05) / 1)
	local at = CFrame.new(spot.X, up, spot.Z) * CFrame.Angles(0, map:angle(spot), 0) * CFrame.Angles(math.pi / 2, 0, 0)
	me.animal:move(at, Creatures.bite(if t < 0.85 then 1 else 1 - smooth((t - 0.85) / 0.2)))
	local float = CFrame.new(spot.X, -2.4 + math.sin(t * 7) * 0.3, spot.Z) * root.CFrame.Rotation
	carry(if t < 0.9 then float else CFrame.new(spot.X, math.min(-2.4, up + 4), spot.Z) * root.CFrame.Rotation, dt)
	return t > 2.1
end
function AFTER.leopard(t: number, dt: number)
	local spot = Vector3.new(me.spot.X, 0, me.spot.Z)
	local right = rightOf(map:angle(spot))
	if not me.animal then me.animal = Creatures.leopard(workspace, CFrame.new(spot + right * 40)) end
	-- It runs to you, takes you in its mouth, and runs on
	local along = if t < 1 then 40 - 36 * t elseif t < 1.35 then 4 else 4 - 32 * (t - 1.35)
	local from = spot + right * along + Vector3.new(0, math.abs(math.sin(t * 16)) * (if t > 1 and t < 1.35 then 0 else 0.35), 0)
	me.animal:move(CFrame.lookAt(from, from - right), Creatures.run(if t > 1 and t < 1.35 then 0 else t))
	if t > 1.1 then carry(me.animal.at * CFrame.new(0, 1.5 + 0.9 * smooth((t - 1.1) / 0.25), -4) * CFrame.Angles(0, 0, math.pi / 2), dt) end
	return t > 2.9
end

local function clearFall()
	for _, name in { "animal", "ice" } do
		if me[name] then (if name == "ice" then me[name].Destroy else me[name].destroy)(me[name]) end
		me[name] = nil
	end
end

local function updateFall(dt: number)
	me.fallTime += dt
	if me.ice then me.ice.CFrame = root.CFrame end
	local y = root.Position.Y
	if map.backToLedge and me.rest and not me.landed then
		-- In the gym a fall is only a short one: back to the last platform
		Hud.dark = me.fallTime > 0.7
		if me.fallTime > 1 then
			root.CFrame = standFrame(me.rest.a, me.rest.h)
			root.AssemblyLinearVelocity, root.AssemblyAngularVelocity = Vector3.zero, Vector3.zero
			Hud.dark = false
			me.strength = math.max(me.strength, maxStrength() * 0.5)
			giveBack()
		end
	elseif not me.landed then
		local wet = map.id == "sea" and y < -1
		if wet or (y < 4 and math.abs(root.AssemblyLinearVelocity.Y) < 15) or me.fallTime > 14 then
			me.landed, me.spot = me.fallTime, root.Position
			me.after = if wet then "shark" elseif map.cold then "leopard" else "lie"
			if me.after == "lie" then pose:set("none") end
			Hud.say("You climbed " .. math.floor(me.high / METRE) .. " m. Try again!", 3.5)
		end
	else
		local t = me.fallTime - me.landed
		local done = AFTER[me.after](t, dt)
		if me.after ~= "lie" then Hud.dark = t > (if me.after == "shark" then 1.8 else 2.6) end
		if done then
			-- Up again, beside the wall
			clearFall()
			Hud.dark = false
			local spot = place(map:angle(root.Position), standHeight() + 0.2, math.clamp(map:flat(root.Position).Magnitude, R + 7, if map.id == "sea" then R + 8 else R + 60))
			root.CFrame = CFrame.lookAt(spot, map:middle(spot.Y))
			root.AssemblyLinearVelocity, root.AssemblyAngularVelocity = Vector3.zero, Vector3.zero
			freshTree()
			giveBack()
		end
	end
end

-- ---------- Goats, seagulls and the cold ----------

local function startDuel(p)
	me.duel = { p = p, t = 0, red = 0.2 + math.random() * 0.6, goat = TreeModel.goats[p], start = TreeModel.goats[p] and TreeModel.goats[p].at }
end

local function stopArrow()
	local duel = me.duel
	if not duel or duel.over or duel.t < 0.25 then return end
	duel.over, duel.t = if math.abs(duel.x - duel.red) <= Settings.goatRed / 2 then "won" else "lost", 0
	if duel.over == "won" then
		duel.p.goat = nil
		Hud.say("You pushed the goat off! " .. Settings.goatCoins .. " coins", 2)
		Remotes.Bonus:FireServer("goat")
	end
end

local function updateDuel(dt: number)
	local duel = me.duel
	duel.t += dt
	if not duel.over then
		local pass = duel.t / Settings.goatSeconds
		duel.x = math.abs((pass + 1) % 2 - 1)
		if pass >= Settings.goatPasses then duel.over, duel.t = "lost", 0 end
		if duel.goat then duel.goat:move(duel.start * CFrame.Angles(0, 0, math.sin(duel.t * 6) * 0.05)) end
	elseif duel.over == "won" then
		-- The goat jumps off
		local t, at = duel.t, duel.start
		if duel.goat then duel.goat:move(at * CFrame.new(t * 7, 5 * t - 60 * t * t, -t * 2) * CFrame.Angles(t * 5, 0, 0)) end
		if t > 0.5 then
			if duel.goat then duel.goat:destroy() end
			TreeModel.goats[duel.p], me.duel = nil, nil
			suggestTarget()
		end
	else
		-- It turns around and kicks with its back legs
		local t = duel.t
		local kick = math.sin(math.clamp((t - 0.25) / 0.25, 0, 1) * math.pi)
		if duel.goat then
			duel.goat:move(duel.start * CFrame.Angles(0, math.pi * smooth(t / 0.25), 0) * CFrame.Angles(-kick * 0.45, 0, 0), {
				back = function(offset) return CFrame.new(0, 1, 0.6) * CFrame.Angles(-kick * 1.5, 0, 0) * CFrame.new(0, -1, -0.6) * offset end,
			})
		end
		if t > 0.38 then
			if duel.goat then duel.goat:move(duel.start) end
			fall("The goat kicked you off!")
		end
	end
end

local function updateGull(dt: number)
	local gull = me.gull
	if not gull then
		if me.mode ~= "hold" or me.at.h < Settings.gullsFromMetres * METRE then return end
		me.gullIn -= dt
		if me.gullIn > 0 or me.aim then return end
		me.gullIn = Settings.gullEvery * (0.8 + math.random() * 0.4)
		local s = if math.random() < 0.5 then -1 else 1
		local high = math.clamp(me.at.h / METRE / 200, 0, 1)
		me.gull = { t = 0, seconds = Settings.gullSeconds + (Settings.gullSecondsLeast - Settings.gullSeconds) * high,
			start = root.Position + rightOf(me.at.a) * s * 26 + awayFrom(me.at.a) * 4 + Vector3.new(0, 9, 0), creature = Creatures.gull(workspace, root.CFrame) }
		gull = me.gull
	end
	gull.t += dt
	local wings = Creatures.beat(os.clock())
	if gull.away then
		-- It flies off again
		gull.at += (gull.away + Vector3.new(0, 14, 0)) * dt
		gull.creature:move(CFrame.lookAt(gull.at, gull.at + gull.away + Vector3.new(0, 5, 0)), wings)
		if gull.t > 2 then
			gull.creature:destroy()
			me.gull = nil
		end
		return
	end
	local goal = root.Position + Vector3.new(0, 1, 0) + awayFrom(map:angle(root.Position)) * 1.5
	local left = 1 - gull.t / gull.seconds
	gull.left = math.max(left, 0)
	gull.at = gull.start:Lerp(goal, math.min(gull.t / gull.seconds, 1)) + Vector3.new(0, math.sin(gull.t * 5) * 0.8 * gull.left, 0)
	gull.creature:move(CFrame.lookAt(gull.at, if left > 0.05 then goal else goal - awayFrom(map:angle(goal)) * 3), wings)
	if me.mode == "foot" or (me.move and me.move.kind ~= "reach" and me.move.kind ~= "dyno") then
		gull.away, gull.t = (gull.start - goal).Unit * 24, 0 -- you are safe on a ledge
	elseif left <= 0 and me.mode == "hold" then
		gull.away, gull.t = (goal - gull.start).Unit * 24, 0
		fall("A seagull knocked you off!")
	end
end

Hud.gull.Activated:Connect(function()
	local gull = me.gull
	if not gull or gull.away or me.mode == "fall" then return end
	gull.away, gull.t = (gull.start - gull.at).Unit * 24, 0
	Hud.say("You scared the seagull! " .. Settings.gullCoins .. " coins", 1.6)
	Remotes.Bonus:FireServer("gull")
end)

local function updateWarmth(dt: number)
	if feetHeight() < 3 then return end
	local deck = if me.mode == "foot" then plan:deckBelow(feetHeight() + 1.5, map:angle(root.Position)) else nil
	if deck and deck.igloo and (place(deck.a, deck.h + 2, R + 2.3) - root.Position).Magnitude < 7 then
		me.warm = math.min(1, me.warm + dt / Settings.warmAgainSeconds)
		return
	end
	me.warm -= dt / Settings.warmSeconds
	if me.warm <= 0 then
		me.warm = 0
		fall("You froze!")
		local ice = Instance.new("Part")
		ice.Size, ice.Color, ice.Material, ice.Transparency = Vector3.new(4.4, 6, 2.6), Color3.fromRGB(170, 224, 250), Enum.Material.Ice, 0.35
		ice.Anchored, ice.CanCollide, ice.CanQuery, ice.CanTouch, ice.CFrame = true, false, false, false, root.CFrame
		ice.Parent = workspace
		me.ice = ice
	end
end

-- ---------- Every frame ----------

local function secondsToHold(): number
	local fresh = Settings.holdSecondsWeak + (Settings.holdSecondsStrong - Settings.holdSecondsWeak) * me.strength / 100
	return math.max(Settings.holdSecondsLeast, fresh * plan:holdTime(me.at) * (1 + Settings.shoesPerStep * level("Shoes")))
end

local function land()
	local move = me.move
	if move.kind == "stand" or move.kind == "down" then
		giveBack()
		Tutorial.go("rest")
		if move.top then
			Hud.say("You reached the top! " .. map.topCoins .. " coins", 6)
			Remotes.Bonus:FireServer("summit")
		end
		return
	end
	if not move.caught then
		fall(if move.kind == "dyno" then "You missed the dyno!" else "You missed the hold!")
		return
	end
	local p = move.to
	if p.kind == "hatch" then -- a hand is on the edge: climb up through the leaves
		-- On a ledge both hands are on its end, and the body comes up beside it
		local right = rightOf(p.a)
		local middle = if p.come then p.a + turn(p.come, p.stand) * (if p.deck.half then 0.3 else 0.15) else p.a
		for _, hand in { -1, 1 } do me.hands[hand] = place(middle, p.h + 0.15, R + 1.5) + right * hand * (if p.come then 0.6 else 0.95) end
		local finish = standFrame(p.stand, p.h).Position
		me.move = { kind = "stand", t = 0, seconds = if p.come then 1.3 else 1.15, start = body.p, finish = finish, deckH = p.h, a = p.come or p.a, top = p.deck.top }
		pose.deck = { t = 0, feet = {} }
		for _, hand in { -1, 1 } do pose.deck.feet[hand] = finish + right * hand * pose.hip.X - Vector3.new(0, standHeight() - 0.2, 0) end
		showPose("stand")
		return
	end
	me.prev = if me.at and not me.at.floor and move.kind == "reach" then me.at else nil
	me.mode, me.at, me.move, me.hand, me.holdLeft = "hold", p, nil, move.hand, 1
	me.hands[move.hand] = handPlace(p)
	if not me.prev then
		-- Both hands on one hold, or beside it on the bark
		me.hands[-move.hand] = handPlace(p) - rightOf(p.a) * move.hand * (if p.kind == "small" or p.kind == "vine" then 0.3 else 0.45) - Vector3.new(0, 0.1, 0)
	end
	if move.kind == "dyno" then
		me.swing, me.swingTime = math.min(0.25 + move.distance * 0.05, 0.6), 0
		me.swingSide = if body.v:Dot(rightOf(p.a)) >= 0 then 1 else -1
		body.v += Vector3.new(0, -6, 0) -- her weight drops into the arm
	end
	showPose("hang", move.hand)
	if p.snack and TreeModel.eatSnack(p) then
		me.strength = math.min(maxStrength(), me.strength + Settings.snackEnergy)
		Hud.say("Energy bar!", 1)
	end
	if p.goat then
		startDuel(p)
		return
	end
	if p.section ~= me.section and p.section.first then Hud.say(p.section.name, 2.5) end
	me.section = p.section
	if Tutorial.step then Tutorial.grabbed(move.kind == "dyno") end
	suggestTarget()
end

local function updateMove(dt: number)
	local move = me.move
	move.t = math.min(1, move.t + dt / move.seconds)
	local t = move.t
	if move.kind == "reach" then
		-- The hand is already close, so this is quick. The body follows after
		spring(reachPlace(move.spot, move.hand, body.p), 95, 15, dt)
		leanBody(0, dt)
	elseif move.kind == "dyno" then
		-- A real jump. The legs push first, so it does not start at full speed
		local push = 0.3
		local go = (if t < push then t * t / (2 * push) else t - push / 2) / (1 - push / 2)
		local before = body.p
		local spot = move.start:Lerp(move.finish, go)
		-- Around the wall and not through it
		local out = map:flat(move.start).Magnitude + (map:flat(move.finish).Magnitude - map:flat(move.start).Magnitude) * go
		body.p = map:onWall(spot, out - R + math.sin(go * math.pi) * 0.9) + Vector3.new(0, 4 * go * (1 - go) * (0.9 + move.distance * 0.12), 0)
		local v = (body.p - before) / math.max(dt, 0.001)
		body.v = if v.Magnitude > 22 then v.Unit * 22 else v
		leanBody(0, dt)
	elseif move.kind == "stand" then
		-- Pull up, push down on the edge, get a foot up, and stand
		local edge = place(move.a, move.deckH - pose.shoulder.Y - 0.2, R + 1.6)
		local pressed = place(move.a, move.deckH + pose.arm * 0.82 - pose.shoulder.Y + 0.1, R + 1.9)
		local crouch = move.finish - Vector3.new(0, 0.9, 0)
		if t < 0.3 then body.p = move.start:Lerp(edge, smooth(t / 0.3))
		elseif t < 0.58 then body.p = edge:Lerp(pressed, smooth((t - 0.3) / 0.28))
		elseif t < 0.8 then body.p = pressed:Lerp(crouch, smooth((t - 0.58) / 0.22))
		else body.p = crouch:Lerp(move.finish, smooth((t - 0.8) / 0.2)) end
		body.v = Vector3.zero
		leanBody(math.sin(t * math.pi * 2) * 0.1, dt)
		pose.deck.t = t
		pose.letGo = t > 0.74
	else -- down onto a platform
		body.p = move.start:Lerp(move.finish, t * t)
		leanBody(0, dt)
	end
	moveRoot(dt)
	if t >= 1 then land() end
end

local function updateHold(dt: number)
	me.swingTime += dt
	local now = os.clock()
	local aim, hand = me.aim, me.hand
	local right = rightOf(me.at.a)
	local goal = hangPlace(me.at, hand, if keepsOld() then pose.shoulder.X * 0.95 else pose.shoulder.X * 0.55)
	local stiff, damp, lean = 70, 13, 0
	-- Breathing, and shaking when the time is almost up
	goal += Vector3.new(0, math.sin(now * 2.1) * 0.035, 0) + right * math.sin(now * 1.1) * 0.05
	if me.holdLeft < 0.3 then goal += right * math.sin(now * 50) * 0.06 * (1 - me.holdLeft / 0.3) end
	pose.dangle = false
	local swing = me.swing * math.exp(-1.5 * me.swingTime)
	if aim then
		swing *= math.exp(-4 * aim.t)
		local load = smooth(aim.t / 0.3)
		if aim.dyno then
			-- Sinks away from the target and bounces, ready to jump
			local way = (handPlace(me.target) - handPlace(me.at)).Unit
			goal += -way * load * (0.55 + math.sin(aim.t * 7) * 0.15) + awayFrom(me.at.a) * 0.3 * load
			stiff = 95
		else
			-- Pulls up until the free hand can touch the target. The hand goes along with the line
			goal = goal:Lerp(reachPlace(handPlace(me.target), aim.hand, goal), load)
			stiff, damp = 80, 15
			if aim.hand == hand then me.hands[-hand] = handPlace(me.at) end -- the other hand takes over this hold
		end
	end
	if swing > 0.04 then
		-- Swings from the hand like a pendulum, a little less each time
		local angle = swing * me.swingSide * math.sin(me.swingTime * 5.2)
		local drop = pose.shoulder.Y + pose.arm * 0.9
		goal += right * math.sin(angle) * drop + Vector3.new(0, (1 - math.cos(angle)) * drop, 0) + awayFrom(me.at.a) * math.abs(math.sin(angle)) * 0.4
		lean = -angle -- feet out to the side that the body swings to
		stiff, damp = 140, 13
		pose.dangle = swing > 0.16
	end
	if me.at.kind == "branch" and not aim then pose.dangle = true end
	spring(goal, stiff, damp, dt)
	leanBody(lean, dt)
	moveRoot(dt)
	pose:set("hang", me.hands[-1], me.hands[1])
	pose.reach = if aim and not aim.dyno then { side = aim.hand, place = aimPlace() } else nil

	if me.duel then
		updateDuel(dt)
		return
	end
	if not me.gull then me.holdLeft -= dt / secondsToHold() end -- one thing at a time
	if me.strength < Settings.maxStrength * Settings.emptyBar then
		if not stepDown() then fall("You ran out of strength!") end
	elseif me.holdLeft <= 0 then
		if not stepDown() then fall("You ran out of time!") end
	end
end

local lookAgain = 0
local function updateFoot(dt: number)
	local standing = humanoid.FloorMaterial ~= Enum.Material.Air
	if standing then me.strength = math.min(maxStrength(), me.strength + (Settings.restPerSecond + Settings.restPerTier * level("Strength")) * dt) end
	pose.reach = if me.aim then { side = me.aim.hand, place = aimPlace() } else nil
	if me.aim then return end
	lookAgain -= dt
	if lookAgain > 0 then return end
	lookAgain = 0.1
	me.target, me.options, me.at = nil, {}, nil
	local spot = root.Position
	local a = map:angle(spot)
	local deck = plan:deckBelow(feetHeight() + 1.5, a)
	if feetHeight() < 3 and me.high > 4 and standing then freshTree() end
	if not standing or map:flat(spot).Magnitude > R + Settings.nearTrunk + 1.5 then return end
	if deck.igloo and math.abs(turn(deck.a, a)) * R < 2.8 then return end -- not through the igloo
	me.at = { a = a, h = deck.h + Settings.handsAboveFloor, floor = true }
	suggestTarget()
end

local function takeCoins()
	local hand = me.hands[me.hand]
	for id, c in TreeModel.coins do
		if not c.taken and ((c.place - root.Position).Magnitude < 2.8 or (me.mode ~= "foot" and (c.place - hand).Magnitude < 1.8)) then
			TreeModel.takeCoin(c)
			Remotes.TakeCoin:FireServer(id)
		end
	end
end

-- Adds tree above and takes away what is far below. It works for a few milliseconds in each frame, so that the game
-- never stops for it
local WORK_SECONDS = 0.003
local builder: thread? = nil
local function growTree(h: number)
	if builder then
		local stop = os.clock() + WORK_SECONDS
		while builder and os.clock() < stop do
			local fine, problem = coroutine.resume(builder, stop)
			if not fine then warn("The tree could not grow:", problem) end
			if coroutine.status(builder) == "dead" then builder = nil end
		end
	elseif plan.top < h + 75 then
		local mine = plan
		builder = coroutine.create(function(stop)
			local function pause()
				if os.clock() > stop then stop = coroutine.yield() end
			end
			TreeModel.addSection(mine:addSection(pause), pause)
		end)
	else
		for _, section in plan:forgetBelow(h - 70) do TreeModel.thinSection(section) end
	end
end

-- A new climb: every coin, energy bar and hold is back
function freshTree()
	me.strength, me.high, me.warm, me.section, me.rest = maxStrength(), 0, 1, nil, nil
	if not map then return end
	if plan and plan.sections[1].from == 0 then
		TreeModel.fillUp()
		return
	end
	TreeModel.clear()
	plan = TreePlan.new(if map.pitches then 1 else workspace:GetAttribute("TreeSeed") + map.x, map)
	builder = nil
	TreeModel.addSection(plan:addSection())
end

-- ---------- The lobby ----------

-- You hang from the first hold already, just above the ground
local function startTutorial()
	local at = { a = 0, h = Settings.handsAboveFloor, floor = true }
	local p = plan:suggest(at, plan:reachable(at))
	root.CFrame = CFrame.lookAt(place(p.a, standHeight() + 0.3, R + 2), map:middle(standHeight() + 0.3))
	takeOver()
	body.p = hangPlace(p, 1, pose.shoulder.X * 0.55)
	me.mode, me.at, me.hand, me.holdLeft, me.swing, me.section = "hold", p, 1, 1, 0, p.section
	me.hands[1], me.hands[-1] = handPlace(p), handPlace(p) - rightOf(p.a) * 0.45 - Vector3.new(0, 0.1, 0)
	showPose("hang", 1)
	Tutorial.start()
	suggestTarget()
end

-- The holds on the tower that are only to look at make room for the real ones
local tower: any, towerHome: any = nil, nil
local function showTower(on: boolean)
	if not tower then
		for _, item in workspace:WaitForChild("Lobby"):GetDescendants() do
			if item.Name == "TowerHolds" then tower, towerHome = item, item.Parent end
		end
	end
	if tower then tower.Parent = if on then towerHome else nil end
end

local goTo
-- Time and strength never run out here, and nobody gets lost
local function updateTutorial(dt: number)
	Tutorial.since += dt
	local step = Tutorial.step
	me.strength = math.max(me.strength, maxStrength() * 0.3)
	me.holdLeft = math.max(me.holdLeft, if step == "time" then 0.12 else 0.34)
	if step == "rest" and Tutorial.since > 6 and me.strength >= maxStrength() then
		Tutorial.go("dyno")
	elseif step == "dyno" and me.mode == "foot" and me.rest and me.rest.h > 24 then
		Tutorial.go("end") -- up to the second platform without one
	elseif step == "end" and Tutorial.since > 10 and me.mode ~= "move" then
		task.spawn(goTo, nil)
	elseif me.mode == "foot" and me.rest and (feetHeight() < me.rest.h - 3 or map:flat(root.Position).Magnitude > R + 12) then
		-- Off the edge of the platform: back onto it
		root.CFrame = standFrame(me.rest.a, me.rest.h)
		root.AssemblyLinearVelocity = Vector3.zero
	end
end

-- To another map, or with nil back to the lobby
function goTo(id: string?)
	if me.mode == "gone" then return end
	Shop.close()
	Tutorial.stop()
	local mine = character
	if me.mode ~= "foot" then giveBack() end
	me.mode, me.at, me.target, me.aim = "gone", nil, nil, nil
	humanoid.WalkSpeed = 0
	Hud.dark = true
	task.wait(0.3)
	if character == mine and root.Parent then
		clearFall()
		if me.gull then me.gull.creature:destroy() end
		me.gull, me.gullIn = nil, Settings.gullEvery * 0.6
		map, plan, builder = Maps.byId[id or ""], nil, nil
		R = if map then map.radius else 10
		pose.map = map or pose.map
		TreeModel.use(map)
		showTower(not (map and map.practice))
		Sky.use(map)
		freshTree()
		Remotes.Go:FireServer(id or "lobby")
		root.AssemblyLinearVelocity = Vector3.zero
		if map then
			local spot = place(0, standHeight() + 0.3, R + 11)
			root.CFrame = CFrame.lookAt(spot, map:middle(spot.Y))
			workspace.CurrentCamera.CFrame = CFrame.lookAt(place(0, 7, R + 25), map:middle(10))
			me.introUntil = os.clock() + (if map.practice then 0 else 9)
			Hud.say(map.name, 3)
		else
			root.CFrame = CFrame.new(0, standHeight() + 0.5, 30)
			workspace.CurrentCamera.CFrame = CFrame.lookAt(Vector3.new(0, 10, 46), Vector3.new(0, 5, 0))
		end
		giveBack()
		if map and map.practice then startTutorial() end
	end
	Hud.dark = false
end

local function findDoors()
	local doors, pad = {}, nil
	for _, item in workspace:WaitForChild("Lobby"):GetDescendants() do
		if item.Name == "Door" then table.insert(doors, item) elseif item.Name == "ShopPad" then pad = item end
	end
	return doors, pad
end
local doors, shopPad = findDoors()

function updateLobby(_dt: number)
	if Shop.isOpen then return end
	local inside = nil
	for _, door in doors do
		local spot = door.CFrame:PointToObjectSpace(root.Position)
		if math.abs(spot.X) < 3.7 and math.abs(spot.Z) < 1.5 and math.abs(spot.Y) < 8 then inside = door end
	end
	if shopPad and ((shopPad.Position - root.Position) * Vector3.new(1, 0, 1)).Magnitude < 3.2 then inside = shopPad end
	if inside == me.inside then return end -- only once each time you walk in
	me.inside = inside
	if not inside then return end
	if inside == shopPad then
		Shop.open(character)
		return
	end
	local id = inside:GetAttribute("Map")
	local missing = if id == "snow" then Catalog.missingForSnow(function(slot) return player:GetAttribute("Wear_" .. slot) end) else nil
	if missing then
		Hud.say("It is too cold there!", 4)
		me.tell, me.tellUntil = "You still need " .. missing .. ". Buy them in the shop and put them on", os.clock() + 8
		return
	end
	task.spawn(goTo, id)
end

Hud.lobby.Activated:Connect(function() if map then goTo(nil) end end)
Tutorial.skip.Activated:Connect(function() if map then goTo(nil) end end)
Hud.tutorial.Activated:Connect(function() if not map and me.mode == "foot" then goTo("tutorial") end end)
Hud.shop.Activated:Connect(function() if not map and me.mode == "foot" then Shop.open(character) end end)

-- ---------- Each frame ----------

-- Before the physics, so that the arms and legs fit to where the body is in this frame
RunService.PreSimulation:Connect(function(dt)
	if me.mode == "gone" or not root.Parent then return end
	dt = math.min(dt, 0.1)
	if not map then
		updateLobby(dt)
		if me.mode ~= "gone" then pose:update(dt, root.CFrame) end
		return
	end
	if me.mode ~= "fall" then growTree(root.Position.Y) end
	if Tutorial.step then updateTutorial(dt) end
	if me.aim then updateAim(dt) end
	if me.mode == "foot" then updateFoot(dt)
	elseif me.mode == "hold" then updateHold(dt)
	elseif me.mode == "move" then updateMove(dt)
	elseif me.mode == "fall" then updateFall(dt) end
	if me.mode == "gone" then return end
	if me.mode ~= "fall" then
		me.high = math.max(me.high, feetHeight())
		if map.cold then updateWarmth(dt) end
		if map.gulls or me.gull then updateGull(dt) end
		takeCoins()
	end
	pose:update(dt, root.CFrame)
end)

-- ---------- The camera and the screen ----------

local function updateCamera(dt: number)
	local spot = root.Position
	local view = workspace.CurrentCamera
	TreeModel.clearView(view.CFrame.Position, spot)
	if me.mode == "foot" then return end
	local narrow = math.clamp(1.1 / (view.ViewportSize.X / view.ViewportSize.Y), 1, 1.7) -- further away on a phone held upright
	local goalRad = map:flat(spot).Magnitude + 13.5 * narrow
	local falling = me.mode == "fall"
	local quick = 1 - math.exp(-(if falling then 14 else 5) * dt)
	camera.a += turn(camera.a, map:angle(spot)) * quick
	camera.h += (spot.Y + 2 - camera.h) * quick
	camera.rad += (goalRad - camera.rad) * quick
	local from = place(camera.a, math.max(camera.h + 1.5, 2), camera.rad)
	view.CFrame = CFrame.lookAt(from, place(camera.a, math.max(camera.h, 1), R))
end

local touch = UserInputService.TouchEnabled
local function helpWords(): string
	if not map then
		if os.clock() < (me.tellUntil or 0) then return me.tell end
		return if Shop.isOpen then "" else "Walk through a doorway to go to a map. The climbing shop is on the left"
	end
	if Tutorial.step then
		return if me.mode == "foot" and Tutorial.step == "dyno" then (if me.target then (if touch then "Press the round button" else "Hold SPACE") .. " to get back on the wall" else "Walk to the wall to climb on") else ""
	end
	if me.duel then return if touch then "Tap STOP when the arrow is on the red" else "Press SPACE when the arrow is on the red" end
	if me.gull then return "Click the seagull!" end
	if os.clock() < me.introUntil then return map.words end
	if map.cold and me.warm < 0.35 then return "You are freezing! Go to an igloo" end
	if me.mode == "foot" then
		if me.high > 1 and me.strength < maxStrength() then return "Rest here to get your strength back" end
		if not me.target then return "Walk up to the " .. (if map.id == "tree" then "giant tree" else "wall") end
		return if touch then "Keep the button pressed, and let go when the ring is green" else "Hold SPACE to aim, and let go when the ring is green"
	end
	if me.moves < 5 and me.mode == "hold" then
		return if touch then "Tap a hold to choose it. Orange is a dyno: a big jump" else "W A S D chooses a hold. Orange is a dyno: a big jump"
	end
	return ""
end

RunService:BindToRenderStep("Climb", Enum.RenderPriority.Camera.Value + 1, function(dt)
	local there = me.mode ~= "gone" and root.Parent ~= nil
	if there then
		if map then updateCamera(math.min(dt, 0.1)) end
		Sky.update(math.max(0, workspace.CurrentCamera.CFrame.Position.Y / METRE))
		TreeModel.spinCoins(root.Position.Y, os.clock())
	end
	local list = {}
	if there and me.at and not me.aim and (me.mode == "hold" or me.mode == "foot") then
		for _, p in me.options do
			if p ~= me.target then table.insert(list, { place = handPlace(p), dyno = plan:isDyno(me.at, p) }) end
		end
	end
	Hud.step(dt)
	if Tutorial.step and there then
		local step, aim = Tutorial.step, me.aim
		Hud.arrow(if me.target and (step == "choose" or step == "aim" or step == "dyno") then handPlace(me.target) else nil, os.clock())
		Hud.order(if aim then aim.t > Settings.aimExtendSeconds and aim.on else nil)
	else
		Hud.arrow(nil)
		Hud.order(nil)
	end
	Hud.options(list)
	local target = there and me.at and me.target
	if target then Hud.target(handPlace(target), target.r, plan:isDyno(me.at, target), me.aim and me.aim.on) else Hud.target(nil) end
	if there and me.aim then
		Hud.line(if me.at.floor then place(me.at.a, me.at.h, R + 1) else handPlace(me.at), aimPlace(), me.aim.on)
	else
		Hud.line(nil, nil)
	end
	Hud.grip(if there and me.mode == "hold" then handPlace(me.at) else nil, math.clamp(me.holdLeft, 0, 1))
	local stats = player:FindFirstChild("leaderstats")
	local left = me.strength / maxStrength()
	local cold = map ~= nil and map.cold == true
	Hud.numbers(
		if not map then nil elseif there then math.max(0, math.floor(feetHeight() / METRE)) else 0,
		if map and not map.practice then player:GetAttribute("Best_" .. map.id) or 0 else nil, if stats then stats.Coins.Value else 0,
		if left < Settings.emptyBar then 0 else left
	)
	Hud.warmth(if cold then me.warm else nil)
	local pulse = math.sin(os.clock() * 5) > -0.3
	Hud.danger(there and (me.mode == "hold" or me.mode == "move") and not me.duel and (left < Hud.weak or (me.mode == "hold" and me.holdLeft < 0.3)), cold and me.warm < 0.35 and pulse)
	Hud.duel(if me.duel and not me.duel.over then me.duel.x else nil, me.duel and me.duel.red)
	Hud.gullAt(if me.gull and not me.gull.away then me.gull.at else nil, me.gull and me.gull.left)
	Hud.lobby.Visible = map ~= nil and there and not Tutorial.step
	Hud.tutorial.Visible = map == nil and there and not Shop.isOpen
	Hud.shop.Visible = map == nil and there and not Shop.isOpen
	Hud.help(if there then helpWords() else "")
	Hud.button.Visible = touch and there and (me.target ~= nil or me.aim ~= nil or me.duel ~= nil)
	Hud.button.Text = if me.duel then "STOP!" else "HOLD\nTO AIM"
end)

-- ---------- Keys and taps ----------

-- On foot these keys do what they always do in Roblox. Letting go of one is always passed on, or you would keep walking
ContextActionService:BindActionAtPriority("ClimbChoose", function(_, state, input)
	if state == Enum.UserInputState.Begin then
		held[input.KeyCode] = true
		if me.mode == "foot" or me.mode == "gone" then return Enum.ContextActionResult.Pass end
		if me.mode == "hold" and not me.aim then
			local down = DIRECTIONS[input.KeyCode].Y < 0
			if not (down and stepDown()) then pickTarget(true) end
			if Tutorial.step == "choose" then Tutorial.go("aim") end
		end
		return Enum.ContextActionResult.Sink
	end
	held[input.KeyCode] = nil
	return Enum.ContextActionResult.Pass
end, false, 3000, Enum.KeyCode.W, Enum.KeyCode.A, Enum.KeyCode.S, Enum.KeyCode.D, Enum.KeyCode.Up, Enum.KeyCode.Down, Enum.KeyCode.Left, Enum.KeyCode.Right)

ContextActionService:BindActionAtPriority("ClimbAim", function(_, state)
	if state == Enum.UserInputState.Begin then
		if me.duel then
			stopArrow()
			return Enum.ContextActionResult.Sink
		end
		if me.mode == "foot" and not me.target or me.mode == "gone" then return Enum.ContextActionResult.Pass end -- a normal jump
		startAim()
		return Enum.ContextActionResult.Sink
	end
	letGo()
	return Enum.ContextActionResult.Pass
end, false, 3000, Enum.KeyCode.Space)

Hud.button.InputBegan:Connect(function(input)
	if input.UserInputType ~= Enum.UserInputType.Touch and input.UserInputType ~= Enum.UserInputType.MouseButton1 then return end
	if me.duel then return stopArrow() end
	startAim()
	-- Also when the finger has moved off the button
	local done
	done = input.Changed:Connect(function()
		if input.UserInputState == Enum.UserInputState.End or input.UserInputState == Enum.UserInputState.Cancel then
			done:Disconnect()
			letGo()
		end
	end)
end)

-- Tap or click a hold to choose it
UserInputService.InputBegan:Connect(function(input, used)
	if used or me.aim or not me.at then return end
	if input.UserInputType ~= Enum.UserInputType.Touch and input.UserInputType ~= Enum.UserInputType.MouseButton1 then return end
	local inset = GuiService:GetGuiInset()
	local tap = Vector2.new(input.Position.X, input.Position.Y) + inset
	local best, bestD = nil, 55
	for _, p in me.options do
		local spot = Hud.onScreen(handPlace(p))
		if spot and (spot - tap).Magnitude < bestD then best, bestD = p, (spot - tap).Magnitude end
	end
	if best then
		me.target = best
		if Tutorial.step == "choose" then Tutorial.go("aim") end
		if me.mode == "foot" then lookAgain = 2 end -- keep it for a moment
	end
end)
UserInputService.WindowFocusReleased:Connect(function()
	table.clear(held)
	if me.aim and me.mode == "foot" then humanoid.WalkSpeed = 16 end
	me.aim = nil
end)

-- ---------- Starting ----------

local function onCharacter(new: Model)
	me.mode = "gone"
	if pose then pose:destroy() end
	local newPose = Pose.new(new)
	if not newPose or player.Character ~= new then return end
	character, pose, root, humanoid = new, newPose, newPose.root, newPose.humanoid
	-- A new character starts in the lobby
	clearFall()
	if me.gull then me.gull.creature:destroy() end
	me.gull = nil
	if map then Remotes.Go:FireServer("lobby") end
	Tutorial.stop()
	map, plan, builder = nil, nil, nil
	TreeModel.use(nil)
	showTower(true)
	Sky.use(nil)
	Shop.close()
	Hud.dark = false
	freshTree()
	giveBack()
	humanoid.Died:Connect(function()
		if character == new then
			me.mode, me.aim = "gone", nil
			GuiService.TouchControlsEnabled = true
		end
	end)
end

Pose.watchOthers()
player.CharacterAdded:Connect(onCharacter)
if player.Character then onCharacter(player.Character) end

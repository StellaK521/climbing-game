-- The climb: choosing a hold, aiming, moving, strength, falling and the camera. This runs on each player's own computer.
--
-- mode: "foot"   walking on the ground or on a platform, with the normal Roblox controls
--       "hold"   hanging from a hold
--       "move"   on the way to the next hold (a reach or a dyno), or onto a platform
--       "fall"   falling, and lying on the ground for a moment
--       "gone"   there is no character right now

local ContextActionService = game:GetService("ContextActionService")
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Settings = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Settings"))
local TreePlan = require(ReplicatedStorage.Shared:WaitForChild("TreePlan"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local Hud = require(script:WaitForChild("Hud"))
local Pose = require(script:WaitForChild("Pose"))
local Sky = require(script:WaitForChild("Sky"))
local TreeModel = require(script:WaitForChild("TreeModel"))

local player = Players.LocalPlayer
local R = Settings.trunkRadius
local METRE = Settings.studsPerMetre
local turn, place = TreePlan.turn, TreePlan.place

while not workspace:GetAttribute("TreeSeed") do workspace:GetAttributeChangedSignal("TreeSeed"):Wait() end
local plan = TreePlan.new(workspace:GetAttribute("TreeSeed"))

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
}
local pose: any, root: any, humanoid: any, character: any = nil, nil, nil, nil
local held = {} -- direction keys that are down
local camera = { a = 0, h = 0, rad = R }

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
	return place(p.a, p.h, R + TreePlan.OUT[p.kind])
end

-- ---------- How the body moves ----------
-- The body hangs on springs below the hand, so it swings, sinks and pulls up like something heavy.

local body = { p = Vector3.zero, v = Vector3.zero, roll = 0, rollV = 0, out = 0 }

local function bodyFrame(): CFrame
	return CFrame.lookAt(body.p, Vector3.new(0, body.p.Y, 0)) * CFrame.Angles(0, 0, body.roll)
end

-- Starts from where the character is now
local function startBody()
	body.p, body.v, body.roll, body.rollV = root.Position, Vector3.zero, 0, 0
end

-- To the right of somebody who looks at the trunk from this angle
local function rightOf(a: number): Vector3 return Vector3.new(math.cos(a), 0, -math.sin(a)) end

local function spring(goal: Vector3, stiff: number, damp: number, dt: number)
	-- In small steps, or a slow computer would make it jump
	local steps = math.ceil(dt / 0.01)
	for _ = 1, steps do
		body.v += ((goal - body.p) * stiff - body.v * damp) * (dt / steps)
		body.p += body.v * (dt / steps)
	end
	-- Never into the trunk
	local flat = Vector3.new(body.p.X, 0, body.p.Z)
	if flat.Magnitude < R + 1.05 then body.p = flat.Unit * (R + 1.05) + Vector3.new(0, body.p.Y, 0) end
end

-- The hips come after the shoulders, so the body leans when it moves to the side
local function leanBody(lean: number, dt: number)
	local want = math.clamp(lean - body.v:Dot(rightOf(math.atan2(body.p.X, body.p.Z))) * 0.045, -0.7, 0.7)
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
	local out = R + 1.45 + math.max(0, TreePlan.OUT[p.kind] - 0.75)
	return place(p.a - hand * aside / R, p.h - pose.shoulder.Y - pose.arm * 0.9, out)
end

-- The closest the body has to come, from "start", for this hand to get to a place
local function reachPlace(spot: Vector3, hand: number, start: Vector3): Vector3
	-- The shoulder comes below the hand, and the body goes up just as far as the arm needs
	local a = math.atan2(start.X, start.Z)
	local right = rightOf(a)
	local offset = right * hand * pose.shoulder.X + Vector3.new(0, pose.shoulder.Y, 0)
	local goal = start + right * (spot - start - offset):Dot(right) * 0.85
	local way = spot - (goal + offset)
	local long = pose.arm * 0.92
	local beside = Vector3.new(way.X, 0, way.Z).Magnitude
	local below = math.sqrt(math.max(0.04, long * long - math.min(beside, long * 0.95) ^ 2))
	if way.Y > below then goal += Vector3.new(0, way.Y - below, 0) end
	return Pose.onBark(goal, 1.4)
end

local function standFrame(a: number, deckH: number): CFrame
	local spot = place(a, deckH + standHeight() + 0.1, R + 3.4)
	return CFrame.lookAt(spot, Vector3.new(0, spot.Y, 0))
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
	camera.a, camera.h, camera.rad = math.atan2(look.X, look.Z), look.Y, math.max(Vector3.new(look.X, 0, look.Z).Magnitude, R + 6)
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
			local hard = if TreePlan.isDyno(me.at, p) and (p.kind == "small" or p.kind == "vine") then 1.5 else 1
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
	me.options = plan:reachable(me.at)
	me.target = plan:suggest(me.at, me.options)
	if me.mode == "hold" then pickTarget(false) end
end

-- The platform close below, if you can step down onto it from this hold
local function floorBelow()
	if me.mode ~= "hold" then return nil end
	local deck = plan:deckBelow(me.at.h)
	return if me.at.h - deck.h < 8 then deck else nil
end

local function stepDown(): boolean
	local deck = floorBelow()
	if not deck then return false end
	me.aim = nil
	me.move = { kind = "down", t = 0, seconds = 0.55, start = body.p, finish = standFrame(me.at.a, deck.h).Position }
	me.mode = "move"
	pose.reach, pose.dangle = nil, true
	return true
end

-- ---------- Aiming ----------

local function startAim()
	if me.aim or not me.target or not (me.mode == "hold" or me.mode == "foot") then return end
	local distance = TreePlan.distance(me.at, me.target)
	local dyno = TreePlan.isDyno(me.at, me.target)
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
	local EXTEND = Settings.aimExtendSeconds
	aim.turn += (math.max(aim.t, EXTEND) - math.max(before, EXTEND)) * speed
	local side, along = math.sin(aim.turn) * swing * aim.flip, math.sin(aim.turn * 2) * swing * 0.45
	local grow = smooth(aim.t / EXTEND)
	aim.x = (way.X + u.X * along - u.Y * side) * grow
	aim.h = (way.Y + u.Y * along + u.X * side) * grow
	local startOut = if me.at.floor then 1 else TreePlan.OUT[me.at.kind]
	aim.out = startOut + (TreePlan.OUT[me.target.kind] - startOut) * grow
	aim.on = aim.t >= EXTEND and (Vector2.new(aim.x, aim.h) - way).Magnitude <= me.target.r
	if aim.on then aim.lastOn = aim.t end
end

local function letGo()
	local aim = me.aim
	if not aim then return end
	if me.mode == "foot" then humanoid.WalkSpeed = 16 end
	if aim.t < Settings.aimExtendSeconds then -- too early: the line was not there yet
		me.aim = nil
		return
	end
	local caught = aim.on or (aim.lastOn > 0 and aim.t - aim.lastOn <= Settings.aimForgive)
	me.strength = math.max(0, me.strength - (if aim.dyno then Settings.dynoCost else Settings.reachCost) * TreePlan.moveCost(me.at.h))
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
		me.move.finish = if caught then hangPlace(to, aim.hand, 0.5) else Pose.onBark(spot - Vector3.new(0, pose.arm + pose.shoulder.Y, 0), 1.9)
	end
	me.mode = "move"
	me.target = nil
	me.options = {}
	me.hands[aim.hand] = spot
	showPose(if aim.dyno then "fly" else "hang", aim.hand)
end

-- ---------- Falling ----------

local freshTree -- see below

local function fall(reason: string)
	me.mode, me.move, me.aim, me.target, me.options = "fall", nil, nil, nil, {}
	me.fallTime, me.landed = 0, nil
	pose.reach = nil
	showPose("fall")
	local out = Vector3.new(root.Position.X, 0, root.Position.Z).Unit
	root.AssemblyLinearVelocity = out * 20 + Vector3.new(0, 8, 0)
	root.AssemblyAngularVelocity = out:Cross(Vector3.yAxis) * (if math.random() < 0.5 then -3 else 3)
	Hud.say(reason, 2)
end

local function updateFall(dt: number)
	me.fallTime += dt
	if not me.landed then
		if (root.Position.Y < 4 and math.abs(root.AssemblyLinearVelocity.Y) < 15) or me.fallTime > 14 then
			me.landed = me.fallTime
			pose:set("none")
			Hud.say("You climbed " .. math.floor(me.high / METRE) .. " m. Try again!", 3.5)
		end
	elseif me.fallTime - me.landed > 1.5 then
		-- Up again, beside the trunk
		local a = math.atan2(root.Position.X, root.Position.Z)
		local rad = math.clamp(Vector3.new(root.Position.X, 0, root.Position.Z).Magnitude, R + 7, 100)
		local spot = place(a, standHeight() + 0.2, rad)
		root.CFrame = CFrame.lookAt(spot, Vector3.new(0, spot.Y, 0))
		root.AssemblyLinearVelocity, root.AssemblyAngularVelocity = Vector3.zero, Vector3.zero
		freshTree()
		giveBack()
	end
end

-- ---------- Every frame ----------

local function secondsToHold(): number
	local fresh = Settings.holdSecondsWeak + (Settings.holdSecondsStrong - Settings.holdSecondsWeak) * me.strength / 100
	return math.max(Settings.holdSecondsLeast, fresh / (1 + me.at.h / METRE / Settings.timeShrinkMetres))
end

local function land()
	local move = me.move
	if move.kind == "stand" or move.kind == "down" then
		giveBack()
		return
	end
	if not move.caught then
		fall(if move.kind == "dyno" then "You missed the dyno!" else "You missed the hold!")
		return
	end
	local p = move.to
	if p.kind == "hatch" then -- a hand is on the edge: climb up through the leaves
		local right = rightOf(p.a)
		for _, hand in { -1, 1 } do me.hands[hand] = place(p.a, p.h + 0.15, R + 1.5) + right * hand * 0.95 end
		local finish = standFrame(p.a, p.h).Position
		me.move = { kind = "stand", t = 0, seconds = 1.15, start = body.p, finish = finish, deckH = p.h, a = p.a }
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
		me.strength = math.min(Settings.maxStrength, me.strength + Settings.snackEnergy)
		Hud.say("Energy bar!", 1)
	end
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
		local flat = Vector3.new(spot.X, 0, spot.Z)
		body.p = flat.Unit * (move.start:Lerp(move.finish, go) * Vector3.new(1, 0, 1)).Magnitude + Vector3.new(0, spot.Y, 0)
			+ flat.Unit * math.sin(go * math.pi) * 0.9 + Vector3.new(0, 4 * go * (1 - go) * (0.9 + move.distance * 0.12), 0)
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
			goal += -way * load * (0.55 + math.sin(aim.t * 7) * 0.15) + place(me.at.a, 0, 0.3 * load)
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
		goal += right * math.sin(angle) * drop + Vector3.new(0, (1 - math.cos(angle)) * drop, 0) + place(me.at.a, 0, math.abs(math.sin(angle)) * 0.4)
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

	me.holdLeft -= dt / secondsToHold()
	if me.strength < Settings.maxStrength * Settings.emptyBar then
		if not stepDown() then fall("You ran out of strength!") end
	elseif me.holdLeft <= 0 then
		if not stepDown() then fall("You ran out of time!") end
	end
end

local lookAgain = 0
local function updateFoot(dt: number)
	local standing = humanoid.FloorMaterial ~= Enum.Material.Air
	if standing then me.strength = math.min(Settings.maxStrength, me.strength + Settings.restPerSecond * dt) end
	pose.reach = if me.aim then { side = me.aim.hand, place = aimPlace() } else nil
	if me.aim then return end
	lookAgain -= dt
	if lookAgain > 0 then return end
	lookAgain = 0.1
	me.target, me.options, me.at = nil, {}, nil
	local spot = root.Position
	local deck = plan:deckBelow(feetHeight() + 1.5)
	if deck.ground and me.high > 3 and standing then
		freshTree()
	end
	if not standing or Vector3.new(spot.X, 0, spot.Z).Magnitude > R + Settings.nearTrunk + 1.5 then return end
	me.at = { a = math.atan2(spot.X, spot.Z), h = deck.h + Settings.handsAboveFloor, floor = true }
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
	me.strength, me.high = Settings.maxStrength, 0
	if plan.sections[1].from == 0 then
		TreeModel.fillUp()
		return
	end
	TreeModel.clear()
	plan = TreePlan.new(workspace:GetAttribute("TreeSeed"))
	builder = nil
	TreeModel.addSection(plan:addSection())
end

-- Before the physics, so that the arms and legs fit to where the body is in this frame
RunService.PreSimulation:Connect(function(dt)
	if me.mode == "gone" or not root.Parent then return end
	dt = math.min(dt, 0.1)
	if me.mode ~= "fall" then growTree(root.Position.Y) end
	if me.aim then updateAim(dt) end
	if me.mode == "foot" then updateFoot(dt)
	elseif me.mode == "hold" then updateHold(dt)
	elseif me.mode == "move" then updateMove(dt)
	elseif me.mode == "fall" then updateFall(dt) end
	if me.mode == "gone" then return end
	if me.mode ~= "fall" then
		me.high = math.max(me.high, feetHeight())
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
	local goalRad = Vector3.new(spot.X, 0, spot.Z).Magnitude + 13.5 * narrow
	local falling = me.mode == "fall"
	local quick = 1 - math.exp(-(if falling then 14 else 5) * dt)
	camera.a += turn(camera.a, math.atan2(spot.X, spot.Z)) * quick
	camera.h += (spot.Y + 2 - camera.h) * quick
	camera.rad += (goalRad - camera.rad) * quick
	local from = place(camera.a, math.max(camera.h + 1.5, 2), camera.rad)
	view.CFrame = CFrame.lookAt(from, place(camera.a, math.max(camera.h, 1), R))
end

local touch = UserInputService.TouchEnabled
local function helpWords(): string
	if me.mode == "foot" then
		if me.high > 1 and me.strength < Settings.maxStrength then return "Rest here to get your strength back" end
		if not me.target then return "Walk up to the giant tree" end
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
		updateCamera(math.min(dt, 0.1))
		Sky.update(math.max(0, workspace.CurrentCamera.CFrame.Position.Y / METRE))
		TreeModel.spinCoins(root.Position.Y, os.clock())
	end
	local list = {}
	if there and me.at and not me.aim and (me.mode == "hold" or me.mode == "foot") then
		for _, p in me.options do
			if p ~= me.target then table.insert(list, { place = handPlace(p), dyno = TreePlan.isDyno(me.at, p) }) end
		end
	end
	Hud.options(list)
	local target = there and me.at and me.target
	if target then Hud.target(handPlace(target), target.r, TreePlan.isDyno(me.at, target), me.aim and me.aim.on) else Hud.target(nil) end
	if there and me.aim then
		Hud.line(if me.at.floor then place(me.at.a, me.at.h, R + 1) else handPlace(me.at), aimPlace(), me.aim.on)
	else
		Hud.line(nil, nil)
	end
	Hud.grip(if there and me.mode == "hold" then handPlace(me.at) else nil, math.clamp(me.holdLeft, 0, 1))
	local stats = player:FindFirstChild("leaderstats")
	local left = me.strength / Settings.maxStrength
	Hud.numbers(
		if there then math.max(0, math.floor(feetHeight() / METRE)) else 0,
		if stats then stats.Best.Value else 0, if stats then stats.Coins.Value else 0,
		if left < Settings.emptyBar then 0 else left
	)
	Hud.danger(there and (me.mode == "hold" or me.mode == "move") and (left < Hud.weak or (me.mode == "hold" and me.holdLeft < 0.3)))
	Hud.help(if there then helpWords() else "")
	Hud.button.Visible = touch and there and (me.target ~= nil or me.aim ~= nil)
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
		end
		return Enum.ContextActionResult.Sink
	end
	held[input.KeyCode] = nil
	return Enum.ContextActionResult.Pass
end, false, 3000, Enum.KeyCode.W, Enum.KeyCode.A, Enum.KeyCode.S, Enum.KeyCode.D, Enum.KeyCode.Up, Enum.KeyCode.Down, Enum.KeyCode.Left, Enum.KeyCode.Right)

ContextActionService:BindActionAtPriority("ClimbAim", function(_, state)
	if state == Enum.UserInputState.Begin then
		if me.mode == "foot" and not me.target or me.mode == "gone" then return Enum.ContextActionResult.Pass end -- a normal jump
		startAim()
		return Enum.ContextActionResult.Sink
	end
	letGo()
	return Enum.ContextActionResult.Pass
end, false, 3000, Enum.KeyCode.Space)

Hud.button.InputBegan:Connect(function(input)
	if input.UserInputType ~= Enum.UserInputType.Touch and input.UserInputType ~= Enum.UserInputType.MouseButton1 then return end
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
	freshTree()
	giveBack()
	humanoid.Died:Connect(function()
		if character == new then
			me.mode, me.aim = "gone", nil
			GuiService.TouchControlsEnabled = true
		end
	end)
end

TreeModel.addRoots()
TreeModel.addSection(plan:addSection())
Sky.build()
Pose.watchOthers()
player.CharacterAdded:Connect(onCharacter)
if player.Character then onCharacter(player.Character) end

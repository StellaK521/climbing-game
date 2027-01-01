-- Moves the arms, legs, back and head of a climber. Every player's computer does this for every climber.
--
-- The hands hold on to places in the world, the feet step up the bark one after the other, and elbows and knees bend to
-- fit. It turns the joints itself: that works with the old joints (Motor6D) and with the new ones (AnimationConstraint).

local RunService = game:GetService("RunService")
local Settings = require(game:GetService("ReplicatedStorage").Shared.Settings)

local R = Settings.trunkRadius

local Pose = {}
Pose.__index = Pose

-- For each side: the three parts of an arm and of a leg
local ARM = { [-1] = { "LeftUpperArm", "LeftLowerArm", "LeftHand" }, [1] = { "RightUpperArm", "RightLowerArm", "RightHand" } }
local LEG = { [-1] = { "LeftUpperLeg", "LeftLowerLeg", "LeftFoot" }, [1] = { "RightUpperLeg", "RightLowerLeg", "RightFoot" } }
local NEEDED = { "LowerTorso", "UpperTorso", "Head" }
for _, limbs in { ARM, LEG } do
	for _, names in limbs do
		for _, name in names do table.insert(NEEDED, name) end
	end
end

local function smooth(t: number): number
	t = math.clamp(t, 0, 1)
	return t * t * (3 - 2 * t)
end
local function ease(speed: number, dt: number): number return 1 - math.exp(-speed * dt) end

-- Somewhere on the bark: as high as "spot", and this far out
local function onBark(spot: Vector3, out: number): Vector3
	local flat = Vector3.new(spot.X, 0, spot.Z)
	return (if flat.Magnitude > 0.01 then flat.Unit else Vector3.zAxis) * (R + out) + Vector3.new(0, spot.Y, 0)
end
Pose.onBark = onBark

-- ---------- Joints ----------

-- For each part: the joint that connects it to the body
local function findJoints(character: Model)
	local joints = {}
	for _, item in character:GetDescendants() do
		if item:IsA("Motor6D") then
			local child = item.Part1
			if child and not joints[child.Name] then
				joints[child.Name] = { item = item, frames = function() return item.C0, item.C1 end }
			end
		elseif item:IsA("AnimationConstraint") then
			local a, b = item.Attachment0, item.Attachment1
			if a and b then
				item.IsKinematic = true -- no wobbling: the joints do what the pose says
				joints[b.Parent.Name] = { item = item, frames = function() return a.CFrame, b.CFrame end }
			end
		elseif item:IsA("BallSocketConstraint") then
			item.LimitsEnabled = false -- climbers reach further than the normal limits
		end
	end
	return joints
end

-- Turns a joint so that its part gets this CFrame, if the part before it is at "parent"
function Pose:turnTo(name: string, parent: CFrame, want: CFrame)
	local joint = self.joints[name]
	local a, b = joint.frames()
	joint.item.Transform = a:Inverse() * parent:Inverse() * want * b
	return want
end

-- Turns a joint by this much, and gives the CFrame its part gets
function Pose:turnBy(name: string, parent: CFrame, turn: CFrame): CFrame
	local joint = self.joints[name]
	local a, b = joint.frames()
	joint.item.Transform = turn
	return parent * a * turn * b:Inverse()
end

-- A frame with Y from the end of a bone to its start, and Z as close as possible to "back"
local function boneFrame(along: Vector3, back: Vector3): CFrame
	local y = -along.Unit
	local z = back - y * back:Dot(y)
	z = if z.Magnitude > 0.001 then z.Unit else y:Cross(Vector3.xAxis).Unit
	return CFrame.fromMatrix(Vector3.zero, y:Cross(z), y, z)
end

-- Bends an arm or a leg so that its end is at "goal". "pole" is the way the elbow or the knee points, and "fold" is the
-- side of the bone at the outside of the bend: 1 for the back (elbows), -1 for the front (knees)
function Pose:bend(names, body: CFrame, goal: Vector3, pole: Vector3, fold: number)
	local upperA, upperB = self.joints[names[1]].frames()
	local lowerA, lowerB = self.joints[names[2]].frames()
	local endA, endB = self.joints[names[3]].frames()
	local start = (body * upperA).Position
	local upper = lowerA.Position - upperB.Position -- the bones, inside their own parts
	local lower = endA.Position - lowerB.Position - Vector3.new(0, endB.Position.Y, 0)
	local long1, long2 = upper.Magnitude, lower.Magnitude
	local way = goal - start
	local d = math.clamp(way.Magnitude, math.abs(long1 - long2) + 0.25, (long1 + long2) * 0.995)
	local dir = if way.Magnitude > 0.01 then way.Unit else -body.UpVector
	pole -= dir * pole:Dot(dir)
	pole = if pole.Magnitude > 0.05 then pole.Unit else body.LookVector
	local along = (long1 * long1 - long2 * long2 + d * d) / (2 * d)
	local middle = start + dir * along + pole * math.sqrt(math.max(0, long1 * long1 - along * along))
	local finish = start + dir * d

	local local_ = Vector3.zAxis * fold
	local turn1 = boneFrame(middle - start, pole) * boneFrame(upper, local_):Inverse()
	local turn2 = boneFrame(finish - middle, pole) * boneFrame(lower, local_):Inverse()
	local part1 = CFrame.new(start) * turn1 * CFrame.new(-upperB.Position)
	local part2 = CFrame.new(middle) * turn2 * CFrame.new(-lowerB.Position)
	self:turnTo(names[1], body, part1)
	self:turnTo(names[2], part1, part2)
	self.joints[names[3]].item.Transform = CFrame.new()
end

-- ---------- A climber ----------

-- Waits until the whole body is there. Gives nil if the character goes away first
function Pose.new(character: Model)
	local humanoid = character:WaitForChild("Humanoid", 20) :: Humanoid?
	local root = character:WaitForChild("HumanoidRootPart", 20) :: BasePart?
	if not humanoid or not root then return nil end
	local self = setmetatable({
		character = character, root = root, humanoid = humanoid, joints = {}, ready = false, mode = "none", time = 0, modeTime = 0,
		arm = 2.2, leg = 2.4, shoulder = Vector3.new(1, 0.8, 0), hip = Vector3.new(0.5, -1, 0), -- sizes of a normal body, in studs
		goals = { [-1] = Vector3.zero, [1] = Vector3.zero }, hands = {}, feet = {}, bendX = 0, bendY = 0, bendZ = 0,
	}, Pose)
	if humanoid.RigType ~= Enum.HumanoidRigType.R15 then return self end
	for _, name in NEEDED do
		if not character:WaitForChild(name, 10) then return self end
	end
	self:measure()
	return self
end

-- Finds the joints, and how long the arms and legs are. Again later, because a body can get another size
function Pose:measure()
	self.joints = findJoints(self.character)
	self.ready = true
	for _, name in NEEDED do
		if not self.joints[name] then self.ready = false end
	end
	if not self.ready then return end
	local function long(names)
		local _, b1 = self.joints[names[1]].frames()
		local a2, b2 = self.joints[names[2]].frames()
		local a3, b3 = self.joints[names[3]].frames()
		return (a2.Position - b1.Position).Magnitude + (a3.Position - b2.Position - Vector3.new(0, b3.Position.Y, 0)).Magnitude
	end
	self.arm, self.leg = long(ARM[1]), long(LEG[1])
	local function rest(name, parent)
		local a, b = self.joints[name].frames()
		return parent * a * b:Inverse()
	end
	local low = rest("LowerTorso", CFrame.new())
	local up = rest("UpperTorso", low)
	self.shoulder = (up * self.joints[ARM[1][1]].frames()).Position
	self.hip = (low * self.joints[LEG[1][1]].frames()).Position
end

function Pose:destroy() self.mode, self.ready = "none", false end

-- mode: "none" = walking, "hang" = on the tree with the hands there, "fly" = a dyno towards a hold, "fall" = waving arms,
-- "stand" = climbing up onto a platform with the hands on it
function Pose:set(mode: string, left: Vector3?, right: Vector3?)
	if mode ~= self.mode then
		self.modeTime = 0
		if self.mode == "none" then self.hands, self.feet = {}, {} end -- start from where the arms hang now
	end
	self.mode = mode
	if left then self.goals[-1] = left end
	if right then self.goals[1] = right end
	if mode == "none" and self.ready then
		for _, name in NEEDED do self.joints[name].item.Transform = CFrame.new() end
	end
end

-- Where a hand goes: to its hold, or to the bark above the shoulder if the arm is too short for that
function Pose:handSpot(side: number, shoulder: Vector3, body: CFrame): Vector3
	local goal = self.goals[side]
	if (goal - shoulder).Magnitude <= self.arm * 1.12 then return goal end
	return onBark(shoulder + Vector3.new(0, self.arm * 0.62, 0) + body.RightVector * side * 0.2, 0.3)
end

-- Steps up the bark. Only one foot moves at a time, and it lifts off on the way
function Pose:stepFeet(body: CFrame, dt: number)
	for _, side in { -1, 1 } do
		local hip = body * (self.hip * Vector3.new(side, 1, 1))
		-- One foot stands higher than the other
		local best = onBark(hip + body.RightVector * side * 0.55 - Vector3.new(0, self.leg * (0.74 - side * (self.high or 1) * 0.1), 0), 0.35)
		local foot = self.feet[side]
		if not foot then
			foot = { at = best, from = best, to = best, t = 1 }
			self.feet[side] = foot
		end
		local other = self.feet[-side]
		if foot.t >= 1 then
			local off = (foot.at - best).Magnitude
			local far = (foot.at - hip).Magnitude > self.leg * 1.02
			if (off > 0.75 and (not other or other.t >= 0.6)) or far then
				self.high = side
				foot.from, foot.t = foot.at, 0
				-- A bit further than needed, because the body is still moving
				foot.to = onBark(best + (best - foot.at) * 0.35, 0.35)
			end
		end
		if foot.t < 1 then
			foot.t = math.min(1, foot.t + dt / 0.2)
			if (foot.to - hip).Magnitude > self.leg * 1.05 then foot.to = foot.to:Lerp(best, ease(14, dt)) end
			local t = smooth(foot.t)
			local spot = foot.from:Lerp(foot.to, t) - body.LookVector * math.sin(foot.t * math.pi) * 0.45
			foot.at = if Vector3.new(spot.X, 0, spot.Z).Magnitude < R + 0.35 then onBark(spot, 0.35) else spot
		end
	end
end

-- Legs in the air: they hang down and trail behind the body
function Pose:dangleFeet(body: CFrame, dt: number, tuck: number)
	for _, side in { -1, 1 } do
		local wave = math.sin(self.time * 3 + side * 1.3) * 0.16
		local want = body * (self.hip * Vector3.new(side, 1, 1) + Vector3.new(side * 0.22, -self.leg * (0.93 - tuck * (if side == 1 then 0.42 else 0.18)), 0.25 + tuck * 0.5 + wave))
		local foot = self.feet[side]
		if foot then
			-- Moves along with the body, and lags a little
			foot.at = foot.at:Lerp(want, ease(11, dt))
			foot.t, foot.from, foot.to = 1, foot.at, foot.at
		else
			self.feet[side] = { at = want, from = want, to = want, t = 1 }
		end
	end
end

-- body: the CFrame of the root part in this frame. Call this just before the physics
function Pose:update(dt: number, body: CFrame)
	if not self.ready then return end
	if self.mode == "none" and not self.reach then return end
	if self.joints.Head.item.Parent == nil then
		self:measure()
		if not self.ready then return end
	end
	self.time += dt
	self.modeTime += dt
	local mode = self.mode

	-- The back leans and turns towards the hand that reaches, and the head looks there
	local reach = self.reach
	local look = if reach then reach.place else (self.goals[-1] + self.goals[1]) / 2
	local aside = body:PointToObjectSpace(look)
	local wantY, wantZ, wantX = 0, 0, 0
	if mode ~= "none" and mode ~= "fall" then
		if reach then wantY, wantZ = reach.side * 0.3, -math.clamp(aside.X, -2, 2) * 0.1 end
		if mode == "fly" then wantX = 0.18 end
		if mode == "hang" then wantX = -0.06 end
	end
	local soft = ease(9, dt)
	self.bendX += (wantX - self.bendX) * soft
	self.bendY += (wantY - self.bendY) * soft
	self.bendZ += (wantZ - self.bendZ) * soft

	local upperBody = body
	if mode ~= "none" then
		local low = self:turnBy("LowerTorso", body, CFrame.Angles(-self.bendX * 0.5, -self.bendY * 0.3, -self.bendZ * 0.5))
		upperBody = self:turnBy("UpperTorso", low, CFrame.Angles(self.bendX, self.bendY, self.bendZ))
		local up = math.clamp(math.atan2(aside.Y - 1.5, 2), -0.2, 0.65)
		self.nod = (self.nod or 0) + (up - (self.nod or 0)) * soft
		self:turnBy("Head", upperBody, CFrame.Angles(self.nod, math.clamp(-aside.X * 0.18, -0.5, 0.5) - self.bendY, 0))

		-- Legs
		if mode == "hang" and not self.dangle then self:stepFeet(body, dt)
		elseif mode == "fall" then
			for _, side in { -1, 1 } do
				self.feet[side] = { at = body * Vector3.new(side * 0.9, self.hip.Y - self.leg * 0.75, math.sin(self.time * 12 + side * 1.5) * 0.9), t = 1 }
			end
		elseif mode == "stand" then self:standFeet(body, dt)
		else self:dangleFeet(body, dt, if mode == "fly" then math.sin(math.min(self.modeTime * 2.2, 1) * math.pi) else 0) end
		for _, side in { -1, 1 } do
			local knee = body.RightVector * side * 0.8 + body.LookVector * 0.75 + Vector3.new(0, 0.25, 0)
			if mode ~= "hang" or self.dangle then knee = body.LookVector + body.RightVector * side * 0.15 end
			self:bend(LEG[side], low, self.feet[side].at, knee, -1)
		end
	end

	-- Arms
	for _, side in { -1, 1 } do
		local reaching = reach and reach.side == side
		if mode == "none" and not reaching then continue end
		local shoulder = (upperBody * (self.joints[ARM[side][1]].frames())).Position
		local goal, speed
		if reaching then goal, speed = reach.place, 24
		elseif mode == "fall" then
			local wave = self.time * 13
			goal, speed = body * Vector3.new(side * (1.7 + math.sin(wave + side) * 0.4), self.shoulder.Y + 1.1 + math.cos(wave + side) * 0.7, math.sin(wave * 0.8) * 0.6), 30
		elseif mode == "fly" then
			-- One hand goes up to the hold, and the other one swings down for balance
			local up = smooth((self.modeTime - 0.12) / 0.25)
			goal = if side == self.lead then self.goals[side]:Lerp(shoulder + body.UpVector * self.arm, (1 - up) * 0.6)
				else shoulder + body.RightVector * side * 1.1 - body.UpVector * (0.3 + up * 0.8) - body.LookVector * 0.3
			speed = if self.modeTime < 0.1 then 4 else 16
		elseif mode == "stand" then
			goal = self.goals[side]
			if self.letGo then goal = body * Vector3.new(side * (self.shoulder.X + 0.35), self.shoulder.Y - self.arm * 0.93, -0.1) end
			speed = 14
		else goal, speed = self:handSpot(side, shoulder, body), 20 end
		local now = self.hands[side] or body * Vector3.new(side * (self.shoulder.X + 0.2), self.shoulder.Y - self.arm * 0.95, 0)
		local moved = now:Lerp(goal, ease(speed, dt))
		if mode ~= "fall" and (moved - now).Magnitude > 30 * dt then moved = now + (moved - now).Unit * 30 * dt end -- not in a flash
		-- On the way the hand comes a little off the bark
		if mode == "hang" and not reaching then moved += -body.LookVector * math.min((goal - moved).Magnitude * 0.06, 0.12) end
		self.hands[side] = moved
		local elbow = body.RightVector * side * 1.2 - body.UpVector * 0.6 - body.LookVector * 0.45
		self:bend(ARM[side], upperBody, moved, elbow, 1)
	end
end

-- Up onto a platform: one foot goes up first, and then the other one
function Pose:standFeet(body: CFrame, dt: number)
	local deck = self.deck
	if not deck then return self:dangleFeet(body, dt, 0) end
	for _, side in { -1, 1 } do
		local foot = self.feet[side]
		if not foot then return self:dangleFeet(body, dt, 0) end
		local t = smooth((deck.t - (if side == 1 then 0.48 else 0.68)) / 0.22)
		local want
		if t > 0 then
			foot.from = foot.from or foot.at
			if not foot.up then foot.up, foot.from = true, foot.at end
			want = deck.feet[side]
			foot.at = foot.from:Lerp(want, t) + Vector3.new(0, math.sin(t * math.pi) * 0.9, 0)
		else
			want = body * (self.hip * Vector3.new(side, 1, 1) + Vector3.new(side * 0.25, -self.leg * 0.8, -0.3))
			foot.at = foot.at:Lerp(want, ease(10, dt))
		end
	end
end

-- ---------- The other players ----------

function Pose.watchOthers()
	local Players = game:GetService("Players")
	local Remotes = game:GetService("ReplicatedStorage").Remotes
	local poses = {}
	local function watch(player: Player)
		if player == Players.LocalPlayer then return end
		local function onCharacter(character)
			if poses[player] then poses[player]:destroy() end
			poses[player] = nil
			local pose = Pose.new(character)
			if not pose then return end
			if player.Character == character then poses[player] = pose else pose:destroy() end
		end
		player.CharacterAdded:Connect(onCharacter)
		if player.Character then task.spawn(onCharacter, player.Character) end
	end
	Players.PlayerAdded:Connect(watch)
	for _, player in Players:GetPlayers() do watch(player) end
	Players.PlayerRemoving:Connect(function(player)
		if poses[player] then poses[player]:destroy() end
		poses[player] = nil
	end)
	Remotes.Pose.OnClientEvent:Connect(function(player, mode, left, right, lead)
		local pose = poses[player]
		if not pose then return end
		pose.lead = lead
		pose:set(mode, left, right)
	end)
	RunService.PreSimulation:Connect(function(dt)
		for _, pose in poses do
			if pose.root.Parent then pose:update(dt, pose.root.CFrame) end
		end
	end)
end

return Pose

-- Puts the hands and feet of a climber on the tree. Every player's computer does this for every climber.

local RunService = game:GetService("RunService")
local Settings = require(game:GetService("ReplicatedStorage").Shared.Settings)

local R = Settings.trunkRadius

local Pose = {}
Pose.__index = Pose

local LIMBS = {
	leftHand = { "LeftUpperArm", "LeftHand" },
	rightHand = { "RightUpperArm", "RightHand" },
	leftFoot = { "LeftUpperLeg", "LeftFoot" },
	rightFoot = { "RightUpperLeg", "RightFoot" },
}

-- An invisible part that holds the places the hands and feet go to
local targets = Instance.new("Part")
targets.Name = "ClimbTargets"
targets.Anchored = true
targets.CanCollide = false
targets.CanQuery = false
targets.CanTouch = false
targets.Transparency = 1
targets.Size = Vector3.one
targets.CFrame = CFrame.new()
targets.Parent = workspace

local function lengthOf(character, names)
	local sum = 0
	for _, name in names do sum += (character:FindFirstChild(name) :: BasePart).Size.Y end
	return sum
end

-- Waits until the whole body is there. Gives nil if the character goes away first, or has no R15 body
function Pose.new(character: Model)
	local humanoid = character:WaitForChild("Humanoid", 20) :: Humanoid?
	local root = character:WaitForChild("HumanoidRootPart", 20) :: BasePart?
	if not humanoid or not root then return nil end
	local self = setmetatable({
		root = root, humanoid = humanoid, controls = {}, mode = "none", time = 0,
		hang = 2.3, leg = 1.9, arm = 1.9, shoulder = 0.8, -- sizes of a normal body, in studs
	}, Pose)
	if humanoid.RigType ~= Enum.HumanoidRigType.R15 then return self end
	for _, limb in LIMBS do
		for _, name in limb do
			if not character:WaitForChild(name, 10) then return self end
		end
	end
	humanoid:WaitForChild("Animator", 10)
	self.arm = lengthOf(character, { "RightUpperArm", "RightLowerArm", "RightHand" }) * 0.85
	self.leg = lengthOf(character, { "RightUpperLeg", "RightLowerLeg", "RightFoot" }) * 0.85
	self.shoulder = root.Size.Y * 0.4
	self.hang = self.shoulder + self.arm * 0.8
	for limb, names in LIMBS do
		local target = Instance.new("Attachment")
		target.Name = character.Name .. " " .. limb
		target.Parent = targets
		local control = Instance.new("IKControl")
		control.Name = "Climb " .. limb
		control.Type = Enum.IKControlType.Position
		control.ChainRoot = character:FindFirstChild(names[1])
		control.EndEffector = character:FindFirstChild(names[2])
		control.Target = target
		control.SmoothTime = 0.06
		control.Priority = 10
		control.Enabled = false
		control.Parent = humanoid
		self.controls[limb] = { control = control, target = target }
	end
	return self
end

function Pose:destroy()
	for _, c in self.controls do
		c.target:Destroy()
		c.control:Destroy()
	end
	self.controls = {}
end

function Pose:put(limb: string, place: Vector3?)
	local c = self.controls[limb]
	if not c then return end
	if place then c.target.WorldPosition = place end
	c.control.Enabled = place ~= nil
end

-- mode: "none" = walking, "hang" = on the tree with the hands there, "fall" = waving arms
function Pose:set(mode: string, left: Vector3?, right: Vector3?)
	self.mode, self.left, self.right = mode, left, right
	if mode == "none" then
		for limb in self.controls do self:put(limb, nil) end
	end
end

-- A hand can only hold what the arm can get to. Otherwise it rests on the bark above the shoulder
function Pose:handSpot(place: Vector3, side: number): Vector3
	local body = self.root.CFrame
	local shoulder = (body * CFrame.new(side * self.root.Size.X * 0.5, self.shoulder, 0)).Position
	if (place - shoulder).Magnitude <= self.arm * 1.35 then return place end
	local spot = shoulder + Vector3.new(0, self.arm * 0.55, 0) + body.RightVector * side * 0.25
	local flat = Vector3.new(spot.X, 0, spot.Z)
	return flat.Unit * (R + 0.35) + Vector3.new(0, spot.Y, 0)
end

function Pose:update(dt: number)
	if self.mode == "none" or not self.root.Parent then return end
	self.time += dt
	local body, leg = self.root.CFrame, self.leg
	if self.mode == "fall" then
		local wave = self.time * 13
		for side, name in { [-1] = "left", [1] = "right" } do
			self:put(name .. "Hand", body * Vector3.new(side * (1.5 + math.sin(wave + side) * 0.5), self.shoulder + 1.2 + math.cos(wave + side) * 0.6, math.sin(wave * 0.8) * 0.6))
			self:put(name .. "Foot", body * Vector3.new(side * 0.9, -1 - leg * 0.8, math.sin(wave + side * 1.5) * 0.9))
		end
		return
	end
	self:put("leftHand", self:handSpot(self.left, -1))
	self:put("rightHand", self:handSpot(self.right, 1))
	-- The foot under the lower hand is higher, like on a ladder
	local lean = math.clamp((self.right.Y - self.left.Y) * 0.25, -0.45, 0.45)
	for side, name in { [-1] = "leftFoot", [1] = "rightFoot" } do
		local spot = body * Vector3.new(side * 0.75, -self.root.Size.Y / 2 - leg * 0.72 - side * lean, 0)
		local flat = Vector3.new(spot.X, 0, spot.Z)
		self:put(name, flat.Unit * (R + 0.6) + Vector3.new(0, spot.Y, 0))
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
	Remotes.Pose.OnClientEvent:Connect(function(player, mode, left, right)
		if poses[player] then poses[player]:set(mode, left, right) end
	end)
	RunService.Heartbeat:Connect(function(dt)
		for _, pose in poses do pose:update(dt) end
	end)
end

return Pose

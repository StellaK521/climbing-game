-- The server: the world around the tree, everyone's height and coins, and saving them.

local DataStoreService = game:GetService("DataStoreService")
local PhysicsService = game:GetService("PhysicsService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Settings = require(ReplicatedStorage.Shared.Settings)
local TreePlan = require(ReplicatedStorage.Shared.TreePlan)
local World = require(script.World)
local Remotes = ReplicatedStorage.Remotes

-- Players go through each other, and a climber goes through the tree: the game decides where a climber is
for _, name in { "Tree", "Players", "Climber" } do PhysicsService:RegisterCollisionGroup(name) end
PhysicsService:CollisionGroupSetCollidable("Players", "Players", false)
PhysicsService:CollisionGroupSetCollidable("Players", "Climber", false)
PhysicsService:CollisionGroupSetCollidable("Climber", "Climber", false)
PhysicsService:CollisionGroupSetCollidable("Climber", "Tree", false)

World.build()

-- Everyone on this server climbs the same tree
local seed = Random.new():NextInteger(1, 1e9)
workspace:SetAttribute("TreeSeed", seed)
local plan = TreePlan.new(seed)
local coinsById = {}
local function findCoin(id: number, highest: number)
	while plan.top < highest do
		for _, coin in plan:addSection().coins do coinsById[coin.id] = coin end
	end
	return coinsById[id]
end

-- ---------- Saving ----------
-- This only works once the game is published. Before that everyone starts from zero.

local store
pcall(function() store = DataStoreService:GetDataStore("DynoDash1") end)

-- "fine" is false when saved progress could not be read. Then nothing is saved either, so that it is not lost
local function load(player: Player)
	if not store then return { best = 0, coins = 0 }, false end
	for try = 1, 3 do
		local fine, data = pcall(function() return store:GetAsync("player" .. player.UserId) end)
		if fine then return { best = data and data.best or 0, coins = data and data.coins or 0 }, true end
		if try < 3 then task.wait(try) end
	end
	return { best = 0, coins = 0 }, false
end

local runs = {} -- for each player: what they have done since they left the ground

local function save(player: Player)
	local run = runs[player]
	if not (run and run.canSave) then return end
	local best, coins = run.best.Value, run.coins.Value
	if run.saved == best .. "/" .. coins then return end
	local fine, problem = pcall(function()
		store:UpdateAsync("player" .. player.UserId, function(old)
			return { best = math.max(best, old and old.best or 0), coins = coins }
		end)
	end)
	if fine then run.saved = best .. "/" .. coins else warn("Could not save", player.Name, problem) end
end

-- ---------- Players ----------

local function onCharacter(character: Model)
	local function group(part)
		if part:IsA("BasePart") then part.CollisionGroup = "Players" end
	end
	character.DescendantAdded:Connect(group)
	for _, part in character:GetDescendants() do group(part) end
end

local function onPlayer(player: Player)
	if runs[player] then return end
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	local function stat(name)
		local value = Instance.new("IntValue")
		value.Name = name
		value.Parent = stats
		return value
	end
	local run = { best = stat("Best"), coins = stat("Coins"), high = 0, taken = {}, poses = 0 }
	runs[player] = run
	player.CharacterAdded:Connect(onCharacter)
	if player.Character then onCharacter(player.Character) end
	local data, fine = load(player)
	-- Add, because coins may have been collected while this was loading
	run.best.Value = math.max(run.best.Value, data.best)
	run.coins.Value += data.coins
	run.canSave = fine
	stats.Parent = player
end

Players.PlayerAdded:Connect(onPlayer)
for _, player in Players:GetPlayers() do task.spawn(onPlayer, player) end
Players.PlayerRemoving:Connect(function(player)
	save(player)
	runs[player] = nil
end)
game:BindToClose(function()
	local waiting = 0
	for player in runs do
		waiting += 1
		task.spawn(function()
			save(player)
			waiting -= 1
		end)
	end
	local stop = os.clock() + 25
	while waiting > 0 and os.clock() < stop do task.wait(0.1) end
end)
task.spawn(function()
	while true do
		task.wait(120)
		for player in table.clone(runs) do save(player) end
	end
end)

local function rootOf(player: Player): BasePart?
	return player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
end

-- Heights are measured here and not on the player's computer, and nobody goes up faster than a good climber can,
-- so cheating is harder
local FASTEST = 14 -- studs a second
task.spawn(function()
	local before = os.clock()
	while true do
		task.wait(0.25)
		local now = os.clock()
		local dt = now - before
		before = now
		for player, run in runs do
			local root = rootOf(player)
			if not root then continue end
			local h = root.Position.Y - 3
			if h < 4 then
				if run.high > 8 then table.clear(run.taken) end -- back on the ground: the coins are back too
				run.high = math.max(h, 0)
			else
				run.high = math.max(run.high, math.min(h, run.high + FASTEST * dt))
				run.best.Value = math.max(run.best.Value, math.floor(run.high / Settings.studsPerMetre))
			end
		end
	end
end)

Remotes.TakeCoin.OnServerEvent:Connect(function(player, id)
	local run, root = runs[player], rootOf(player)
	if not run or not root or type(id) ~= "number" or run.taken[id] then return end
	local coin = findCoin(id, run.high + 60)
	if not coin or coin.h > run.high + 15 then return end
	local place = TreePlan.place(coin.a, coin.h, Settings.trunkRadius + coin.out)
	if (place - root.Position).Magnitude > 20 then return end
	run.taken[id] = true
	run.coins.Value += 1
end)

-- Passes on where a climber's hands are, so that the others see them climb
local function isPlace(v) return typeof(v) == "Vector3" and v.Magnitude < 1e5 end -- this is false for "not a number" too
local MODES = { none = true, hang = true, fly = true, stand = true, fall = true }
Remotes.Pose.OnServerEvent:Connect(function(player, mode, left, right, lead)
	local run = runs[player]
	if not run then return end
	local now = os.clock()
	if now > (run.poseWindow or 0) then run.poseWindow, run.poses = now + 1, 0 end
	run.poses += 1
	if run.poses > 20 or not MODES[mode] then return end
	local hands = mode ~= "fall" and mode ~= "none"
	if hands and not (isPlace(left) and isPlace(right) and (lead == nil or lead == 1 or lead == -1)) then return end
	for _, other in Players:GetPlayers() do
		if other ~= player then
			if hands then Remotes.Pose:FireClient(other, player, mode, left, right, lead) else Remotes.Pose:FireClient(other, player, mode) end
		end
	end
end)

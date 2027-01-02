-- The server: the land around the maps, everyone's height and coins, the shop, and saving.

local DataStoreService = game:GetService("DataStoreService")
local PhysicsService = game:GetService("PhysicsService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Catalog = require(ReplicatedStorage.Shared.Catalog)
local Maps = require(ReplicatedStorage.Shared.Maps)
local Settings = require(ReplicatedStorage.Shared.Settings)
local TreePlan = require(ReplicatedStorage.Shared.TreePlan)
local Lobby = require(script.Lobby)
local Outfit = require(script.Outfit)
local World = require(script.World)
local Remotes = ReplicatedStorage.Remotes

-- In Studio everyone gets coins, to try the shop and the snowy mountain. In the real game this does nothing
local TEST_COINS = 5000

-- Players go through each other, and a climber goes through the tree: the game decides where a climber is
for _, name in { "Tree", "Players", "Climber", "Edge" } do PhysicsService:RegisterCollisionGroup(name) end
PhysicsService:CollisionGroupSetCollidable("Players", "Players", false)
PhysicsService:CollisionGroupSetCollidable("Players", "Climber", false)
PhysicsService:CollisionGroupSetCollidable("Climber", "Climber", false)
PhysicsService:CollisionGroupSetCollidable("Climber", "Tree", false)
PhysicsService:CollisionGroupSetCollidable("Climber", "Edge", false)

if not workspace:FindFirstChild("Lobby") then Lobby.build(workspace, Maps.list, Catalog, require(ReplicatedStorage.Shared.Garment)) end
World.build()

-- Everyone on this server climbs the same maps. El Capitan is the same on every server
local seed = Random.new():NextInteger(1, 1e8)
workspace:SetAttribute("TreeSeed", seed)
local plans = {}
local function findCoin(map, id: number, highest: number)
	local own = plans[map.id]
	if not own then
		own = { plan = TreePlan.new(if map.pitches then 1 else seed + map.x, map), coins = {} }
		plans[map.id] = own
	end
	while own.plan.top < highest do
		for _, coin in own.plan:addSection().coins do own.coins[coin.id] = coin end
	end
	return own.coins[id]
end

-- ---------- Saving ----------
-- This only works once the game is published. Before that everyone starts from zero.

local store
pcall(function() store = DataStoreService:GetDataStore("DynoDash1") end)

-- "fine" is false when saved progress could not be read. Then nothing is saved either, so that it is not lost
local function load(player: Player)
	if not store then return {}, false end
	for try = 1, 3 do
		local fine, data = pcall(function() return store:GetAsync("player" .. player.UserId) end)
		if fine then return data or {}, true end
		if try < 3 then task.wait(try) end
	end
	return {}, false
end

local runs = {} -- for each player: what they have done since they left the ground

-- Everything that is kept for a player, from the attributes that the shop and the climb use too
local function collect(player: Player, run)
	local data = { coins = run.coins.Value, best = {}, owned = {}, wearing = {}, upgrades = {} }
	for _, map in Maps.list do data.best[map.id] = player:GetAttribute("Best_" .. map.id) or 0 end
	for _, item in Catalog.items do
		if player:GetAttribute("Own_" .. item.id) then table.insert(data.owned, item.id) end
	end
	for _, slot in Catalog.slots do data.wearing[slot[1]] = player:GetAttribute("Wear_" .. slot[1]) end
	for _, upgrade in Catalog.upgrades do data.upgrades[upgrade.id] = player:GetAttribute(upgrade.id) or 0 end
	return data
end

local function save(player: Player)
	local run = runs[player]
	if not (run and run.canSave and run.changed) then return end
	run.changed = false
	local data = collect(player, run)
	local fine, problem = pcall(function() store:UpdateAsync("player" .. player.UserId, function() return data end) end)
	if not fine then
		run.changed = true
		warn("Could not save", player.Name, problem)
	end
end

-- ---------- Players ----------

local function onCharacter(player: Player, character: Model)
	local function group(part)
		if part:IsA("BasePart") then part.CollisionGroup = "Players" end
	end
	character.DescendantAdded:Connect(group)
	for _, part in character:GetDescendants() do group(part) end
	if player:HasAppearanceLoaded() then Outfit.apply(player) end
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
	local run = { best = stat("Best"), coins = stat("Coins"), map = nil, high = 0, taken = {}, poses = 0, bonusAt = 0 }
	runs[player] = run
	player:SetAttribute("Map", "lobby")
	player.CharacterAdded:Connect(function(character) onCharacter(player, character) end)
	player.CharacterAppearanceLoaded:Connect(function() Outfit.apply(player) end)
	if player.Character then onCharacter(player, player.Character) end

	local data, fine = load(player)
	if not player.Parent then return end
	if type(data.best) ~= "table" then data.best = { tree = data.best } end
	for _, map in Maps.list do
		local best = math.max(data.best[map.id] or 0, player:GetAttribute("Best_" .. map.id) or 0)
		player:SetAttribute("Best_" .. map.id, best)
		run.best.Value = math.max(run.best.Value, best)
	end
	for _, id in data.owned or {} do player:SetAttribute("Own_" .. id, true) end
	for slot, id in data.wearing or {} do player:SetAttribute("Wear_" .. slot, id) end
	for _, upgrade in Catalog.upgrades do player:SetAttribute(upgrade.id, data.upgrades and data.upgrades[upgrade.id] or 0) end
	-- Add, because coins may have been collected while this was loading
	run.coins.Value += data.coins or 0
	if RunService:IsStudio() then run.coins.Value = math.max(run.coins.Value, TEST_COINS) end
	run.canSave, run.ready = fine, true
	stats.Parent = player
	Outfit.apply(player)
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
local function give(run, coins: number)
	run.coins.Value += coins
	run.changed = true
end

-- Through a teleport. The player's own computer moves the character, because it also makes the map
Remotes.Go.OnServerEvent:Connect(function(player, id)
	local run = runs[player]
	if not run or (id ~= "lobby" and not Maps.byId[id]) then return end
	if id == "snow" and Catalog.missingForSnow(function(slot) return player:GetAttribute("Wear_" .. slot) end) then return end
	local dress = (id == "snow") ~= (player:GetAttribute("Map") == "snow") -- snow boots are only for the snow
	player:SetAttribute("Map", id)
	run.map, run.high = Maps.byId[id], 0
	table.clear(run.taken)
	if dress then Outfit.apply(player) end
end)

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
			local root, map = rootOf(player), run.map
			if not root or not map or map:flat(root.Position).Magnitude > 250 then continue end
			local h = root.Position.Y - 3
			if h < 4 then
				if run.high > 8 then table.clear(run.taken) end -- back on the ground: the coins are back too
				run.high = math.max(h, 0)
			else
				run.high = math.max(run.high, math.min(h, run.high + FASTEST * dt))
				local metres, name = math.floor(run.high / Settings.studsPerMetre), "Best_" .. map.id
				if not map.practice and metres > (player:GetAttribute(name) or 0) then
					player:SetAttribute(name, metres)
					run.best.Value = math.max(run.best.Value, metres)
					run.changed = true
				end
			end
		end
	end
end)

Remotes.TakeCoin.OnServerEvent:Connect(function(player, id)
	local run, root = runs[player], rootOf(player)
	if not run or not root or not run.map or type(id) ~= "number" or run.taken[id] then return end
	local coin = findCoin(run.map, id, run.high + 60)
	if not coin or coin.h > run.high + 15 then return end
	local place = run.map:place(coin.a, coin.h, run.map.radius + coin.out)
	if (place - root.Position).Magnitude > 20 then return end
	run.taken[id] = true
	give(run, Maps.coinWorth(run.map, id))
end)

-- Coins for a goat, a seagull, or the top of El Capitan. Not more often than they can happen
Remotes.Bonus.OnServerEvent:Connect(function(player, what)
	local run = runs[player]
	if not run or not run.map then return end
	local now = os.clock()
	if what == "summit" and run.map.topCoins then
		if run.high < 895 * Settings.studsPerMetre or run.taken.summit then return end
		run.taken.summit = true
		give(run, run.map.topCoins)
	elseif now > run.bonusAt and run.high > 8 and ((what == "goat" and run.map.goats) or (what == "gull" and run.map.gulls)) then
		run.bonusAt = now + 3
		give(run, if what == "goat" then Settings.goatCoins else Settings.gullCoins)
	end
end)

-- ---------- The shop ----------

local function pay(run, price: number): boolean
	if run.coins.Value < price then return false end
	run.coins.Value -= price
	run.changed = true
	return true
end

Remotes.Shop.OnServerInvoke = function(player, what, id)
	local run = runs[player]
	if not run or not run.ready then return false, "One moment..." end
	if what == "wear" then
		local item = Catalog.byId[id]
		if not item then return false, "" end
		local words = nil
		if not player:GetAttribute("Own_" .. id) then
			if not pay(run, item.price) then return false, "You need " .. item.price - run.coins.Value .. " more coins" end
			player:SetAttribute("Own_" .. id, true)
			words = "You bought the " .. item.name .. "!"
		end
		local slot = "Wear_" .. item.slot
		player:SetAttribute(slot, if player:GetAttribute(slot) == id and not words then nil else id)
		run.changed = true
		Outfit.apply(player)
		return true, words
	elseif what == "upgrade" then
		local prices = Catalog.prices[id]
		if not prices then return false, "" end
		local level = player:GetAttribute(id) or 0
		local price = prices[level + 1]
		if not price then return false, "You have it all!" end
		if not pay(run, price) then return false, "You need " .. price - run.coins.Value .. " more coins" end
		player:SetAttribute(id, level + 1)
		Outfit.apply(player)
		return true, nil
	end
	return false, ""
end

-- ---------- Showing the climbers to each other ----------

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

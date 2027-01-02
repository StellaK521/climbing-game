-- Checks the plan of the tree: every platform can be reached from the one below, and from every side.
--   lune run tests/plan
local fs, luau, roblox = require("@lune/fs"), require("@lune/luau"), require("@lune/roblox")
local function load(path, env) return luau.load(luau.compile(fs.readFile(path), { optimizationLevel = 2 }), { environment = env, injectGlobals = true, codegenEnabled = true })() end
local Settings = load("src/shared/Settings.luau", {})
local function makeRandom(seed)
	local x = seed * 7919 % 2147483647 + 1
	local function one() x = x * 48271 % 2147483647 return x / 2147483647 end
	return { NextNumber = function(_, a, b) return (a or 0) + one() * ((b or 1) - (a or 0)) end, NextInteger = function(_, a, b) return a + math.floor(one() * (b - a + 1)) end }
end
local Maps = load("src/shared/Maps.luau", { Color3 = roblox.Color3, Vector3 = roblox.Vector3 })
local Plan = load("src/shared/TreePlan.luau", { script = { Parent = { Settings = {} } }, require = function() return Settings end, Random = { new = makeRandom } })
local only = require("@lune/process").args[1]
local all = table.clone(Maps.list)
table.insert(all, Maps.byId.tutorial)
for _, map in all do
	if only and map.id ~= only then continue end
	local slow, holds, sections, stuck, sides, lost, worst, tight, ways, dynos, reaches, tries, goats = 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
	for seed = 1, if map.radius > 12 then 2 else 4 do
		local plan = Plan.new(seed, map)
		for _ = 1, if map.pitches then #plan.steps elseif map.gaps then #map.gaps else 8 do
			local from = plan.last
			local t = os.clock()
			local s = plan:addSection()
			slow = math.max(slow, os.clock() - t)
			sections += 1
			holds += #s.points
			for _, p in s.points do if p.toGo == math.huge then lost += 1 end; if p.goat then goats += 1 end end
			for i = 0, if map.pitches then 0 else 11 do
				local at: any = { a = (from.a + i * math.pi / 6) % (math.pi * 2), h = from.deck.h + Settings.handsAboveFloor, floor = true }
				tries += 1
				local cost = 0
				for step = 1, 80 do
					local p = plan:suggest(at, plan:reachable(at))
					if not p then
						if step > 1 or i == 0 then stuck += 1; print("stuck", map.id, seed, s.index, i, step) else sides += 1 end
						break
					end
					local dyno = plan:isDyno(at, p)
					if dyno then dynos += 1 else reaches += 1 end
					if step == 1 then ways += 1 end
					cost += (if dyno then Settings.dynoCost else Settings.reachCost) * plan:moveCost(p)
					if p.snack then cost = math.max(0, cost - Settings.snackEnergy) end
					worst = math.max(worst, cost)
					if cost > Settings.maxStrength then tight += 1 break end
					if p.kind == "hatch" then break end
					at = p
					if step == 80 then stuck += 1; print("no end", map.id, seed, s.index, i) end
				end
			end
		end
		if map.pitches then print("top at", plan.sections[#plan.sections].to / Settings.studsPerMetre, "m") end
	end
	print(("%s: %d sections, %.0f holds each, slowest %.0f ms, no hold beside the platform %d of %d, stuck %d, too tired %d (most %.0f), no way up %d, %.1f reaches and %.1f dynos on a way, %d goats"):format(map.id, sections, holds / sections, slow * 1000, sides, tries, stuck, tight, worst, lost, reaches / ways, dynos / ways, goats))
end

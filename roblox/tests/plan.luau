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
local Plan = load("src/shared/TreePlan.luau", { script = { Parent = { Settings = {} } }, require = function() return Settings end, Random = { new = makeRandom }, Vector3 = roblox.Vector3 })
local slow, holds, sections, stuck, sides, lost, worst, tight = 0, 0, 0, 0, 0, 0, 0, 0
local bands, ways, dynos, reaches = {}, 0, 0, 0
for seed = 1, 10 do
	local plan = Plan.new(seed)
	for _ = 1, 14 do
		local from = plan.last
		local t = os.clock()
		local s = plan:addSection()
		slow = math.max(slow, os.clock() - t)
		sections += 1
		holds += #s.points
		for _, p in s.points do if p.toGo == math.huge then lost += 1 end end
		for i = 0, 11 do
			local at: any = { a = (from.a + i * math.pi / 6) % (math.pi * 2), h = from.deck.h + Settings.handsAboveFloor, floor = true }
			local cost = 0
			ways += 1
			for step = 1, 80 do
				local p = plan:suggest(at, plan:reachable(at))
				if not p then if step == 1 then sides += 1 else stuck += 1 end break end
				if Plan.isDyno(at, p) then dynos += 1 else reaches += 1 end
				cost += (if Plan.isDyno(at, p) then Settings.dynoCost else Settings.reachCost) * Plan.moveCost(at.h)
				if p.snack then cost = math.max(0, cost - Settings.snackEnergy) end
				worst = math.max(worst, cost)
				if cost > Settings.maxStrength then tight += 1; local b = math.floor(s.from / 120); bands[b] = (bands[b] or 0) + 1 break end
				if p.kind == "hatch" then break end
				at = p
				if step == 80 then stuck += 1 end
			end
		end
	end
end
print(("%d sections, %.0f holds in each, slowest plan %.0f ms"):format(sections, holds / sections, slow * 1000))
print(("no hold from a spot on the platform: %d of %d, stuck on the way: %d, out of strength on the suggested way: %d (most used %.0f), holds with no way up: %d"):format(sides, sections * 12, stuck, tight, worst, lost))
for b, n in bands do print(("  from %d m: %d"):format(b * 100, n)) end
print(("%.1f reaches and %.1f dynos on a way"):format(reaches / ways, dynos / ways))
assert(stuck == 0, "someone gets stuck")

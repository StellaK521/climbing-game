-- Decides where the holds, platforms, coins and branches are. Nothing is drawn here.
-- The same seed always gives the same tree, so the server and every player have the same one.
--
-- Places on the tree use an angle around the trunk (a) and a height in studs (h). The trunk stands at 0, 0.

local Settings = require(script.Parent.Settings)

local R = Settings.trunkRadius
local TAU = math.pi * 2

local TreePlan = {}
TreePlan.__index = TreePlan

-- How close the end of the aim line has to be
local TARGET = { small = 0.45, big = 0.6, branch = 0.6, vine = 0.45, hatch = 0.72 }
-- How far from the trunk your hand is
TreePlan.OUT = { small = 0.55, big = 0.75, branch = 2, vine = 0.5, hatch = 1.5 }

-- The difference between two angles, the short way around
function TreePlan.turn(a: number, b: number): number
	return (b - a + math.pi) % TAU - math.pi
end
local turn = TreePlan.turn

function TreePlan.place(a: number, h: number, rad: number): Vector3
	return Vector3.new(math.sin(a) * rad, h, math.cos(a) * rad)
end

-- How far apart two places are on the bark
function TreePlan.distance(p, q): number
	local x, y = turn(p.a, q.a) * R, q.h - p.h
	return math.sqrt(x * x + y * y)
end
local distance = TreePlan.distance

function TreePlan.isDyno(from, to): boolean
	return distance(from, to) > Settings.reachDistance
end

-- "from" is a hold, or a place on a platform: { a, h, floor = true }
function TreePlan.canReach(from, to): boolean
	local d = distance(from, to)
	if from.floor then
		return d <= Settings.reachDistance and to.h > from.h - 1 and to.kind ~= "hatch"
	end
	if d < 0.3 then return false end
	return d <= (if to.kind == "big" or to.kind == "branch" then Settings.bigDynoDistance else Settings.dynoDistance)
end
local canReach = TreePlan.canReach

-- How much harder moves are at this height: 1 at the ground
function TreePlan.moveCost(h: number): number
	return 1 + (h / Settings.studsPerMetre / Settings.hardMetres) * Settings.heightCost
end

-- The vine that winds around the whole trunk
function TreePlan.vineAngle(h: number): number
	return h * 0.1 + math.sin(h * 0.3) * 0.3 + 0.75
end

function TreePlan.new(seed: number)
	local ground = { h = 0, ground = true, hatches = {} }
	return setmetatable({
		random = Random.new(seed),
		sections = {},
		count = 0,
		top = 0, -- the tree is planned up to here
		last = { deck = ground, a = 0 },
		ground = ground,
	}, TreePlan)
end

-- Plans one section, from the last platform up to the next one. First comes a route that can always be climbed,
-- and then holds and a vine all around it. This takes a while, so it calls pause() now and then, where the game can go on
-- with the next frame.
function TreePlan.addSection(self, pause: (() -> ())?)
	local rest = pause or function() end
	local random = self.random
	local function between(lo, hi) return random:NextNumber(lo, hi) end
	local from = self.last
	local base = from.deck.h
	self.count += 1
	local section = { index = self.count, from = base, points = {}, coins = {}, branches = {}, vine = {} }
	local points, coins = section.points, section.coins

	local function addHold(kind, a, h)
		local p = { kind = kind, a = a % TAU, h = h, r = TARGET[kind], look = random:NextInteger(1, 1e6), section = section }
		table.insert(points, p)
		return p
	end
	local function addCoin(a, h, out)
		table.insert(coins, { a = a % TAU, h = h, out = out, id = section.index * 1000 + #coins + 1 })
	end

	local metres = base / Settings.studsPerMetre
	local hard = math.clamp(metres / Settings.hardMetres, 0, 1)
	local nextH = base + (Settings.platformGapStart + (Settings.platformGapEnd - Settings.platformGapStart) * hard) * Settings.studsPerMetre

	-- The route
	local cur: any = { a = from.a, h = base + Settings.handsAboveFloor, floor = true }
	local bare = {} -- dynos: no other holds beside them
	while cur.h < nextH - 1.7 do
		local m = cur.h / Settings.studsPerMetre
		local dynoChance = if m < 12 then 0 else math.clamp(0.14 + m / 900, 0, 0.44)
		local before = cur
		if not cur.floor and cur.kind ~= "branch" and nextH - 1.7 - cur.h > 6 and random:NextNumber() < dynoChance then
			if random:NextNumber() < 0.5 then
				local s = if random:NextNumber() < 0.5 then -1 else 1
				cur = addHold("branch", cur.a + s * between(0.16, 0.24), cur.h + between(2.8, 3.6))
			else
				cur = addHold("big", cur.a + between(-1.5, 1.5) / R, cur.h + between(3.9, 4.7))
			end
			table.insert(bare, { a = before.a + turn(before.a, cur.a) / 2, h = (before.h + cur.h) / 2 })
			for _, t in { 0.35, 0.6, 0.85 } do
				addCoin(before.a + turn(before.a, cur.a) * t, before.h + (cur.h - before.h) * t, 2)
			end
		else
			cur = addHold(if random:NextNumber() < 0.26 then "big" else "small", cur.a + between(-1.5, 1.5) / R, cur.h + between(1.5, 2.3))
			if random:NextNumber() < 0.34 then addCoin(cur.a, cur.h + 0.9, 1.3) end
		end
	end

	-- The next platform. It goes all the way around, and you climb up through a hatch of leaves
	local deck = { h = cur.h + 1.7, hatches = {}, index = section.index }
	section.deck = deck
	section.to = deck.h
	local function addHatch(a)
		local hatch = addHold("hatch", a, deck.h)
		hatch.deck = deck
		table.insert(deck.hatches, hatch)
		return hatch
	end
	addHatch(cur.a)
	for i = 1, 4 do
		local a = cur.a + i * TAU / 5 + between(-0.1, 0.1)
		addHatch(a)
		addHold("small", a, deck.h - 1.7)
	end
	for i = 0, 4 do addCoin(cur.a + (i + 0.5) * TAU / 5, deck.h + 3, 3.5) end

	local function free(a, h, space)
		if h < base + 4.6 or h > deck.h - 1.2 then return false end
		local here = { a = a, h = h }
		for _, p in points do
			if p.kind ~= "hatch" and distance(p, here) < space then return false end
		end
		for _, b in bare do
			if distance(b, here) < 1.9 then return false end
		end
		for _, b in section.branches do
			if math.abs(turn(b.a, a)) * R < 2.2 and h > b.h - 1.8 and h < b.h + 3.8 then return false end
		end
		return true
	end

	-- Branches just for looks, away from the route
	local h = base + (if base == 0 then 13 else 9)
	while h < deck.h - 4 do
		local near = points[1]
		for _, p in points do
			if math.abs(p.h - h) < math.abs(near.h - h) then near = p end
		end
		local a = near.a + (if random:NextNumber() < 0.5 then -1 else 1) * between(1.45, 2.7)
		if free(a, h, 3.4) then
			table.insert(section.branches, { a = a % TAU, h = h, length = between(9, 15), rise = between(1.5, 4.5), thick = between(1.3, 2), look = random:NextInteger(1, 1e6) })
		end
		h += between(5, 9)
	end

	-- The vine
	h = base + (if base == 0 then 0.5 else 1)
	while h < deck.h - 0.5 do
		local a = TreePlan.vineAngle(h)
		table.insert(section.vine, { a = a, h = h })
		if free(a, h, 1.2) then addHold("vine", a, h) end
		h += 1.5
	end

	-- Holds all the way around
	local seedA, seedB = between(0, 6), between(0, 6)
	for try = 1, 900 do
		if try % 10 == 0 then rest() end
		local a, up = between(0, TAU), between(base + 4.6, deck.h - 1.2)
		local thin = math.sin(a * 2 + up * 0.13 + seedA) + math.sin(a * 3 - up * 0.3 + seedB) > 0.9 -- some sides have fewer
		if free(a, up, if thin then 2.3 else 1.7) then
			addHold(if random:NextNumber() < 0.2 then "big" else "small", a, up)
			if random:NextNumber() < 0.07 then addCoin(a, up + 0.9, 1.3) end
		end
	end

	table.sort(points, function(p, q) return p.h < q.h end)
	TreePlan.findWays(section, rest)
	self:addSnacks(section, cur.a)
	self.last = { deck = deck, a = cur.a }
	self.top = deck.h
	table.insert(self.sections, section)
	return section
end

-- Gives each hold "toGo": the strength it takes to get to the platform from there. The game uses it to suggest the
-- next hold, so that the suggestions always lead up.
function TreePlan.findWays(section, rest: () -> ())
	local points = section.points
	for _, p in points do p.toGo = if p.kind == "hatch" then 0 else math.huge end
	local open = table.clone(points)
	while #open > 0 do
		rest()
		local at = 1
		for i, p in open do
			if p.toGo < open[at].toGo then at = i end
		end
		local p = open[at]
		if p.toGo == math.huge then break end
		open[at] = open[#open]
		open[#open] = nil
		for _, q in open do
			if math.abs(q.h - p.h) <= Settings.bigDynoDistance and canReach(q, p) then
				q.toGo = math.min(q.toGo, p.toGo + TreePlan.stepCost(q, p))
			end
		end
	end
end

-- Energy bars lie on the suggested ways up, from three sides, but not close to a platform
function TreePlan.addSnacks(_self, section, a: number)
	local every = Settings.snackEveryMetres * Settings.studsPerMetre
	for side = 0, 2 do
		local at: any = nil
		for _, p in section.points do -- the closest hold to start from
			if p.h < section.from + 7.5 and p.toGo < math.huge and (not at or math.abs(turn(p.a, a + side * TAU / 3)) < math.abs(turn(at.a, a + side * TAU / 3))) then at = p end
		end
		local nextH = section.from + every
		while at and at.kind ~= "hatch" do
			if at.h >= nextH and at.h < section.to - 3 and (at.kind == "small" or at.kind == "big") then
				at.snack = true
				nextH = at.h + every
			end
			local options = {}
			for _, p in section.points do
				if p ~= at and p.toGo < at.toGo and canReach(at, p) then table.insert(options, p) end
			end
			at = TreePlan.suggest(nil, at, options)
		end
	end
end

function TreePlan.stepCost(from, to): number
	-- A short step costs as much as a long one, but a bit of distance keeps the way smooth
	return (if TreePlan.isDyno(from, to) then Settings.dynoCost else Settings.reachCost) + distance(from, to) * 0.1
end

-- Forgets the sections that are far below. Returns them, so that their models can go too
function TreePlan.forgetBelow(self, h: number)
	local gone = {}
	while #self.sections > 1 and self.sections[1].to < h do
		table.insert(gone, table.remove(self.sections, 1))
	end
	return gone
end

-- The platform (or the ground) you would stand on at this height
function TreePlan.deckBelow(self, h: number)
	local best = self.ground
	for _, s in self.sections do
		if s.deck.h <= h and s.deck.h > best.h then best = s.deck end
	end
	return best
end

-- Every hold you can get to from here. Platforms are in the way, except through their hatches
function TreePlan.reachable(self, from)
	local found = {}
	for _, s in self.sections do
		if from.h < s.to + 0.5 and (if from.floor then from.h > s.from and from.h < s.to else from.section == s) then
			for _, p in s.points do
				if p ~= from and canReach(from, p) then table.insert(found, p) end
			end
		end
	end
	return found
end

-- The best next hold
function TreePlan.suggest(_self, from, options)
	local best, bestCost = nil, math.huge
	for _, p in options do
		local cost = p.toGo + TreePlan.stepCost(from, p)
		if cost < bestCost then best, bestCost = p, cost end
	end
	return best
end

return TreePlan

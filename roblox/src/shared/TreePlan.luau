-- Decides where the holds, platforms, ledges, coins and branches of a map are. Nothing is drawn here.
-- The same seed always gives the same map, so the server and every player have the same one.
--
-- Places use an angle around the wall (a) and a height in studs (h).

local Settings = require(script.Parent.Settings)

local TAU = math.pi * 2

local TreePlan = {}
TreePlan.__index = TreePlan

-- How close the end of the aim line has to be
local TARGET = { small = 0.45, big = 0.6, branch = 0.6, vine = 0.45, hatch = 0.72 }
-- How far from the wall your hand is
TreePlan.OUT = { small = 0.55, big = 0.75, branch = 2, vine = 0.5, hatch = 1.5 }

-- The same for one hold: the rock under a goat sticks out more
function TreePlan.outOf(p): number return if p.rock then 1.1 else TreePlan.OUT[p.kind] end

-- The difference between two angles, the short way around
function TreePlan.turn(a: number, b: number): number
	return (b - a + math.pi) % TAU - math.pi
end
local turn = TreePlan.turn

-- How far apart two places are on the wall
function TreePlan.distance(self, p, q): number
	local x, y = turn(p.a, q.a) * self.map.radius, q.h - p.h
	return math.sqrt(x * x + y * y)
end

function TreePlan.isDyno(self, from, to): boolean
	return self:distance(from, to) > Settings.reachDistance
end

-- "from" is a hold, or a place on a platform: { a, h, floor = true }. "more" is how much further dynos go with strength
function TreePlan.canReach(self, from, to, more: number?): boolean
	if math.abs(to.h - from.h) > 12 then return false end
	local d = self:distance(from, to)
	if from.floor then
		return d <= Settings.reachDistance and to.h > from.h - 1 and to.kind ~= "hatch"
	end
	if d < 0.3 then return false end
	return d <= (if to.kind == "big" or to.kind == "branch" then Settings.bigDynoDistance + (more or 0) else Settings.dynoDistance)
end

-- How much harder moves are here: 1 at the ground. On El Capitan the grade of the pitch says it, and not the height
function TreePlan.moveCost(self, at): number
	if self.map.pitches then return 1 + (at.section and at.section.hard or 0) * Settings.capCost end
	return 1 + (at.h / Settings.studsPerMetre / Settings.hardMetres) * Settings.heightCost
end
-- How much longer or shorter the time on a hold is
function TreePlan.holdTime(self, at): number
	if self.map.pitches then return 1 + (Settings.capHoldLeast - 1) * (at.section and at.section.hard or 0) end
	return 1 / (1 + at.h / Settings.studsPerMetre / Settings.timeShrinkMetres)
end

-- The vine that winds around the tree or the cliff
function TreePlan.vineAngle(self, h: number): number
	return (h * 0.1 + math.sin(h * 0.3) * 0.3) * 10 / self.map.radius + 0.75
end

function TreePlan.new(seed: number, map)
	local ground = { h = 0, ground = true, hatches = {} }
	return setmetatable({
		map = map,
		random = Random.new(seed),
		sections = {},
		count = 0,
		top = 0, -- it is planned up to here
		last = { deck = ground, a = 0 },
		ground = ground,
		steps = if map.pitches then TreePlan.splitPitches(map.pitches) else nil,
	}, TreePlan)
end

-- El Capitan has long pitches, with a little ledge to rest on about every 15 metres
function TreePlan.splitPitches(pitches)
	local steps, from = {}, 0
	for n, pitch in pitches do
		local parts = math.max(1, math.floor((pitch[2] - from) / 16 + 0.5))
		for i = 1, parts do
			table.insert(steps, { name = pitch[1], hard = pitch[3], first = i == 1, to = (from + (pitch[2] - from) * i / parts) * Settings.studsPerMetre, top = n == #pitches and i == parts })
		end
		from = pitch[2]
	end
	return steps
end

-- The gaps in a platform that goes all the way around: how wide (half, in studs at the wall) and how deep they are
TreePlan.GAP, TreePlan.GAP_DEEP = 1.85, 3.9

-- The closest angle to this one where you can stand on the deck: not past the end of a ledge, and not in a gap
function TreePlan.footing(self, deck, a: number): number
	local R = self.map.radius
	if deck.half then
		local most = deck.half - 1 / R
		return deck.a + math.clamp(turn(deck.a, a), -most, most)
	end
	for _, hatch in deck.hatches do
		local off = turn(hatch.come, a)
		if math.abs(off) < 3.6 / R then return hatch.come + (if off < 0 then -3.6 else 3.6) / R end
	end
	return a
end

-- Is this angle on the deck? Platforms go all the way around, and ledges have two ends
function TreePlan.onDeck(deck, a: number, extra: number?): boolean
	return not deck.half or deck.top or math.abs(turn(deck.a, a)) < deck.half + (extra or 0)
end

-- Plans one section, from the last platform up to the next one. First comes a route that can always be climbed,
-- and then holds and a vine all around it. This takes a while, so it calls pause() now and then, where the game can go on
-- with the next frame.
function TreePlan.addSection(self, pause: (() -> ())?)
	local rest = pause or function() end
	local random, map = self.random, self.map
	local R = map.radius
	local function between(lo, hi) return random:NextNumber(lo, hi) end
	local function side() return if random:NextNumber() < 0.5 then -1 else 1 end
	local from = self.last
	local base = from.deck.h
	self.count += 1
	local step = self.steps and self.steps[self.count]
	local section = { index = self.count, from = base, points = {}, coins = {}, branches = {}, vine = {}, decks = {}, hard = step and step.hard, name = step and step.name, first = step and step.first }
	local points, coins = section.points, section.coins

	local function addHold(kind, a, h)
		if map.practice and kind == "small" then kind = "big" end -- easy ones
		local p = { kind = kind, a = a % TAU, h = h, r = TARGET[kind], look = random:NextInteger(1, 1e6), section = section }
		table.insert(points, p)
		return p
	end
	local function addCoin(a, h, out)
		if map.coins then table.insert(coins, { a = a % TAU, h = h, out = out, id = section.index * 1000 + #coins + 1 }) end
	end

	local metres = base / Settings.studsPerMetre
	local hard = math.clamp(metres / Settings.hardMetres, 0, 1)
	local nextH = if step then step.to else base + (Settings.platformGapStart + (Settings.platformGapEnd - Settings.platformGapStart) * hard) * Settings.studsPerMetre

	if map.gaps then nextH = base + map.gaps[self.count] end

	-- The route
	local start = from.a
	local cur: any = { a = start, h = base + Settings.handsAboveFloor, floor = true }
	local bare = {} -- dynos: no other holds beside them
	local dynosLeft = if step then (if step.hard > 0.7 then 2 elseif step.hard > 0.2 then 1 else 0) else 99
	while cur.h < nextH - 1.7 do
		local m = cur.h / Settings.studsPerMetre
		local dynoChance = if step then 0.35 elseif m < 12 then 0 else math.clamp(0.14 + m / 900, 0, 0.44)
		-- El Capitan has one side: the route comes back towards the middle
		local drift = if step then math.clamp(-turn(0, cur.a) * R / 12, -1, 1) else 0
		local before = cur
		if not cur.floor and cur.kind ~= "branch" and dynosLeft > 0 and nextH - 1.7 - cur.h > 6 and random:NextNumber() < dynoChance then
			dynosLeft -= 1
			if map.branches and random:NextNumber() < 0.5 then
				cur = addHold("branch", cur.a + side() * between(1.6, 2.4) / R, cur.h + between(2.8, 3.6))
			else
				cur = addHold("big", cur.a + (between(-1.5, 1.5) + drift) / R, cur.h + between(3.9, 4.6))
			end
			table.insert(bare, { a = before.a + turn(before.a, cur.a) / 2, h = (before.h + cur.h) / 2 })
			for _, t in { 0.35, 0.6, 0.85 } do
				addCoin(before.a + turn(before.a, cur.a) * t, before.h + (cur.h - before.h) * t, 2)
			end
		else
			cur = addHold(if random:NextNumber() < 0.26 then "big" else "small", cur.a + math.clamp(between(-1.5, 1.5) + drift, -1.6, 1.6) / R, cur.h + (if map.practice then between(1.2, 1.5) else between(1.5, 2.3)))
			if random:NextNumber() < 0.34 then addCoin(cur.a, cur.h + 0.9, 1.3) end
		end
	end

	-- The next place to rest. Platforms go all the way around, and you climb up through a hatch. Ledges are shorter, and
	-- you climb up beside one of their ends
	local deckH = if step then math.max(step.to, cur.h + 1.2) else cur.h + 1.7
	if step and deckH - cur.h > 2.6 then
		cur = addHold("big", cur.a, deckH - 1.7)
	end
	section.to = deckH
	local mainDeck
	local function addHatch(deck, a, stand)
		local hatch = addHold("hatch", a, deckH)
		hatch.deck, hatch.stand = deck, stand % TAU
		table.insert(deck.hatches, hatch)
		return hatch
	end
	if map.ledges then
		local count = if step then 1 else 5
		for i = 0, count - 1 do
			local s = side()
			local a = if i == 0 then cur.a else cur.a + i * TAU / count + between(-0.06, 0.06)
			local top = step and step.top
			local igloo = map.cold and i % 2 == 0
			local half = (if top then 9 elseif step then between(2.6, 4.2) elseif igloo then between(6, 7.5) else between(4.5, 6.5)) / R
			-- The climber comes up just beside the end of the ledge
			local deck = { h = deckH, hatches = {}, index = section.index * 10 + i, a = a + s * (half + 1.3 / R), half = half, top = top }
			if igloo then deck.igloo = true end
			table.insert(section.decks, deck)
			-- The hand goes on the end of the ledge, and the body comes up beside it
			addHatch(deck, a + s * 1.6 / R, a + s * 3.4 / R).come = a
			if i > 0 then addHold("small", a, deckH - 1.7) end
			mainDeck = mainDeck or deck
			if i > 0 or not step then addCoin(deck.a, deckH + 3, 3) end
		end
	else
		mainDeck = { h = deckH, hatches = {}, index = section.index * 10 }
		table.insert(section.decks, mainDeck)
		-- There is a gap in the platform. The hand goes on its edge, and you stand up beside it
		local function addGap(a)
			local s = side()
			local hatch = addHatch(mainDeck, a + s * 2.1 / R, a + s * 4.2 / R)
			hatch.come = a
		end
		addGap(cur.a)
		for i = 1, 4 do
			local a = cur.a + i * TAU / 5 + between(-0.1, 0.1)
			addGap(a)
			addHold("small", a, deckH - 1.7)
		end
		for i = 0, 4 do addCoin(cur.a + (i + 0.5) * TAU / 5, deckH + 3, 3.5) end
	end

	-- Is there room for a hold here? Not where somebody stands, and not inside a platform
	local earlier = self.sections[#self.sections]
	local function inDeck(decks, a, h)
		for _, deck in decks do
			if h > deck.h - 1.2 and h < deck.h + 4.6 and TreePlan.onDeck(deck, a, 1 / R) then return true end
		end
		return false
	end
	local function free(a, h, space)
		if h < base + (if base == 0 then 4.6 else 0.6) or h > deckH - 0.6 then return false end
		if inDeck(section.decks, a, h) or earlier and inDeck(earlier.decks, a, h) then return false end
		local here = { a = a, h = h }
		for _, p in points do
			if math.abs(p.h - h) < space and p.kind ~= "hatch" and self:distance(p, here) < space then return false end
		end
		if earlier and h < base + 3 then
			for _, p in earlier.points do
				if self:distance(p, here) < space then return false end
			end
		end
		for _, b in bare do
			if self:distance(b, here) < 1.9 then return false end
		end
		for _, b in section.branches do
			if math.abs(turn(b.a, a)) * R < 2.2 and h > b.h - 1.8 and h < b.h + 3.8 then return false end
		end
		return true
	end

	if map.branches then
		-- Branches just for looks, away from the route
		local h = base + (if base == 0 then 13 else 9)
		while h < deckH - 4 do
			local near = points[1]
			for _, p in points do
				if math.abs(p.h - h) < math.abs(near.h - h) then near = p end
			end
			local a = near.a + side() * between(1.45, 2.7)
			if free(a, h, 3.4) then
				table.insert(section.branches, { a = a % TAU, h = h, length = between(9, 15), rise = between(1.5, 4.5), thick = between(1.3, 2), look = random:NextInteger(1, 1e6) })
			end
			h += between(5, 9)
		end
	end

	if map.vine then
		local h = base + 0.5
		while h < deckH do
			local a = self:vineAngle(h)
			local hidden = inDeck(section.decks, a, h) or earlier ~= nil and inDeck(earlier.decks, a, h)
			table.insert(section.vine, { a = a, h = h, hidden = map.ledges and hidden })
			if free(a, h, 1.2) then addHold("vine", a, h) end
			h += 1.5
		end
	end

	-- Holds all the way around. El Capitan has only the route
	if not step then
		local seedA, seedB = between(0, 6), between(0, 6)
		for try = 1, math.floor(90 * R) do
			if try % 10 == 0 then rest() end
			local a, up = between(0, TAU), between(base + 0.6, deckH - 0.6)
			local thin = math.sin(a * 2 + up * 0.13 + seedA) + math.sin(a * 3 - up * 0.3 + seedB) > 0.9 -- some sides have fewer
			if free(a, up, if thin then 2.3 elseif R > 12 then 1.75 else 1.7) then
				addHold(if random:NextNumber() < 0.2 then "big" else "small", a, up)
				if random:NextNumber() < 0.07 then addCoin(a, up + 0.9, 1.3) end
			end
		end
	end

	-- Goats stand on some holds
	if map.goats and base + 20 > Settings.goatsFromMetres * Settings.studsPerMetre then
		local left = 7
		for try = 1, 60 do
			local p = points[random:NextInteger(1, #points)]
			if left > 0 and p.kind == "small" and p.h > Settings.goatsFromMetres * Settings.studsPerMetre and p.h > base + 7 and p.h < deckH - 4 and not p.goat then
				local clear = true
				for _, q in points do
					if q.goat and self:distance(p, q) < 9 then clear = false end
				end
				if clear then
					p.goat, p.rock = true, true
					left -= 1
				end
			end
		end
	end

	table.sort(points, function(p, q) return p.h < q.h end)
	self:findWays(section, rest)
	self:addSnacks(section, cur.a)
	-- The route goes on above the place where you stand up
	self.last = { deck = mainDeck, a = mainDeck.hatches[1].stand }
	self.top = if step and step.top or map.gaps and not map.gaps[self.count + 1] then math.huge else deckH
	table.insert(self.sections, section)
	return section
end

-- Gives each hold "toGo": the strength it takes to get to a place to rest from there. The game uses it to suggest the
-- next hold, so that the suggestions always lead up.
function TreePlan.findWays(self, section, rest: () -> ())
	local points = section.points
	for _, p in points do
		-- On the snowy mountain the suggestions lead to an igloo
		p.toGo = if p.kind == "hatch" then (if self.map.cold and not p.deck.igloo then 20 else 0) else math.huge
	end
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
			if math.abs(q.h - p.h) <= Settings.bigDynoDistance and self:canReach(q, p) then
				q.toGo = math.min(q.toGo, p.toGo + self:stepCost(q, p))
			end
		end
	end
end

-- Energy bars lie on the suggested ways up, from a few sides, but not close to a platform
function TreePlan.addSnacks(self, section, a: number)
	local every = Settings.snackEveryMetres * Settings.studsPerMetre
	local sides = if self.map.ledges then 5 else 3
	for side = 0, if self.map.pitches then 0 else sides - 1 do
		local at: any = nil
		for _, p in section.points do -- the closest hold to start from
			if p.h > section.from + 4.6 and p.h < section.from + 7.5 and p.toGo < math.huge and (not at or math.abs(turn(p.a, a + side * TAU / sides)) < math.abs(turn(at.a, a + side * TAU / sides))) then at = p end
		end
		local nextH = section.from + every
		while at and at.kind ~= "hatch" do
			if at.h >= nextH and at.h < section.to - 3 and (at.kind == "small" or at.kind == "big") and not at.goat then
				at.snack = true
				nextH = at.h + every
			end
			local options = {}
			for _, p in section.points do
				if p ~= at and p.toGo < at.toGo and self:canReach(at, p) then table.insert(options, p) end
			end
			at = self:suggest(at, options)
		end
	end
end

function TreePlan.stepCost(self, from, to): number
	-- A short step costs as much as a long one, but a bit of distance keeps the way smooth. Nobody wants to go to a goat
	return (if self:isDyno(from, to) then Settings.dynoCost else Settings.reachCost) + self:distance(from, to) * 0.1 + (if to.goat then 30 else 0)
end

-- Forgets the sections that are far below. Returns them, so that their models can go too
function TreePlan.forgetBelow(self, h: number)
	local gone = {}
	while #self.sections > 1 and self.sections[1].to < h do
		table.insert(gone, table.remove(self.sections, 1))
	end
	return gone
end

-- What you would stand on at this height and angle: a platform, a ledge, or the ground
function TreePlan.deckBelow(self, h: number, a: number)
	local best = self.ground
	for _, s in self.sections do
		for _, deck in s.decks do
			if deck.h <= h and deck.h > best.h and TreePlan.onDeck(deck, a, 0.3 / self.map.radius) then best = deck end
		end
	end
	return best
end

-- Every hold you can get to from here. Platforms are in the way, except through their hatches
function TreePlan.reachable(self, from, more: number?)
	local found = {}
	for _, s in self.sections do
		if from.h > s.from - 8 and from.h < s.to + 8 then
			for _, p in s.points do
				if p ~= from and self:canReach(from, p, more) and not self:blocked(from, p) then table.insert(found, p) end
			end
		end
	end
	return found
end

-- Is there a platform or a ledge between two holds?
function TreePlan.blocked(self, from, to): boolean
	local low, high = math.min(from.h, to.h), math.max(from.h, to.h)
	for _, s in self.sections do
		if s.to > low and s.to < high then
			for _, deck in s.decks do
				if TreePlan.onDeck(deck, from.a) or TreePlan.onDeck(deck, to.a) then return true end
			end
		end
	end
	return false
end

-- The best next hold. It stays in the same section, because every section leads to its own places to rest
function TreePlan.suggest(self, from, options)
	local best, bestCost = nil, math.huge
	for _, p in options do
		local cost = p.toGo + self:stepCost(from, p)
		if from.section and p.section ~= from.section then cost += 60 end
		if cost < bestCost then best, bestCost = p, cost end
	end
	return best
end

return TreePlan

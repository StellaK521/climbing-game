-- The tutorial: a card that shows one thing at a time. It is the same as the one in the browser game. What happens on the
-- wall is in the climb script: this has the steps, the words and the card.

local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")

local rgb = Color3.fromRGB
local FONT = Enum.Font.FredokaOne
local BROWN, CREAM, GREEN = rgb(74, 46, 28), rgb(252, 244, 228), rgb(94, 158, 62)
local touch = UserInputService.TouchEnabled

local press = if touch then "Press the round button" else "Press SPACE"
local STEPS = {
	{ id = "choose", words = "You can't fall here, so take your time. The white ring is your next hold. " .. (if touch then "Tap a hold to pick another one." else "Press W to pick another one.") },
	{ id = "aim", words = press .. " and keep it pressed. A line swings over the hold. When it turns green, let go!" },
	{ id = "again", words = "You did it! Now grab two more holds the same way. " .. (if touch then "Tap a hold in any direction to pick it." else "W A S D pick a hold in any direction.") },
	{ id = "time", words = "The ring around your hand is your time on a hold. In a real climb you fall when it is empty. Grab the next hold." },
	{ id = "strength", words = "Every move uses strength, the bar at the bottom. Climb up to the blue platform to rest. The white ring shows the way." },
	{ id = "rest", words = "You climbed up through the gap! Your strength comes back here. You can walk around the tower while you rest." },
	{ id = "dyno", words = "Orange is too far to reach, so you jump: a dyno! It works the same way: keep it pressed, and let go on green." },
	{ id = "end", words = "You can climb! On the maps the line is faster, and a miss makes you fall. Now pick a doorway and have fun!" },
}

local Tutorial = { step = nil :: string?, grabs = 0, misses = 0, since = 0 }
local at = 0

local function make(class, parent, props, corner: number?)
	local item = Instance.new(class)
	for name, value in props do item[name] = value end
	if corner then
		local round = Instance.new("UICorner")
		round.CornerRadius = UDim.new(0, corner)
		round.Parent = item
	end
	item.Parent = parent
	return item
end
local gui = make("ScreenGui", Players.LocalPlayer:WaitForChild("PlayerGui"), { Name = "Tutorial", ResetOnSpawn = false, Enabled = false, DisplayOrder = 3 })
local card = make("Frame", gui, { Size = UDim2.new(0.36, 0, 0, 236), Position = UDim2.new(0, 20, 0.5, 0), AnchorPoint = Vector2.new(0, 0.5), BackgroundColor3 = CREAM, BorderSizePixel = 0 }, 18)
make("UISizeConstraint", card, { MinSize = Vector2.new(230, 0), MaxSize = Vector2.new(340, 400) })
make("UIStroke", card, { Thickness = 4, Color = BROWN })
local function label(props)
	props.BackgroundTransparency, props.Font, props.TextWrapped = 1, FONT, true
	return make("TextLabel", card, props)
end
local words = label({ Size = UDim2.new(1, -32, 0, 122), Position = UDim2.fromOffset(16, 34), TextColor3 = BROWN, TextScaled = true, Text = "" })
make("UITextSizeConstraint", words, { MaxTextSize = 21 })
local oops = label({ Size = UDim2.new(1, -32, 0, 34), Position = UDim2.fromOffset(16, 156), TextColor3 = rgb(200, 60, 40), TextScaled = true, Text = "" })
make("UITextSizeConstraint", oops, { MaxTextSize = 17 })
Tutorial.skip = make("TextButton", card, { Size = UDim2.new(1, -32, 0, 34), Position = UDim2.new(0, 16, 1, -42), BackgroundColor3 = rgb(168, 156, 142), BorderSizePixel = 0, Font = FONT, TextSize = 18, TextColor3 = rgb(255, 255, 255), Text = "Skip tutorial" }, 10)
local dots = {}
for i = 1, #STEPS do
	dots[i] = make("Frame", card, { Size = UDim2.fromOffset(10, 10), Position = UDim2.new(0.5, (i - (#STEPS + 1) / 2) * 18 - 5, 0, 14), BorderSizePixel = 0, BackgroundColor3 = BROWN }, 5)
end

local function show()
	local step = STEPS[at]
	Tutorial.step, Tutorial.since, Tutorial.grabs, Tutorial.misses = step.id, 0, 0, 0
	words.Text, oops.Text = step.words, ""
	for i, dot in dots do
		dot.BackgroundColor3 = if i <= at then GREEN else rgb(214, 198, 174)
	end
	Tutorial.skip.Text = if step.id == "end" then "Back to the lobby" else "Skip tutorial"
end

function Tutorial.start()
	at, gui.Enabled = 1, true
	show()
end
function Tutorial.stop() Tutorial.step, gui.Enabled = nil, false end

-- To this step, if it comes later than the one that shows now
function Tutorial.go(id: string)
	for i, step in STEPS do
		if step.id == id and i > at and Tutorial.step then
			at = i
			show()
		end
	end
end

-- Only easy holds before the dyno, and then only dynos
function Tutorial.allows(dyno: boolean): boolean return dyno == (Tutorial.step == "dyno") or Tutorial.step == "end" end

function Tutorial.grabbed(dyno: boolean)
	Tutorial.grabs += 1
	oops.Text, Tutorial.misses = "", 0
	local step = Tutorial.step
	if step == "choose" or step == "aim" then Tutorial.go("again")
	elseif step == "again" and Tutorial.grabs >= 2 then Tutorial.go("time")
	elseif step == "time" then Tutorial.go("strength")
	elseif step == "dyno" and dyno then Tutorial.go("end") end
end

-- why: "quick" is before the line was there, "early" and "late" are beside the hold
function Tutorial.missed(why: string)
	if why ~= "quick" then Tutorial.misses += 1 end
	oops.Text = if why == "quick" then (if touch then "Too early! Keep the button pressed until it says LET GO." else "Too early! Keep SPACE pressed until it says LET GO.")
		elseif why == "early" then "Too early! Wait until it says LET GO."
		else "Just too late! Let go as soon as it is green. The line is slower now."
end

-- How fast the line goes here. It is slower where it is green, and after each miss
function Tutorial.speed(green: boolean): number
	return 0.45 * (if green then 0.35 else 1) * math.max(0.5, 0.8 ^ Tutorial.misses)
end

return Tutorial

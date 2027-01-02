-- Everything on the screen: height, coins, strength, the rings around holds, the aim line and the big button for phones.

local Players = game:GetService("Players")
local Settings = require(game:GetService("ReplicatedStorage").Shared.Settings)

local rgb = Color3.fromRGB
local FONT = Enum.Font.FredokaOne
local WHITE, GREEN, ORANGE, RED = rgb(255, 250, 235), rgb(92, 225, 90), rgb(255, 165, 50), rgb(255, 75, 48)

local gui = Instance.new("ScreenGui")
gui.Name = "ClimbHud"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true -- so that places on the screen match the camera
gui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")

local function make(class, parent, props)
	local item = Instance.new(class)
	for name, value in props do item[name] = value end
	item.Parent = parent
	return item
end
local function label(props)
	props.BackgroundTransparency = 1
	props.Font = FONT
	props.TextColor3 = props.TextColor3 or WHITE
	local item = make("TextLabel", gui, props)
	make("UIStroke", item, { Thickness = 2.5, Color = rgb(52, 32, 18) })
	return item
end
local function circle(size, props)
	local item = make("Frame", gui, { Size = UDim2.fromOffset(size, size), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1, Visible = false })
	make("UICorner", item, { CornerRadius = UDim.new(1, 0) })
	for name, value in props or {} do item[name] = value end
	return item
end
local function ring(size, thick)
	local item = circle(size)
	return { frame = item, stroke = make("UIStroke", item, { Thickness = thick, Color = WHITE }) }
end

local Hud = {}

local height = label({ Size = UDim2.fromOffset(260, 54), Position = UDim2.new(0.5, -130, 0, 48), TextSize = 50, Text = "0 m" })
local coins = label({ Size = UDim2.fromOffset(200, 30), Position = UDim2.new(0.5, -100, 0, 104), TextSize = 24, TextColor3 = rgb(255, 214, 70), Text = "" })
local message = label({ Size = UDim2.new(1, -40, 0, 50), Position = UDim2.new(0, 20, 0.24, 0), TextSize = 40, Text = "", Visible = false })
local help = label({ Size = UDim2.new(1, -40, 0, 48), Position = UDim2.new(0, 20, 1, -128), TextSize = 22, TextWrapped = true, Text = "" })

local bar = make("Frame", gui, { Size = UDim2.fromOffset(280, 22), AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -36), BackgroundColor3 = rgb(52, 32, 18), BackgroundTransparency = 0.25, BorderSizePixel = 0 })
make("UICorner", bar, { CornerRadius = UDim.new(1, 0) })
local fill = make("Frame", bar, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = GREEN, BorderSizePixel = 0 })
make("UICorner", fill, { CornerRadius = UDim.new(1, 0) })
make("TextLabel", bar, { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Font = FONT, TextSize = 15, TextColor3 = WHITE, Text = "STRENGTH" })

-- Warmth, only on the snowy mountain
local cold = bar:Clone()
cold.Position = UDim2.new(0.5, 0, 1, -64)
cold.Visible = false
cold.Parent = gui
local coldFill, coldText = cold:FindFirstChildOfClass("Frame"), cold:FindFirstChildOfClass("TextLabel")
coldFill.BackgroundColor3 = rgb(255, 150, 60)
coldText.Text = "WARMTH"

local sides = {}
for i, turn in { 0, 180 } do
	sides[i] = make("Frame", gui, { Size = UDim2.fromScale(0.16, 1), Position = UDim2.fromScale(if i == 1 then 0 else 0.84, 0), BackgroundColor3 = RED, BorderSizePixel = 0, ZIndex = 0, Visible = false })
	make("UIGradient", sides[i], { Rotation = turn, Transparency = NumberSequence.new(0.35, 1) })
end

-- The big button, only with a touch screen
Hud.button = make("TextButton", gui, {
	Size = UDim2.fromOffset(112, 112), AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -28, 1, -150), Text = "HOLD\nTO AIM", Font = FONT, TextSize = 21,
	TextColor3 = WHITE, BackgroundColor3 = rgb(94, 148, 58), AutoButtonColor = false, Visible = false,
})
make("UICorner", Hud.button, { CornerRadius = UDim.new(1, 0) })
make("UIStroke", Hud.button, { Thickness = 4, Color = rgb(52, 32, 18), ApplyStrokeMode = Enum.ApplyStrokeMode.Border })

-- Small buttons at the top: back to the lobby, and the shop
local function topButton(text, colour)
	local button = make("TextButton", gui, { Size = UDim2.fromOffset(120, 42), AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -20, 0, 64), Text = text, Font = FONT, TextSize = 22, TextColor3 = WHITE, BackgroundColor3 = colour, Visible = false })
	make("UICorner", button, { CornerRadius = UDim.new(0, 12) })
	make("UIStroke", button, { Thickness = 3, Color = rgb(52, 32, 18), ApplyStrokeMode = Enum.ApplyStrokeMode.Border })
	return button
end
Hud.lobby = topButton("LOBBY", rgb(94, 148, 58))
Hud.shop = topButton("SHOP", rgb(226, 142, 40))
Hud.tutorial = topButton("TUTORIAL", rgb(60, 130, 214))
Hud.tutorial.Position = UDim2.new(1, -20, 0, 118)

-- The goat bar: an arrow goes from side to side, and has to be stopped on the red
local duel = make("Frame", gui, { Size = UDim2.fromOffset(340, 34), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.36), BackgroundColor3 = rgb(250, 244, 230), BorderSizePixel = 0, Visible = false })
make("UICorner", duel, { CornerRadius = UDim.new(0, 10) })
make("UIStroke", duel, { Thickness = 4, Color = rgb(52, 32, 18) })
local duelRed = make("Frame", duel, { Size = UDim2.fromScale(Settings.goatRed, 1), AnchorPoint = Vector2.new(0.5, 0), BackgroundColor3 = rgb(230, 50, 40), BorderSizePixel = 0 })
local duelArrow = make("TextLabel", duel, { Size = UDim2.fromOffset(40, 40), AnchorPoint = Vector2.new(0.5, 1), BackgroundTransparency = 1, Font = FONT, Text = "\u{25BC}", TextSize = 38, TextColor3 = WHITE })
make("UIStroke", duelArrow, { Thickness = 2.5, Color = rgb(52, 32, 18) })

-- The ring to click when a seagull comes
Hud.gull = make("TextButton", gui, { Size = UDim2.fromOffset(120, 120), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1, Text = "CLICK!", Font = FONT, TextSize = 24, TextColor3 = WHITE, Visible = false })
make("UICorner", Hud.gull, { CornerRadius = UDim.new(1, 0) })
make("UIStroke", Hud.gull, { Thickness = 6, Color = RED, ApplyStrokeMode = Enum.ApplyStrokeMode.Border })

local options = {}
for i = 1, 24 do options[i] = ring(22, 2) end
local target = ring(50, 4)
local grip = ring(60, 5)
local dots = {}
for i = 1, 12 do dots[i] = circle(8, { BackgroundColor3 = WHITE, BackgroundTransparency = 0 }) end
local tip = circle(18, { BackgroundColor3 = WHITE, BackgroundTransparency = 0 })

-- Where a place in the world is on the screen, and how many pixels a stud is there. Nothing if it is behind the camera
local function onScreen(place: Vector3): (Vector2?, number)
	local camera = workspace.CurrentCamera
	local spot = camera:WorldToViewportPoint(place)
	if spot.Z <= 0.1 then return nil, 0 end
	return Vector2.new(spot.X, spot.Y), camera.ViewportSize.Y / (2 * spot.Z * math.tan(math.rad(camera.FieldOfView / 2)))
end
Hud.onScreen = onScreen

local function put(frame, place: Vector3?, studs: number?)
	local spot, scale
	if place then spot, scale = onScreen(place) end
	frame.Visible = spot ~= nil
	if not spot then return end
	frame.Position = UDim2.fromOffset(spot.X, spot.Y)
	if studs then
		local size = math.max(studs * scale * 2, 10)
		frame.Size = UDim2.fromOffset(size, size)
	end
end

-- metres: nil in the lobby, where there is nothing to climb
function Hud.numbers(metres: number?, best: number?, coinCount: number, strength: number)
	height.Visible, bar.Visible = metres ~= nil, metres ~= nil
	height.Text = (metres or 0) .. " m"
	coins.Text = "Coins " .. coinCount .. (if best then "   Best " .. best .. " m" else "")
	fill.Size = UDim2.fromScale(strength, 1)
	fill.BackgroundColor3 = if strength > 0.5 then GREEN elseif strength > 0.25 then ORANGE else RED
end

function Hud.danger(on: boolean, freezing: boolean?)
	for _, side in sides do
		side.Visible = on or freezing == true
		side.BackgroundColor3 = if on then RED else rgb(90, 180, 255)
	end
end

-- How warm you are, from 0 to 1, or nil where it is not cold
function Hud.warmth(warm: number?)
	cold.Visible = warm ~= nil
	coldFill.Size = UDim2.fromScale(math.clamp(warm or 0, 0, 1), 1)
	coldFill.BackgroundColor3 = if (warm or 0) > 0.35 then rgb(255, 150, 60) else rgb(90, 180, 255)
end

-- arrow and red: places on the bar, from 0 to 1. Nothing hides it
function Hud.duel(arrow: number?, red: number?)
	duel.Visible = arrow ~= nil
	if not arrow then return end
	duelArrow.Position = UDim2.fromScale(arrow, -0.05)
	duelRed.Position = UDim2.fromScale(red or 0.5, 0)
end

-- The ring for the seagull gets smaller while it comes closer
function Hud.gullAt(place: Vector3?, left: number?)
	put(Hud.gull, place)
	local size = 84 + 90 * (left or 0)
	Hud.gull.Size = UDim2.fromOffset(size, size)
end

-- Black for a moment, while you go to another map
local curtain = make("Frame", gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = rgb(20, 14, 10), BackgroundTransparency = 1, BorderSizePixel = 0, ZIndex = 20 })
local dark = 0
Hud.dark = false
function Hud.step(dt: number)
	dark = math.clamp(dark + (if Hud.dark then dt else -dt) / 0.25, 0, 1)
	curtain.BackgroundTransparency = 1 - dark
end

function Hud.help(words: string) help.Text = words end

local messages = 0
function Hud.say(words: string, seconds: number)
	messages += 1
	local mine = messages
	message.Text = words
	message.Visible = true
	task.delay(seconds, function()
		if mine == messages then message.Visible = false end
	end)
end

-- list: { { place, dyno } }. Orange rings are dynos
function Hud.options(list)
	for i, r in options do
		local o = list[i]
		put(r.frame, o and o.place, 0.35)
		if o then r.stroke.Color = if o.dyno then ORANGE else WHITE end
	end
end

function Hud.target(place: Vector3?, studs: number?, dyno: boolean?, on: boolean?)
	put(target.frame, place, studs)
	target.stroke.Color = if on then GREEN elseif dyno then ORANGE else WHITE
	target.stroke.Thickness = if on then 7 else 4
end

-- The ring around your hand closes in while your time on the hold runs out
function Hud.grip(place: Vector3?, left: number)
	put(grip.frame, place, 0.45 + left * 1.05)
	grip.stroke.Color = if left > 0.5 then WHITE elseif left > 0.3 then ORANGE else RED
end

function Hud.line(from: Vector3?, to: Vector3?, on: boolean?)
	for i, dot in dots do
		put(dot, from and to and from:Lerp(to, i / (#dots + 1)))
		dot.BackgroundColor3 = if on then GREEN else WHITE
	end
	put(tip, to)
	tip.BackgroundColor3 = if on then GREEN else WHITE
end

-- An arrow that bounces over a hold, in the tutorial
local arrow = label({ Size = UDim2.fromOffset(60, 60), AnchorPoint = Vector2.new(0.5, 1), TextSize = 54, TextColor3 = rgb(255, 214, 70), Text = "\u{25BC}", Visible = false })
function Hud.arrow(place: Vector3?, now: number?)
	put(arrow, place)
	if place and arrow.Visible then arrow.Position += UDim2.fromOffset(0, -34 - math.abs(math.sin((now or 0) * 5)) * 16) end
end
-- What to do with the button while you aim: true is let go, false is keep holding, and nil is nothing
local order = label({ Size = UDim2.new(1, 0, 0, 60), Position = UDim2.fromScale(0, 0.17), TextSize = 50, Text = "", Visible = false })
function Hud.order(now: boolean?)
	order.Visible = now ~= nil
	order.Text = if now then "LET GO!" else "KEEP HOLDING"
	order.TextColor3 = if now then GREEN else WHITE
end

Hud.weak = Settings.weakWarning
return Hud

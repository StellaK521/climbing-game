-- The shop window. The server decides what you can buy: this only shows it, and asks.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Catalog = require(ReplicatedStorage.Shared.Catalog)
local Garment = require(ReplicatedStorage.Shared.Garment)
local Remotes = ReplicatedStorage.Remotes

local player = Players.LocalPlayer
local rgb = Color3.fromRGB
local FONT = Enum.Font.FredokaOne
local BROWN, CREAM, GREEN, ORANGE, GREY = rgb(74, 46, 28), rgb(252, 244, 228), rgb(94, 158, 62), rgb(226, 142, 40), rgb(168, 156, 142)

local Shop = { isOpen = false }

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

local gui = make("ScreenGui", player:WaitForChild("PlayerGui"), { Name = "Shop", ResetOnSpawn = false, Enabled = false, DisplayOrder = 5 })
-- On the right, so that you see yourself on the left
local window = make("Frame", gui, { Size = UDim2.new(0.56, 0, 1, -40), Position = UDim2.new(1, -16, 0, 20), AnchorPoint = Vector2.new(1, 0), BackgroundColor3 = CREAM, BorderSizePixel = 0 }, 18)
make("UISizeConstraint", window, { MaxSize = Vector2.new(720, 640) })
make("UIStroke", window, { Thickness = 4, Color = BROWN })
local function label(parent, props)
	props.BackgroundTransparency, props.Font, props.TextColor3 = 1, FONT, props.TextColor3 or BROWN
	return make("TextLabel", parent, props)
end
local function button(parent, props)
	props.Font, props.TextColor3, props.BorderSizePixel = FONT, props.TextColor3 or rgb(255, 255, 255), 0
	return make("TextButton", parent, props, 10)
end
label(window, { Size = UDim2.new(0, 160, 0, 40), Position = UDim2.fromOffset(18, 10), Text = "Shop", TextSize = 32, TextXAlignment = Enum.TextXAlignment.Left })
local coins = label(window, { Size = UDim2.new(1, -240, 0, 40), Position = UDim2.fromOffset(170, 10), Text = "", TextSize = 24, TextColor3 = ORANGE, TextXAlignment = Enum.TextXAlignment.Right })
local closeButton = button(window, { Size = UDim2.fromOffset(42, 42), Position = UDim2.new(1, -52, 0, 10), Text = "X", TextSize = 24, BackgroundColor3 = rgb(214, 74, 56) })
local words = label(window, { Size = UDim2.new(1, -36, 0, 26), Position = UDim2.new(0, 18, 1, -32), Text = "", TextSize = 19 })

local tabs = make("Frame", window, { Size = UDim2.new(1, -30, 0, 38), Position = UDim2.fromOffset(15, 58), BackgroundTransparency = 1 })
local list = make("ScrollingFrame", window, {
	Size = UDim2.new(1, -24, 1, -142), Position = UDim2.fromOffset(12, 104), BackgroundTransparency = 1, BorderSizePixel = 0,
	CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 8, ScrollBarImageColor3 = BROWN,
})
local grid = make("UIGridLayout", list, { CellSize = UDim2.new(0.333, -10, 0, 148), CellPadding = UDim2.fromOffset(10, 10), SortOrder = Enum.SortOrder.LayoutOrder })
make("UIPadding", list, { PaddingLeft = UDim.new(0, 4), PaddingTop = UDim.new(0, 4) })

local open = "upgrades"
local busy = false
local draw

local function ask(what: string, id: string)
	if busy then return end
	busy = true
	local sent, fine, text = pcall(function() return Remotes.Shop:InvokeServer(what, id) end)
	busy = false
	words.Text = if not sent then "That did not work. Try again" else (text or "")
	words.TextColor3 = if sent and fine then GREEN else rgb(200, 60, 40)
	draw()
end

local function card(order: number, name: string, colour: Color3, second: Color3?, text: string, action: string, actionColour: Color3, pressed, item: any)
	local box = make("Frame", list, { BackgroundColor3 = rgb(255, 252, 244), BorderSizePixel = 0, LayoutOrder = order, Name = "Card" }, 12)
	make("UIStroke", box, { Thickness = 2, Color = rgb(222, 204, 176) })
	local low = 0 -- how much further down the words are
	if item then
		-- A picture of it
		low = 64
		Garment.picture(make("ViewportFrame", box, { Size = UDim2.new(1, -20, 0, 98), Position = UDim2.fromOffset(10, 8), BackgroundColor3 = rgb(236, 226, 208), BorderSizePixel = 0 }, 8), item)
	end
	local swatch = if item then nil else make("Frame", box, { Size = UDim2.new(1, -20, 0, 34), Position = UDim2.fromOffset(10, 10), BackgroundColor3 = colour, BorderSizePixel = 0 }, 8)
	if swatch then make("UIStroke", swatch, { Thickness = 1.5, Color = rgb(222, 204, 176) }) end
	if swatch and second then make("Frame", swatch, { Size = UDim2.fromScale(0.3, 1), Position = UDim2.fromScale(0.7, 0), BackgroundColor3 = second, BorderSizePixel = 0 }, 8) end
	label(box, { Size = UDim2.new(1, -12, 0, if text == "" then 50 else 22), Position = UDim2.fromOffset(6, 46 + low), Text = name, TextSize = 17, TextWrapped = true })
	if text ~= "" then label(box, { Size = UDim2.new(1, -16, 1, -112 - low), Position = UDim2.fromOffset(8, 68 + low), Text = text, TextSize = 15, TextWrapped = true, TextColor3 = GREY }) end
	local buy = button(box, { Size = UDim2.new(1, -20, 0, 34), Position = UDim2.new(0, 10, 1, -42), Text = action, TextSize = 18, BackgroundColor3 = actionColour })
	if pressed then buy.Activated:Connect(pressed) end
end

local tabButtons = {}
function draw()
	local stats = player:FindFirstChild("leaderstats")
	local have = if stats then stats.Coins.Value else 0
	coins.Text = have .. " coins"
	for id, tab in tabButtons do tab.BackgroundColor3 = if id == open then GREEN else GREY end
	for _, item in list:GetChildren() do
		if item.Name == "Card" then item:Destroy() end
	end
	if open == "upgrades" then
		grid.CellSize = UDim2.new(1, -16, 0, 156)
		for i, upgrade in Catalog.upgrades do
			local level, prices = player:GetAttribute(upgrade.id) or 0, Catalog.prices[upgrade.id]
			local price = prices[level + 1]
			local colour = if upgrade.id == "Chalk" then Catalog.bags[math.clamp(math.ceil(level / 5), 1, #Catalog.bags)]
				elseif upgrade.id == "Shoes" then Catalog.shoes[math.clamp(math.ceil(level / 5), 1, #Catalog.shoes)] else rgb(226, 90, 66)
			card(i, upgrade.name .. "  " .. level .. " / " .. #prices, colour, nil, upgrade.text, if price then "Upgrade: " .. price .. " coins" else "You have it all!",
				if price and have >= price then ORANGE else GREY, if price then function() ask("upgrade", upgrade.id) end else nil)
		end
		return
	end
	grid.CellSize = UDim2.new(0.333, -10, 0, 212)
	for i, item in Catalog.items do
		if item.slot ~= open then continue end
		local own, wearing = player:GetAttribute("Own_" .. item.id), player:GetAttribute("Wear_" .. item.slot) == item.id
		card(i, item.name, item.color, item.A, if item.warm then "Warm" else "", if wearing then "Take off" elseif own then "Wear" else item.price .. " coins",
			if wearing then GREEN elseif own or have >= item.price then ORANGE else GREY, function() ask("wear", item.id) end, item)
	end
end

local all = table.clone(Catalog.slots)
table.insert(all, 1, { "upgrades", "Upgrades" })
for i, slot in all do
	local tab = button(tabs, { Size = UDim2.new(1 / #all, -6, 1, 0), Position = UDim2.fromScale((i - 1) / #all, 0), Text = slot[2], TextScaled = true, BackgroundColor3 = GREY })
	make("UITextSizeConstraint", tab, { MaxTextSize = 19 })
	make("UIPadding", tab, { PaddingLeft = UDim.new(0, 5), PaddingRight = UDim.new(0, 5) })
	tabButtons[slot[1]] = tab
	tab.Activated:Connect(function()
		open, words.Text = slot[1], if slot[1] == "boots" then "You only wear these on the snowy mountain" else ""
		words.TextColor3 = BROWN
		list.CanvasPosition = Vector2.zero
		draw()
	end)
end

local who: Model? = nil
-- The camera looks at the front of this character, who stands still
function Shop.open(character: Model)
	if Shop.isOpen then return end
	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	local humanoid = character:FindFirstChild("Humanoid") :: Humanoid?
	if not root or not humanoid then return end
	Shop.isOpen, who = true, character
	humanoid.WalkSpeed, humanoid.JumpPower, humanoid.JumpHeight = 0, 0, 0
	local camera = workspace.CurrentCamera
	camera.CameraType = Enum.CameraType.Scriptable
	-- Out of the shop, towards the middle of the square. A bit to the side, because the window covers the right
	local out = -root.Position * Vector3.new(1, 0, 1)
	local at = CFrame.lookAt(root.Position, root.Position + out.Unit)
	root.CFrame = at
	camera.CFrame = CFrame.lookAt((at * CFrame.new(-3, 1.5, -11)).Position, (at * CFrame.new(-3, 0, 0)).Position)
	words.Text = ""
	gui.Enabled = true
	draw()
end

function Shop.close()
	if not Shop.isOpen then return end
	Shop.isOpen = false
	gui.Enabled = false
	workspace.CurrentCamera.CameraType = Enum.CameraType.Custom
	local humanoid = who and who:FindFirstChild("Humanoid") :: Humanoid?
	if humanoid then humanoid.WalkSpeed, humanoid.JumpPower, humanoid.JumpHeight = 16, 50, 7.2 end
end
closeButton.Activated:Connect(Shop.close)

return Shop

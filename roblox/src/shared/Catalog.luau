-- Everything the shop sells. Names and most prices come from the browser game. There are no diamonds here, so what costs
-- diamonds there has a price in coins.
--
-- make: the shape, see Outfit. color, A: the main colour and the second one. warm: good enough for the snowy mountain

local function hex(code: string) return Color3.fromHex(code) end

local ITEMS = {
	{ id = "top-white", slot = "top", name = "White tee", price = 120, make = "tee", color = hex("fbfaf5") },
	{ id = "top-blue", slot = "top", name = "Cobalt tee", price = 180, make = "tee", color = hex("1f62d6") },
	{ id = "top-keep", slot = "top", name = "Keep climbing tee", price = 240, make = "tee", color = hex("dd9a3a"), back = "KEEP\nCLIMBING" },
	{ id = "top-bosses", slot = "top", name = "Girth Bosses tee", price = 240, make = "tee", color = hex("fbfaf5"), front = "GIRTH\nBOSSES", ink = hex("2b2b2b") },
	{ id = "top-mustard", slot = "top", name = "Mustard tank", price = 150, make = "tank", color = hex("a67f1c") },
	{ id = "top-pink", slot = "top", name = "Pink racer tank", price = 160, make = "tank", color = hex("f3b3ba"), A = hex("4d1f2a") },
	{ id = "top-murphy", slot = "top", name = "Gurthy Murphy top", price = 500, make = "long", color = hex("6c9a37"), front = "GURTHY\nMURPHY" },
	{ id = "top-hoodie", slot = "top", name = "Blue button hoodie", price = 240, make = "hoodie", color = hex("1d50b8") },
	{ id = "top-fleece", slot = "top", name = "Plum fleece", price = 75, make = "jacket", color = hex("7c2c55"), A = hex("43203a"), warm = true },
	{ id = "top-ridge", slot = "top", name = "Blue ridge jacket", price = 120, make = "jacket", color = hex("7e97c2"), A = hex("4d6494"), warm = true },
	{ id = "top-snow-pink", slot = "top", name = "Hot pink snow jacket", price = 160, make = "jacket", color = hex("e0127f"), A = hex("2a2230"), warm = true },
	{ id = "top-snow-camo", slot = "top", name = "Olive snow puffer", price = 200, make = "puffer", color = hex("4c5a35"), A = hex("8a8a62"), warm = true },

	{ id = "pants-jeans", slot = "pants", name = "Blue jeans", price = 90, make = "pants", color = hex("3d5f8f") },
	{ id = "pants-mauve", slot = "pants", name = "Mauve cargos", price = 180, make = "cargo", color = hex("96797f") },
	{ id = "pants-storm", slot = "pants", name = "Storm track pants", price = 270, make = "pants", color = hex("77797c"), A = hex("f4f4f0") },
	{ id = "pants-navy", slot = "pants", name = "Navy flares", price = 300, make = "flare", color = hex("34476b"), A = hex("f1ede2") },
	{ id = "pants-green", slot = "pants", name = "Sage parachutes", price = 300, make = "wide", color = hex("94a682"), A = hex("74876a") },
	{ id = "shorts-violet", slot = "pants", name = "Violet shorts", price = 210, make = "shorts", color = hex("41429a") },
	{ id = "shorts-colour", slot = "pants", name = "Red shorts", price = 160, make = "shorts", color = hex("b03a24"), A = hex("e8b04a") },
	{ id = "pants-snow-plum", slot = "pants", name = "Plum snow pants", price = 50, make = "wide", color = hex("7a2459"), A = hex("3f1838"), warm = true },
	{ id = "pants-snow-teal", slot = "pants", name = "Teal snow pants", price = 80, make = "wide", color = hex("2f8fa3"), A = hex("1f5766"), warm = true },

	{ id = "hat-beanie", slot = "hat", name = "Orange beanie", price = 270, make = "beanie", color = hex("e9743a") },
	{ id = "hat-teal", slot = "hat", name = "Teal beanie", price = 270, make = "beanie", color = hex("2c8d8a") },
	{ id = "hat-cap", slot = "hat", name = "Climbing cap", price = 390, make = "cap", color = hex("7d9b9a"), A = hex("1f4644") },
	{ id = "hat-sand", slot = "hat", name = "Sand bucket hat", price = 360, make = "bucket", color = hex("bba98c") },
	{ id = "hat-blue", slot = "hat", name = "Blue bucket hat", price = 360, make = "bucket", color = hex("2f62c2") },
	{ id = "hat-fur", slot = "hat", name = "Fur hat", price = 480, make = "fur", color = hex("7a5a3e") },
	{ id = "hat-frog", slot = "hat", name = "Frog hat", price = 400, make = "frog", color = hex("43c421") },
	{ id = "hat-flower", slot = "hat", name = "Hibiscus flower", price = 240, make = "flower", color = hex("f2557f") },

	{ id = "eyes-amber", slot = "eyes", name = "Amber shades", price = 330, make = "shades", color = hex("5a2a10"), A = hex("2a1a14") },
	{ id = "eyes-silver", slot = "eyes", name = "Silver shades", price = 330, make = "shades", color = hex("1c2129"), A = hex("c3c9d2") },
	{ id = "eyes-alien", slot = "eyes", name = "Alien shades", price = 400, make = "shades", color = hex("3fe02a"), A = hex("2b2fb0") },
	{ id = "eyes-goggles-pink", slot = "eyes", name = "Pink Gurthley goggles", price = 40, make = "goggles", color = hex("ff6fb0"), A = hex("202327"), warm = true },
	{ id = "eyes-goggles-blue", slot = "eyes", name = "Blue mirror goggles", price = 60, make = "goggles", color = hex("35b6c4"), A = hex("f2f2f2"), warm = true },

	{ id = "boots-gurtiva-black", slot = "boots", name = "Black La Gurtiva snow boots", price = 50, make = "boots", color = hex("3d3e44"), warm = true },
	{ id = "boots-gurtiva-blue", slot = "boots", name = "Light blue La Gurtiva snow boots", price = 50, make = "boots", color = hex("8fd0f2"), warm = true },
	{ id = "boots-gurtiva-pink", slot = "boots", name = "Pink La Gurtiva snow boots", price = 50, make = "boots", color = hex("ff7dbb"), warm = true },
	{ id = "boots-gurtiva-grey", slot = "boots", name = "Light grey La Gurtiva snow boots", price = 50, make = "boots", color = hex("b4b7bd"), warm = true },
}

local Catalog = {
	items = ITEMS,
	byId = {},
	slots = { { "top", "Tops" }, { "pants", "Pants" }, { "hat", "Hats" }, { "eyes", "Glasses" }, { "boots", "Snow boots" } },
	-- What you must wear on the snowy mountain
	warm = { { "top", "a jacket or fleece" }, { "pants", "snow pants" }, { "eyes", "snow goggles" }, { "boots", "snow boots" } },

	-- Chalk and shoes go up in small steps, and every 5 you get a new chalk bag or a new pair
	upgrades = {
		{ id = "Chalk", name = "Chalk", text = "Every move takes less strength. Every 5 upgrades you get a new chalk bag." },
		{ id = "Shoes", name = "Climbing shoes", text = "More grip: stay on each hold for longer. Every 5 upgrades you get a new pair." },
		{ id = "Strength", name = "Strength", text = "A bigger strength bar, longer dynos, and faster rests." },
	},
	prices = { Chalk = {}, Shoes = {}, Strength = { 20, 60, 300, 540, 1200, 1500 } },
	bags = { hex("31b5b0"), hex("f0793a"), hex("8fb4e0"), hex("5b4bb0"), hex("e8b92e") },
	shoes = { hex("3f6fd0"), hex("5fae57"), hex("35c4cf"), hex("f2c81e") },
}
for _, item in ITEMS do Catalog.byId[item.id] = item end
for _, price in { 10, 80, 150, 240, 360 } do
	for _ = 1, 5 do table.insert(Catalog.prices.Chalk, price) end
end
for _, price in { 10, 80, 180, 360 } do
	for _ = 1, 5 do table.insert(Catalog.prices.Shoes, price) end
end

-- What is still missing for the snowy mountain, in words, or nil
function Catalog.missingForSnow(wearing: (slot: string) -> string?): string?
	local missing = {}
	for _, need in Catalog.warm do
		local item = Catalog.byId[wearing(need[1]) or ""]
		if not (item and item.warm) then table.insert(missing, need[2]) end
	end
	if #missing == 0 then return nil end
	local last = table.remove(missing)
	return if #missing > 0 then table.concat(missing, ", ") .. " and " .. last else last
end

return Catalog

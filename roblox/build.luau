-- Makes dyno-dash.rbxl: first rojo puts the scripts in a place file, and then this adds the lobby, so that you already see
-- it in Studio before you press Play.
--   rojo build -o /tmp/dyno.rbxl && lune run build /tmp/dyno.rbxl dyno-dash.rbxl
local fs, luau, roblox = require("@lune/fs"), require("@lune/luau"), require("@lune/roblox")
local args = require("@lune/process").args
local function makeRandom(seed)
	local x = seed * 7919 % 2147483647 + 1
	local function one() x = x * 48271 % 2147483647 return x / 2147483647 end
	return { NextNumber = function(_, a, b) return (a or 0) + one() * ((b or 1) - (a or 0)) end }
end
local env = { Random = { new = makeRandom } }
for _, name in { "Instance", "Vector3", "CFrame", "Color3", "UDim2", "Enum", "NumberSequence", "NumberRange", "ColorSequence", "Font" } do env[name] = (roblox :: any)[name] end
local function load(path) return luau.load(luau.compile(fs.readFile(path)), { environment = table.clone(env), injectGlobals = true })() end

local place = roblox.deserializePlace(fs.readFile(args[1]))
local workspace_ = place:GetService("Workspace")
load("src/server/Lobby.luau").build(workspace_, load("src/shared/Maps.luau").list, load("src/shared/Catalog.luau"), load("src/shared/Garment.luau"))
local camera = roblox.Instance.new("Camera")
camera.CFrame = roblox.CFrame.lookAt(roblox.Vector3.new(6, 13, 50), roblox.Vector3.new(-6, 9, -10))
camera.Parent = workspace_
workspace_.CurrentCamera = camera
fs.writeFile(args[2], roblox.serializePlace(place))
print("lobby parts:", #workspace_:FindFirstChild("Lobby"):GetDescendants())

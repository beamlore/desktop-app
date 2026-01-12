local M = {}

local bridgePath = "/beamlore/"
local statusPath = "/beamlore/status.json"
local commandsPath = "/beamlore/commands.json"
local lastCommandId = nil
local updateInterval = 1.5
local timer = 0
local sessionStartTime = nil

local function ensureBridgeFolder()
    if not FS:directoryExists(bridgePath) then
        FS:directoryCreate(bridgePath)
    end
    return true
end

local function getGameState()
    if not be then return "menu" end
    local vehicle = be:getPlayerVehicle(0)
    if vehicle then
        return "playing"
    end
    return "menu"
end

local function getCurrentLevel()
    local result = {
        name = nil,
        id = nil,
        isLoaded = false
    }

    local success, levelPath = pcall(getMissionFilename)
    if success and levelPath and levelPath ~= "" then
        result.isLoaded = true
        result.id = levelPath

        local levelInfo = nil
        if core_levels and core_levels.getLevelByPath then
            local ok, info = pcall(core_levels.getLevelByPath, levelPath)
            if ok and info then
                levelInfo = info
            end
        end

        if levelInfo and levelInfo.title then
            result.name = levelInfo.title
        elseif levelInfo and levelInfo.name then
            result.name = levelInfo.name
        else
            local folderName = levelPath:match("/levels/([^/]+)/")
            if folderName then
                result.name = folderName:gsub("_", " "):gsub("(%a)([%w]*)", function(a, b)
                    return string.upper(a) .. b
                end)
            else
                result.name = levelPath
            end
        end
    end

    return result
end

local function getCurrentVehicle()
    if not be then return nil end

    local vehicle = be:getPlayerVehicle(0)
    if not vehicle then return nil end

    local name = "Unknown"
    local model = nil

    if core_vehicles and core_vehicles.getVehicleData then
        local ok, vdata = pcall(core_vehicles.getVehicleData, vehicle:getId())
        if ok and vdata then
            if vdata.config then
                name = vdata.config.Name or vdata.config.name or name
                model = vdata.config.model
            end
            if name == "Unknown" and vdata.model then
                model = vdata.model
            end
        end
    end

    if name == "Unknown" then
        local ok, jbeam = pcall(function() return vehicle:getJBeamFilename() end)
        if ok and jbeam and jbeam ~= "" then
            name = jbeam:gsub("^%l", string.upper)
        end
    end

    return {
        name = name,
        model = model,
        id = tostring(vehicle:getId()),
        partConfig = vehicle:getField("partConfig", "") or ""
    }
end

local function writeStatus()
    local status = {
        connected = true,
        timestamp = os.time() * 1000,
        gameState = getGameState(),
        level = getCurrentLevel(),
        vehicle = getCurrentVehicle(),
        session = {
            startTime = sessionStartTime or 0,
            isFreeroam = true
        }
    }

    local json = jsonEncode(status)
    if json then
        writeFile(statusPath, json)
    end
end

local function processCommands()
    if not FS:fileExists(commandsPath) then return end

    local content = readFile(commandsPath)
    if not content or content == "" then return end

    local data = jsonDecode(content)
    if not data or not data.commands then return end

    for _, cmd in ipairs(data.commands) do
        if cmd.id and cmd.id ~= lastCommandId then
            if cmd.type == "toast" and cmd.payload then
                guihooks.trigger("BeamloreToast", cmd.payload)
            end
            lastCommandId = cmd.id
        end
    end
end

function M.onExtensionLoaded()
    log("I", "beamlore.bridge", "Extension loading...")
    sessionStartTime = os.time() * 1000
    ensureBridgeFolder()
    log("I", "beamlore.bridge", "Bridge initialized, writing to: " .. statusPath)
    writeStatus()
end

function M.onExtensionUnloaded()
    log("I", "beamlore.bridge", "Extension unloading...")
    local status = {
        connected = false,
        timestamp = os.time() * 1000
    }
    local json = jsonEncode(status)
    if json then
        writeFile(statusPath, json)
    end
end

function M.onUpdate(dtReal, dtSim, dtRaw)
    timer = timer + dtReal
    if timer >= updateInterval then
        timer = 0
        writeStatus()
        processCommands()
    end
end

function M.onClientStartMission()
    log("I", "beamlore.bridge", "Mission started")
    writeStatus()
end

function M.onClientEndMission()
    log("I", "beamlore.bridge", "Mission ended")
    writeStatus()
end

function M.onVehicleSwitched(oldId, newId)
    log("I", "beamlore.bridge", "Vehicle switched")
    writeStatus()
end

return M

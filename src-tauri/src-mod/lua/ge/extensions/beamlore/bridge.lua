local M = {}

local bridgePath = "/beamlore/"
local statusPath = "/beamlore/status.json"
local commandsPath = "/beamlore/commands.json"
local processedCommandIds = {}
local updateInterval = 1.5
local timer = 0
local sessionStartTime = nil

local pendingBeamMPConnect = nil
local beammpConnectRetries = 0
local beammpConnectMaxRetries = 30
local beammpConnectDelay = 0

local function ensureBridgeFolder()
    if not FS:directoryExists(bridgePath) then
        FS:directoryCreate(bridgePath)
    end
    return true
end

local function isBeamMPReady()
    local ok, result = pcall(function()
        if not MPCoreNetwork then return false end
        if not MPCoreNetwork.isLauncherConnected then return false end
        return MPCoreNetwork.isLauncherConnected()
    end)
    return ok and result
end

local function tryBeamMPConnect()
    if not pendingBeamMPConnect then return false end

    if not isBeamMPReady() then
        beammpConnectRetries = beammpConnectRetries + 1
        if beammpConnectRetries >= beammpConnectMaxRetries then
            log("W", "beamlore.bridge", "BeamMP connect timeout - launcher not ready after " .. beammpConnectMaxRetries .. " attempts")
            guihooks.trigger("BeamloreToast", {
                title = "Connection Failed",
                message = "BeamMP launcher not ready. Please connect manually.",
                icon = "error",
                duration = 5000
            })
            pendingBeamMPConnect = nil
            beammpConnectRetries = 0
            beammpConnectDelay = 0
        else
            log("I", "beamlore.bridge", "Waiting for BeamMP launcher... attempt " .. beammpConnectRetries .. "/" .. beammpConnectMaxRetries)
        end
        return false
    end

    if beammpConnectDelay < 3 then
        if beammpConnectDelay == 0 then
            log("I", "beamlore.bridge", "BeamMP ready, waiting 3 seconds before connecting...")
        end
        beammpConnectDelay = beammpConnectDelay + updateInterval
        return false
    end

    local server = pendingBeamMPConnect
    pendingBeamMPConnect = nil
    beammpConnectRetries = 0
    beammpConnectDelay = 0

    log("I", "beamlore.bridge", "Connecting to BeamMP server: " .. server.ip .. ":" .. server.port)

    local ok, err = pcall(function()
        MPCoreNetwork.connectToServer(server.ip, server.port, server.name or "Server", false)
    end)

    if ok then
        guihooks.trigger("BeamloreToast", {
            title = "Connecting",
            message = "Joining " .. (server.name or "server") .. "...",
            icon = "multiplayer",
            duration = 3000
        })
    else
        log("E", "beamlore.bridge", "Failed to connect to BeamMP server: " .. tostring(err))
        guihooks.trigger("BeamloreToast", {
            title = "Connection Failed",
            message = "Could not connect to server",
            icon = "error",
            duration = 5000
        })
    end

    return ok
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
        if cmd.id and not processedCommandIds[cmd.id] then
            processedCommandIds[cmd.id] = true

            if cmd.type == "toast" and cmd.payload then
                guihooks.trigger("BeamloreToast", cmd.payload)
            elseif cmd.type == "beammp_connect" and cmd.payload then
                if not pendingBeamMPConnect then
                    log("I", "beamlore.bridge", "Received BeamMP connect command for: " .. (cmd.payload.ip or "unknown") .. ":" .. (cmd.payload.port or "unknown"))
                    pendingBeamMPConnect = {
                        ip = cmd.payload.ip,
                        port = tonumber(cmd.payload.port) or 30814,
                        name = cmd.payload.name
                    }
                    beammpConnectRetries = 0
                    beammpConnectDelay = 0
                end
            end
        end
    end

    local count = 0
    for _ in pairs(processedCommandIds) do count = count + 1 end
    if count > 50 then
        processedCommandIds = {}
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
        if pendingBeamMPConnect then
            tryBeamMPConnect()
        end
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

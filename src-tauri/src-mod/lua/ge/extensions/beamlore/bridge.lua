local M = {}

local bridgePath = "/beamlore/"
local statusPath = "/beamlore/status.json"
local commandsPath = "/beamlore/commands.json"
local noCommands = '{"timestamp":0,"commands":[]}'
local processedCommandIds = {}
local updateInterval = 1.5
local timer = 0
local sessionStartTime = nil

local pendingBeamMPConnect = nil
local beammpConnectRetries = 0
local beammpConnectMaxRetries = 30
local beammpConnectDelay = 0
local askedForLogin = false

local vrTries = nil -- counts while the headset still has to be switched on
local vrMaxTries = 2 -- the game shows its own error each time
local vrWait = 0

local switchedOff = {} -- our mods that BeamMP took out for a server
local leftServer = false

local mpHookedUI = nil
local origSetPlayerCount = nil
local origUpdatePlayersList = nil
local origSetPing = nil
local origSetServerName = nil

local mpCachedPlayers = nil
local mpCachedMaxPlayers = nil
local mpCachedPing = nil
local mpCachedServerName = nil

local function ensureBridgeFolder()
    if not FS:directoryExists(bridgePath) then
        FS:directoryCreate(bridgePath)
    end
    return true
end

local function cleanBeamMPName(str)
    if type(str) ~= "string" then return nil end
    local cleaned = str:gsub("%^.", ""):gsub("%s+", " "):match("^%s*(.-)%s*$")
    if not cleaned or cleaned == "" then return nil end
    return cleaned
end

local function resetMPCache()
    mpCachedPlayers = nil
    mpCachedMaxPlayers = nil
    mpCachedPing = nil
    mpCachedServerName = nil
end

local function unhookBeamMPUI()
    if mpHookedUI then
        if origSetPlayerCount ~= nil then
            mpHookedUI.setPlayerCount = origSetPlayerCount
        end
        if origUpdatePlayersList ~= nil then
            mpHookedUI.updatePlayersList = origUpdatePlayersList
        end
        if origSetPing ~= nil then
            mpHookedUI.setPing = origSetPing
        end
        if origSetServerName ~= nil then
            mpHookedUI.setServerName = origSetServerName
        end
    end
    mpHookedUI = nil
    origSetPlayerCount = nil
    origUpdatePlayersList = nil
    origSetPing = nil
    origSetServerName = nil
end

local function hookBeamMPUI()
    if not UI or mpHookedUI == UI then return end
    if mpHookedUI ~= nil then
        unhookBeamMPUI()
    end

    mpHookedUI = UI

    if type(UI.setPlayerCount) == "function" then
        origSetPlayerCount = UI.setPlayerCount
        UI.setPlayerCount = function(playerCount, ...)
            if type(playerCount) == "string" then
                local cur, max = playerCount:match("^(%d+)%s*/%s*(%d+)$")
                if cur and max then
                    mpCachedPlayers = math.floor(tonumber(cur))
                    mpCachedMaxPlayers = math.floor(tonumber(max))
                end
            end
            return origSetPlayerCount(playerCount, ...)
        end
    end

    if type(UI.updatePlayersList) == "function" then
        origUpdatePlayersList = UI.updatePlayersList
        UI.updatePlayersList = function(data, ...)
            if type(data) == "string" and data ~= "" then
                local count = 0
                for entry in data:gmatch("[^,]+") do
                    if entry:match("%S") then
                        count = count + 1
                    end
                end
                if count > 0 and mpCachedPlayers == nil then
                    mpCachedPlayers = count
                end
            end
            return origUpdatePlayersList(data, ...)
        end
    end

    if type(UI.setPing) == "function" then
        origSetPing = UI.setPing
        UI.setPing = function(ping, ...)
            local num = tonumber(ping)
            if num and num >= 0 then
                mpCachedPing = math.floor(num)
            end
            return origSetPing(ping, ...)
        end
    end

    if type(UI.setServerName) == "function" then
        origSetServerName = UI.setServerName
        UI.setServerName = function(serverName, ...)
            if type(serverName) == "string" and serverName ~= "" then
                mpCachedServerName = serverName
            end
            return origSetServerName(serverName, ...)
        end
    end
end

local function isBeamMPReady()
    local ok, result = pcall(function()
        if not MPCoreNetwork then return false end
        if not MPCoreNetwork.isLauncherConnected then return false end
        return MPCoreNetwork.isLauncherConnected()
    end)
    return ok and result
end

-- Uses the game's own message, so no extra UI app has to be on screen
local function notify(kind, title, text, duration)
    guihooks.trigger("toastrMsg", {type = kind, title = title, msg = text, config = {timeOut = duration}})
end

local function tryBeamMPConnect()
    if not pendingBeamMPConnect then return false end

    if not isBeamMPReady() then
        beammpConnectRetries = beammpConnectRetries + 1
        if beammpConnectRetries >= beammpConnectMaxRetries then
            log("W", "beamlore.bridge", "BeamMP connect timeout - launcher not ready after " .. beammpConnectMaxRetries .. " attempts")
            notify("error", "Not connected", "BeamMP is not ready. Join the server from the BeamMP menu", 5000)
            pendingBeamMPConnect = nil
            beammpConnectRetries = 0
            beammpConnectDelay = 0
        else
            log("I", "beamlore.bridge", "Waiting for BeamMP launcher... attempt " .. beammpConnectRetries .. "/" .. beammpConnectMaxRetries)
        end
        return false
    end

    -- Servers turn away everyone who is not signed in, as a guest or with an account
    if MPCoreNetwork.isLoggedIn then
        local ok, loggedIn = pcall(MPCoreNetwork.isLoggedIn)
        if ok and not loggedIn then
            beammpConnectDelay = beammpConnectDelay + updateInterval
            if beammpConnectDelay > 6 and not askedForLogin then
                askedForLogin = true
                notify("info", "Sign in to BeamMP", "Open Multiplayer and sign in or play as a guest. Then you join " .. (pendingBeamMPConnect.name or "the server"), 15000)
            end
            return false
        end
        if askedForLogin then
            askedForLogin = false
            beammpConnectDelay = 0
        end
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
        notify("info", "Connecting", "Joining " .. (server.name or "server"), 3000)
    else
        log("E", "beamlore.bridge", "Failed to connect to BeamMP server: " .. tostring(err))
        notify("error", "Not connected", "The server did not answer", 5000)
    end

    return ok
end

-- SteamVR may still be starting, so one failed try does not mean much
local function tryStartVR(dt)
    if not vrTries then return end
    vrWait = vrWait - dt
    if vrWait > 0 then return end

    vrTries = vrTries + 1
    vrWait = 25
    local ok, on = pcall(function()
        if not OpenXR.getEnable() then extensions.render_openxr.setStateUI("enabled") end
        return OpenXR.getEnable()
    end)
    if ok and on then
        log("I", "beamlore.bridge", "VR is on")
        vrTries = nil
    elseif not ok or vrTries >= vrMaxTries then
        log("W", "beamlore.bridge", "VR did not start: " .. tostring(on))
        notify("error", "VR did not start", "Turn on your headset, then press Ctrl and 0 on the number pad", 15000)
        vrTries = nil
    end
end

local function inSession()
    if not MPCoreNetwork then return false end
    local ok, yes = pcall(function() return MPCoreNetwork.isMPSession() or MPCoreNetwork.isGoingMPSession() end)
    return ok and yes and true or false
end

-- BeamMP leaves them off after the server, the next drive would start without them
local function restoreMods()
    if not leftServer or inSession() then return end
    leftServer = false
    for name in pairs(switchedOff) do
        log("I", "beamlore.bridge", "Switching on again after the server: " .. name)
        local ok, err = pcall(core_modmanager.activateMod, name)
        if not ok then log("E", "beamlore.bridge", "Could not switch on " .. name .. ": " .. tostring(err)) end
    end
    switchedOff = {}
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
            local title = levelInfo.title
            if type(title) == "string" and title:sub(1, 7) == "levels." and translateLanguage then
                local ok, translated = pcall(translateLanguage, title, title)
                if ok and type(translated) == "string" and translated ~= "" then
                    title = translated
                end
            end
            result.name = title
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

local function getMultiplayerInfo(forceOffline)
    local beammpLoaded = MPCoreNetwork ~= nil
    local launcherConnected = false
    local isOnline = false
    local isConnecting = false
    local serverName = nil
    local serverIp = nil
    local serverPort = nil
    local players = nil
    local maxPlayers = nil
    local ping = nil

    if beammpLoaded then
        if MPCoreNetwork.isLauncherConnected then
            local ok, res = pcall(MPCoreNetwork.isLauncherConnected)
            if ok and res then launcherConnected = true end
        end

        if not forceOffline then
            if MPCoreNetwork.isMPSession then
                local ok, res = pcall(MPCoreNetwork.isMPSession)
                if ok and res then isOnline = true end
            end
            if MPCoreNetwork.isGoingMPSession then
                local ok, res = pcall(MPCoreNetwork.isGoingMPSession)
                if ok and res then isConnecting = true end
            end
        end
    end

    if isOnline or isConnecting then
        if MPCoreNetwork and MPCoreNetwork.getCurrentServer then
            local ok, srv = pcall(MPCoreNetwork.getCurrentServer)
            if ok and type(srv) == "table" then
                serverIp = srv.ip
                local portNum = tonumber(srv.port)
                if portNum then
                    serverPort = math.floor(portNum)
                end
                serverName = cleanBeamMPName(srv.name)
            end
        end

        if not serverName and mpCachedServerName then
            serverName = cleanBeamMPName(mpCachedServerName)
        end

        if not serverName and serverIp then
            serverName = serverPort and (serverIp .. ":" .. tostring(serverPort)) or serverIp
        end

        players = mpCachedPlayers
        maxPlayers = mpCachedMaxPlayers
        ping = mpCachedPing

        if isOnline and not players and MPVehicleGE and MPVehicleGE.getPlayers then
            local ok, mpPlayers = pcall(MPVehicleGE.getPlayers)
            if ok and type(mpPlayers) == "table" then
                local count = 0
                for _ in pairs(mpPlayers) do
                    count = count + 1
                end
                if count > 0 then
                    players = count
                end
            end
        end
    else
        resetMPCache()
    end

    return {
        isOnline = isOnline,
        isConnecting = isConnecting,
        beammpLoaded = beammpLoaded,
        launcherConnected = launcherConnected,
        serverName = serverName,
        serverIp = serverIp,
        serverPort = serverPort,
        players = players,
        maxPlayers = maxPlayers,
        ping = ping
    }
end

local function writeStatus(forceOffline)
    local multiplayer = getMultiplayerInfo(forceOffline)
    local status = {
        connected = true,
        timestamp = os.time() * 1000,
        gameState = getGameState(),
        level = getCurrentLevel(),
        vehicle = getCurrentVehicle(),
        multiplayer = multiplayer,
        drive = extensions.beamlore_drive and extensions.beamlore_drive.summary() or nil,
        session = {
            startTime = sessionStartTime or 0,
            isFreeroam = not (multiplayer.isOnline or multiplayer.isConnecting)
        }
    }

    local json = jsonEncode(status)
    if json then
        writeFile(statusPath, json)
    end
end

local function processCommands()
    local content = readFile(commandsPath)
    if not content or content == "" then return end

    local data = jsonDecode(content)
    if not data or not data.commands then return end

    for _, cmd in ipairs(data.commands) do
        if cmd.id and not processedCommandIds[cmd.id] then
            processedCommandIds[cmd.id] = true

            if cmd.type == "beammp_connect" and cmd.payload then
                if not pendingBeamMPConnect then
                    log("I", "beamlore.bridge", "Received BeamMP connect command for: " .. (cmd.payload.ip or "unknown") .. ":" .. (cmd.payload.port or "unknown"))
                    pendingBeamMPConnect = {
                        ip = cmd.payload.ip,
                        port = tonumber(cmd.payload.port) or 30814,
                        name = cmd.payload.name
                    }
                    beammpConnectRetries = 0
                    beammpConnectDelay = 0
                    askedForLogin = false
                end
            elseif cmd.type == "start_vr" then
                vrTries = 0
                vrWait = 3
            end
        end
    end

    -- The game reloads its scripts after a server with mods and forgets the ids.
    -- A command left in the file would then join the server again.
    if #data.commands > 0 then writeFile(commandsPath, noCommands) end

    -- Remember only ids that are still in the file, so nothing runs twice
    local current = {}
    for _, cmd in ipairs(data.commands) do
        if cmd.id then current[cmd.id] = true end
    end
    processedCommandIds = current
end

function M.onExtensionLoaded()
    log("I", "beamlore.bridge", "Extension loading...")
    sessionStartTime = os.time() * 1000
    ensureBridgeFolder()
    -- The game only sees files it knew at the start or wrote itself, so the file has to exist early
    if not FS:fileExists(commandsPath) then
        writeFile(commandsPath, noCommands)
    end
    hookBeamMPUI()
    log("I", "beamlore.bridge", "Bridge initialized, writing to: " .. statusPath)
    writeStatus()
end

function M.onExtensionUnloaded()
    log("I", "beamlore.bridge", "Extension unloading...")
    unhookBeamMPUI()
    resetMPCache()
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
    hookBeamMPUI()
    restoreMods()
    tryStartVR(dtReal)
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

function M.onBeamMPPostJoin()
    hookBeamMPUI()
    writeStatus()
end

function M.onBeamMPServerLeave()
    resetMPCache()
    leftServer = true
    writeStatus(true)
end

function M.onModDeactivated(mod)
    if type(mod) ~= "table" or not mod.modname or not inSession() then return end
    if mod.modname == "beamlore_companion" or mod.dirname == "/mods/beamlore/" then
        switchedOff[mod.modname] = true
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

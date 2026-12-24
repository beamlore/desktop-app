-- What the player sees and feels: rewind, crash moments, the Beamlore menu and records.
-- Everything that touches time or the car only works in single player freeroam.
local M = {}

local tag = "beamlore.drive"
local savePath = "/beamlore/drive.json"
local profilePath = "/beamlore/profile.json"

local sampleEvery = 0.1 -- seconds between two remembered positions
local keepSamples = 300 -- 30 seconds
local rewindBy = 4
local crashSpeed = 30 -- km/h, below this a bump is not a crash
local slowSpeed = 50 -- km/h, from here on time slows down
local slowFactor = 0.18

local options = {slowmo = true, card = true}
local records = {topSpeed = 0, hardest = 0, peakG = 0}
local session = {distance = 0, topSpeed = 0, crashes = 0, hardest = 0, peakG = 0, rewinds = 0}
local profile = {name = nil, mods = 0}

local allowed = false
local allowedTimer = 0
local clock = 0 -- simulated seconds, stands still while the game is paused
local vehId = -1
local samples = {}
local sampleTimer = 0
local lastVel, lastPos = vec3(), vec3()
local hasLast = false
local gTime, gVel = 0, vec3()
local peakG, peakGAt = 0, -10
local crash = nil
local crashedAt = nil -- rewind goes back to before this moment
local sendTimer = 0
local launch = nil -- speed to give back after a rewind
local tempo = nil -- running change of the game speed
local menuOpen = false
local uiState = "play"
local greeted = false
local greetTimer = nil
local cars = nil
local ownReset = 0
local dirty = false
local saveTimer = 0

local vel, pos, dir, up = vec3(), vec3(), vec3(), vec3()

local function send(name, data)
  guihooks.trigger("Beamlore" .. name, data)
end

local function say(text)
  send("Say", {text = text})
end

local function online()
  if not MPCoreNetwork then return false end
  local ok, yes = pcall(function()
    return (MPCoreNetwork.isMPSession and MPCoreNetwork.isMPSession()) or (MPCoreNetwork.isGoingMPSession and MPCoreNetwork.isGoingMPSession())
  end)
  return not ok or (yes and true or false)
end

-- Career, missions, scenarios, replays and servers keep their own rules
local function isFreeroam()
  if (getMissionFilename() or "") == "" or online() then return false end
  if multiplayer_vehicleSync then return false end
  if career_career and career_career.isActive() then return false end
  if gameplay_missions_missionManager and gameplay_missions_missionManager.getForegroundMissionId() then return false end
  if scenario_scenarios and scenario_scenarios.getScenario() then return false end
  if core_replay and core_replay.state.state == "playback" then return false end
  if gameplay_walk and gameplay_walk.isWalking() then return false end
  return true
end

local function save()
  dirty = false
  jsonWriteFile(savePath, {options = options, records = records}, true)
end

local function restore()
  local data = jsonReadFile(savePath)
  if type(data) == "table" then
    for k in pairs(options) do
      if type(data.options) == "table" and type(data.options[k]) == "boolean" then options[k] = data.options[k] end
    end
    for k in pairs(records) do
      if type(data.records) == "table" and tonumber(data.records[k]) then records[k] = tonumber(data.records[k]) end
    end
  end
  data = jsonReadFile(profilePath)
  if type(data) == "table" then
    profile.name = type(data.name) == "string" and data.name or nil
    profile.mods = tonumber(data.mods) or 0
  end
end

local function raise(key, value)
  if value > session[key] then session[key] = value end
  if value > records[key] then
    records[key] = value
    dirty = true
    return true
  end
  return false
end

-- Game speed -----------------------------------------------------------------

local function setSpeed(value)
  simTimeAuthority.setInstant(value)
  tempo.set = value
end

local function slowDown(factor, hold, ease)
  if not tempo and math.abs(simTimeAuthority.get() - 1) > 0.001 then return end -- the player already chose a speed
  tempo = {factor = factor, hold = hold, ease = ease, t = 0}
  setSpeed(factor)
end

local function endSlow()
  if not tempo then return end
  local mine = math.abs(simTimeAuthority.get() - tempo.set) < 0.001
  if mine then setSpeed(1) end
  tempo = nil
end

local function updateTempo(dtReal)
  if not tempo then return end
  if math.abs(simTimeAuthority.get() - tempo.set) > 0.001 then tempo = nil return end -- changed by the player
  if simTimeAuthority.getPause() then return end
  tempo.t = tempo.t + dtReal
  local x = (tempo.t - tempo.hold) / tempo.ease
  if x <= 0 then return end
  if x >= 1 then endSlow() return end
  setSpeed(tempo.factor + (1 - tempo.factor) * x * x)
end

-- Rewind ---------------------------------------------------------------------

local function forget()
  table.clear(samples)
  sampleTimer = 0
  hasLast = false
  crashedAt = nil
  peakG, peakGAt = 0, -10
end

local function remember(veh)
  local last = samples[#samples]
  if last and last.pos:squaredDistance(pos) < 0.1 then return end -- standing still is not worth going back to
  dir:set(veh:getDirectionVectorXYZ())
  up:set(veh:getDirectionVectorUpXYZ())
  local s = #samples >= keepSamples and table.remove(samples, 1) or {pos = vec3(), vel = vec3(), dir = vec3(), up = vec3()}
  s.t = clock
  s.pos:set(pos)
  s.vel:set(vel)
  s.dir:set(dir)
  s.up:set(up)
  samples[#samples + 1] = s
end

local function closeCrash()
  if crash then
    crash = nil
    send("CrashEnd", {})
  end
end

local function rewind()
  local veh = getPlayerVehicle(0)
  if not veh then return end
  if not isFreeroam() then return say("Rewind works in single player freeroam") end
  if simTimeAuthority.getPause() then return end
  local from = crashedAt and clock - crashedAt < 15 and crashedAt or clock
  local pick
  for i = #samples, 1, -1 do
    pick = i
    if samples[i].t <= from - rewindBy then break end
  end
  if not pick or clock - samples[pick].t < 0.5 then return say("Nothing to rewind yet") end

  local s = samples[pick]
  local rot = quatFromDir(-s.dir, s.up)
  crashedAt = nil
  closeCrash()
  endSlow()
  ownReset = 1
  launch = {id = veh:getID(), frames = 0, vel = vec3(s.vel)}
  veh:setPositionRotation(s.pos.x, s.pos.y, s.pos.z, rot.x, rot.y, rot.z, rot.w)
  for i = #samples, pick + 1, -1 do samples[i] = nil end
  clock = s.t
  hasLast = false
  peakG, peakGAt = 0, -10
  session.rewinds = session.rewinds + 1
  if gameplay_util_crashDetection and gameplay_util_crashDetection.resetCrashData then
    gameplay_util_crashDetection.resetCrashData(launch.id)
  end
  slowDown(0.25, 0.5, 0.9)
  send("Rewind", {})
end

-- The reset takes a moment, then the car gets its speed back
local function updateLaunch()
  if not launch then return end
  launch.frames = launch.frames + 1
  if launch.frames < 3 then return end
  local veh = getObjectByID(launch.id)
  if veh then
    local v = launch.vel
    veh:applyClusterVelocityScaleAdd(veh:getRefNodeId(), 0, v.x, v.y, v.z)
    if v:length() > 1 then veh:queueLuaCommand("input.event('parkingbrake', 0, FILTER_DIRECT)") end -- a reset parks the car
  end
  launch = nil
  ownReset = 0
end

-- Crash ----------------------------------------------------------------------

local function watchCrashes()
  if not gameplay_util_crashDetection then return end
  local id = vehId
  if id >= 0 and map.objects[id] and not gameplay_util_crashDetection.isVehTracked(id) then
    gameplay_util_crashDetection.addTrackedVehicleById(id, nil, "beamlore")
  end
end

local function crashData()
  return {speed = crash.speed, g = peakG, record = crash.record, best = crash.best}
end

function M.onVehicleCrashStarted(data)
  if not allowed or (crash and not crash.done) or launch or not data or data.vehId ~= vehId then return end
  local speed = tonumber(data.vehImpactSpeed) or 0
  for i = #samples, 1, -1 do
    if clock - samples[i].t > 0.4 then break end
    speed = math.max(speed, samples[i].vel:length() * 3.6)
  end
  if speed < crashSpeed then return end
  local best = records.hardest
  crash = {t = clock, speed = speed, best = best}
  if not crashedAt or clock - crashedAt > 3 then crashedAt = clock end
  crash.record = raise("hardest", speed) and best > 0
  session.crashes = session.crashes + 1
  if options.slowmo and speed >= slowSpeed then slowDown(slowFactor, 1.1, 0.8) end
  if options.card then send("Crash", crashData()) end
end

function M.onVehicleCrashEnded(data)
  if not crash or not data or data.vehId ~= vehId then return end
  raise("peakG", peakG)
  if options.card then send("Crash", crashData()) end
  crash.done = clock
end

-- Average over 20 ms, single physics steps would show numbers nobody believes
local function measureG(dtSim)
  gTime = gTime + dtSim
  if gTime < 0.02 then return end
  local g = (vel - gVel):length() / gTime / 9.81
  gVel:set(vel)
  gTime = 0
  if not crash and clock - peakGAt > 0.5 then peakG = 0 end
  if g > peakG then peakG, peakGAt = g, clock end
end

-- Menu -----------------------------------------------------------------------

local function fromMod(path)
  local ok, origin = pcall(FS.getFileOriginInfo, FS, path)
  if not ok or not origin or not origin.archivePath or not core_modmanager.getModFromOriginArchivePath then return nil end
  return core_modmanager.getModFromOriginArchivePath(origin.archivePath)
end

local function firstImage(...)
  for _, path in ipairs({...}) do
    if FS:fileExists(path) then return path end
  end
end

-- Cars that come from mods: whole vehicles once, extra setups of the game's own cars one by one
local function findCars()
  if cars then return cars end
  cars = {}
  local whole = {}
  for _, path in ipairs(FS:findFiles("/vehicles/", "info.json", 1, true, false)) do
    local key = path:match("^/?vehicles/([^/]+)/info%.json$")
    if key and fromMod(path) then
      whole[key] = true
      local info = jsonReadFile(path) or {}
      local kind = info.Type or "Car"
      if kind == "Car" or kind == "Truck" then
        local name = _tr(info.Name or key)
        if info.Brand and not name:find(info.Brand, 1, true) then name = info.Brand .. " " .. name end
        local pc = info.default_pc
        cars[#cars + 1] = {model = key, config = pc, name = name, image = firstImage("/vehicles/" .. key .. "/default.png", "/vehicles/" .. key .. "/default.jpg", pc and "/vehicles/" .. key .. "/" .. pc .. ".png", pc and "/vehicles/" .. key .. "/" .. pc .. ".jpg")}
      end
    end
  end
  for _, path in ipairs(FS:findFiles("/vehicles/", "*.pc", 1, true, false)) do
    local key, pc = path:match("^/?vehicles/([^/]+)/(.+)%.pc$")
    if key and not whole[key] and fromMod(path) then
      local info = jsonReadFile("/vehicles/" .. key .. "/info_" .. pc .. ".json") or {}
      cars[#cars + 1] = {model = key, config = pc, name = _tr(info.Configuration or pc:gsub("_", " ")), image = firstImage("/vehicles/" .. key .. "/" .. pc .. ".png", "/vehicles/" .. key .. "/" .. pc .. ".jpg", "/vehicles/" .. key .. "/default.png", "/vehicles/" .. key .. "/default.jpg")}
    end
  end
  table.sort(cars, function(a, b) return a.name:lower() < b.name:lower() end)
  return cars
end

local function keyFor(action, fallback)
  local ok, control = pcall(core_input_bindings.getControlForAction, action)
  return ok and type(control) == "string" and control ~= "" and control or fallback
end

local function sendState()
  local tod = core_environment.getTimeOfDay()
  send("State", {
    open = menuOpen,
    freeroam = isFreeroam(),
    playing = uiState == "play",
    profile = profile.name,
    mods = profile.mods,
    imperial = settings.getValue("uiUnitLength") == "imperial",
    keys = {menu = keyFor("beamloreMenu", "F6"), rewind = keyFor("beamloreRewind", "Backspace")},
    options = options,
    session = session,
    records = records,
    time = tod and tod.time or nil,
    slow = simTimeAuthority.get() < 0.999 and not tempo,
    cars = menuOpen and findCars() or nil,
  })
end

local function setMenu(open)
  if open and ((getMissionFilename() or "") == "" or uiState ~= "play") then return end
  menuOpen = open
  sendState()
end

local actions = {
  menu = function() setMenu(not menuOpen) end,
  close = function() setMenu(false) end,
  state = sendState,
  rewind = rewind,
  repair = function()
    local veh = getPlayerVehicle(0)
    if veh and isFreeroam() then
      closeCrash()
      veh:queueLuaCommand("recovery.recoverInPlace()")
    end
  end,
  slow = function()
    if not isFreeroam() then return end
    local slow = simTimeAuthority.get() < 0.999
    tempo = nil
    simTimeAuthority.set(slow and 1 or 0.25)
    sendState()
  end,
  time = function(value)
    local tod = core_environment.getTimeOfDay()
    value = tonumber(value)
    if not tod or not value or not isFreeroam() then return end
    tod.time = clamp(value, 0, 1)
    core_environment.setTimeOfDay(tod)
    sendState()
  end,
  option = function(name)
    if type(options[name]) ~= "boolean" then return end
    options[name] = not options[name]
    save()
    sendState()
  end,
  car = function(index)
    local car = cars and cars[tonumber(index)]
    if not car or not isFreeroam() then return end
    setMenu(false)
    core_vehicles.replaceVehicle(car.model, car.config and {config = car.config} or {})
  end,
}

function M.act(name, value)
  local run = actions[name]
  if run then run(value) end
end

-- For the app
function M.summary()
  return {session = session, records = records}
end

-- Game events ----------------------------------------------------------------

function M.onUpdate(dtReal, dtSim)
  updateTempo(dtReal)

  allowedTimer = allowedTimer - dtReal
  if allowedTimer <= 0 then
    allowedTimer = 0.5
    allowed = isFreeroam()
    if allowed then watchCrashes() else closeCrash() end
    if not allowed then endSlow() end
  end

  if greetTimer then
    if uiState == "play" and allowed and vehId >= 0 then greetTimer = greetTimer - dtReal end
    if greetTimer <= 0 then
      greetTimer = nil
      greeted = true
      sendState()
      send("Hello", {})
    end
  end

  saveTimer = saveTimer + dtReal
  if saveTimer > 10 then
    saveTimer = 0
    if dirty then save() end
  end

  if dtSim <= 0 then return end
  updateLaunch()
  local veh = getPlayerVehicle(0)
  local id = veh and veh:getID() or -1
  if id ~= vehId then
    vehId = id
    forget()
    closeCrash()
  end
  if not veh or not allowed or launch then return end

  clock = clock + dtSim
  pos:set(veh:getPositionXYZ())
  vel:set(veh:getVelocityXYZ())
  if hasLast then
    local step = pos:distance(lastPos)
    local speed = vel:length()
    if step < speed * dtSim * 2 + 0.5 then session.distance = session.distance + step end
    if not crash then raise("topSpeed", speed * 3.6) end
    measureG(dtSim)
  else
    gVel:set(vel)
    gTime = 0
  end
  lastPos:set(pos)
  hasLast = true

  sampleTimer = sampleTimer - dtSim
  if sampleTimer <= 0 then
    sampleTimer = sampleEvery
    remember(veh)
  end

  if crash then
    sendTimer = sendTimer - dtReal
    if sendTimer <= 0 and not crash.done and options.card then
      sendTimer = 0.1
      send("Crash", crashData())
    end
    if clock - crash.t > 20 or (crash.done and clock - crash.done > 7) then closeCrash() end
  end
end

function M.onVehicleResetted(id)
  if id ~= vehId or ownReset > 0 then return end
  forget()
  closeCrash()
  endSlow()
end

function M.onUiChangedState(to)
  uiState = to or "play"
  if menuOpen and uiState ~= "play" then menuOpen = false end
  sendState()
end

function M.onClientStartMission()
  forget()
  if not greeted then greetTimer = 2 end
end

function M.onClientEndMission()
  endSlow()
  closeCrash()
  forget()
  menuOpen = false
  sendState()
  if dirty then save() end
end

function M.onModActivated() cars = nil end
function M.onModDeactivated() cars = nil end
function M.onExit() if dirty then save() end end

function M.onExtensionLoaded()
  restore()
  if FS:fileExists("/lua/ge/extensions/gameplay/util/crashDetection.lua") then
    extensions.load("gameplay_util_crashDetection")
  else
    log("W", tag, "This version of the game cannot detect crashes")
  end
  if core_quickAccess and core_quickAccess.addEntry then
    core_quickAccess.addEntry({level = "/root/sandbox/general/", uniqueID = "beamloreRewind", title = "Rewind", desc = "Beamlore", icon = "restart", onSelect = function() rewind() return {"hide"} end})
    core_quickAccess.addEntry({level = "/root/sandbox/general/", uniqueID = "beamloreMenu", title = "Beamlore", desc = "Cars and driving options", icon = "car", onSelect = function() setMenu(true) return {"hide"} end})
  end
end

function M.onExtensionUnloaded()
  endSlow()
  if dirty then save() end
end

return M

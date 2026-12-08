import { FLOOR_H, SPOT } from './layout';

const S = (p: readonly [number, number]) => `${p[0]}, ${p[1]}`;

/** Thana walks between rooms along the route the host computes. The camera follows. */
export const THANA_LUA = `-- Thana: walks to whichever room the game says we are in.
local M = { props = { speed = 6.5 } }

function M.start(self)
  self:play("idle")
  Camera.follow(self)
  self.room, self.path, self.pi, self.stuck = nil, {}, 1, 0
end

function M.update(self, dt)
  if Pawn.view().hell then
    local ax, ay = Input.axis()
    self.room = nil
    if ax ~= 0 or ay ~= 0 then
      self:move(ax, -ay, self.props.speed * 0.85, dt)
      self:play("walk")
      if ax ~= 0 then self.flip = ax < 0 end
    else self:play("idle") end
    return
  end
  local r = Pawn.room()
  if r ~= self.room then
    self.room = r
    self.path = Pawn.route(self.x, self.z, r)
    self.pi, self.stuck = 1, 0
  end
  local p = self.path[self.pi]
  if not p then self:play("idle"); return end
  local dx, dz = p.x - self.x, p.z - self.z
  local d = math.sqrt(dx * dx + dz * dz)
  if d < 0.15 then
    self.pi = self.pi + 1
    self.stuck = 0
    return
  end
  local px, pz = self.x, self.z
  self:move(dx / d, dz / d, self.props.speed, dt)
  self:play("walk")
  if math.abs(dx) > 0.05 then self.flip = dx < 0 end
  if math.abs(self.x - px) + math.abs(self.z - pz) < 1e-5 then
    self.stuck = self.stuck + dt
    if self.stuck > 0.6 then self.x, self.z = p.x, p.z; self.stuck = 0 end
  else
    self.stuck = 0
  end
end

return M
`;

/** The director keeps the people and props in the scene in step with the game state (Pawn.view()). */
export const DIRECTOR_LUA = `-- Director: spawns, moves and removes the puppets the game state asks for.
local M = { props = {} }
local FLOOR = ${FLOOR_H * 0.5}
local HPOS = { { 5.5, 18.0 }, { 9.0, 17.2 }, { 12.5, 19.0 }, { 19.5, 18.4 }, { 23.5, 17.5 }, { 26.5, 18.8 }, { 9.5, 6.5 }, { 20.5, 6.8 } }
local QPOS = { { 9.4, 18.0 }, { 11.0, 18.4 }, { 12.6, 18.0 }, { 18.6, 18.2 }, { 20.2, 18.6 }, { 21.8, 18.2 }, { 12.0, 19.6 }, { 19.2, 19.6 } }
local WPOS = { { 13.4, 27.5 }, { 15.0, 28.3 }, { 16.7, 27.6 } }

local function drop(self, key)
  local s = self.slots[key]
  if s then Scene.destroy(s.obj); self.slots[key] = nil end
end

-- want one puppet in slot 'key' (sprite = nil removes it); it starts at (sx, sz) and eases to (tx, tz)
local TAGS = {
  Customer = { "inspect:id", "ลูกค้า · ตรวจบัตร|Customer · check ID" },
  Courier = { "", "พนักงานส่งพัสดุ|Courier" },
  Reflection = { "inspect:mirror", "เงาในกระจก|Reflection" },
  TiwaDesk = { "room:manager", "ทิวา · นั่งอยู่ที่โต๊ะผู้จัดการ|Tiwa · seated at the manager's desk" },
  Waiting = { "", "ใครบางคนรออยู่หน้าประตู|Someone waits at the door" },
  Waiter = { "act:ask", "คนที่ยืนรอ · ถามผ่านประตู|Waiting outside · ask through the door" },
  Queue = { "", "ลูกค้ารอคิว|Customer waiting" },
  Envelope = { "room:manager", "ซองแดง|Red envelope" },
}
local function puppet(self, key, sprite, tag, tx, tz, sx, sz)
  local s = self.slots[key]
  if not sprite then drop(self, key); return end
  if s and s.tag ~= tag then drop(self, key); s = nil end
  if not s then
    local t = TAGS[key] or (key:sub(1, 6) == "Parcel" and { "act:parcels", "พัสดุ · กดเพื่อตรวจ|Parcel · click to check" }) or (key:sub(1, 6) == "Waiter" and TAGS.Waiter) or (key:sub(1, 5) == "Queue" and TAGS.Queue) or nil
    local o = Scene.spawn{ name = key, x = sx or tx, y = FLOOR, z = sz or tz, sprite = sprite, pick = t and t[1] or nil, tip = t and t[2] or nil }
    s = { obj = o, tag = tag }
    self.slots[key] = s
  end
  s.tx, s.tz = tx, tz
end

function M.start(self)
  self.slots, self.t, self.knock, self.shake = {}, 0, 0, 0
  self.door = Scene.find("Front Door")
  self.doorX = self.door and self.door.x or 0
  Audio.play("rain", { loop = true, bus = "amb", vol = 0.35, x = 15, z = 27 })
end

function M.update(self, dt)
  local v = Pawn.view()
  self.t = self.t + dt
  if v.knock ~= self.knock then
    if v.knock > 0 then self.shake = 0.7 end
    self.knock = v.knock
  end
  if self.door then
    self.shake = math.max(0, self.shake - dt)
    self.door.x = self.doorX + math.sin(self.t * 70) * 0.06 * self.shake
  end
  if v.hell then
    for i = 1, 8 do
      local p = HPOS[i]
      puppet(self, "Hell" .. i, i <= v.nm and v.monsters[i] or nil, v.monsters[i], p[1], p[2], p[1], p[2])
    end
    for key, s in pairs(self.slots) do
      local o = s.obj
      if string.sub(key, 1, 4) == "Hell" then
        local n = tonumber(string.sub(key, 5))
        o.y = World.height(o.x, o.z) + math.abs(math.sin(self.t * 1.3 + n)) * 0.05
        o.x = s.tx + math.sin(self.t * 0.7 + n * 2.1) * 0.5
        o.z = s.tz + math.cos(self.t * 0.5 + n * 1.7) * 0.35
        o.flip = math.sin(self.t * 0.7 + n * 2.1 + 1.5) < 0
        Pawn.hellCheck(o.x, o.z, n)
      end
    end
    return
  end
  local cust = v.customerSprite
  puppet(self, "Customer", cust, v.customerId, ${S(SPOT.customer)}, ${S(SPOT.door)})
  puppet(self, "Courier", v.courier and "Courier" or nil, v.courierGhost and "g" or "n", ${S(SPOT.customer)}, ${S(SPOT.courierEnter)})
  puppet(self, "Reflection", (v.reflect and (v.reflectSprite or (v.courier and "Reflection"))) or nil, v.customerId or "c", ${SPOT.mirror[0]}, ${SPOT.mirror[1] + 0.25}, nil, nil)
  puppet(self, "OwnerL", v.owners and "Owner" or nil, "o", ${S(SPOT.owners[0])}, ${S(SPOT.door)})
  puppet(self, "OwnerR", v.owners and "Owner" or nil, "o", ${S(SPOT.owners[1])}, ${S(SPOT.door)})
  puppet(self, "TiwaDesk", v.tiwa and "Tiwa Seated" or nil, "t", 6.5, 2.55)
  puppet(self, "Waiting", nil, "w", ${S(SPOT.waiting)}, ${S(SPOT.waiting)})
  puppet(self, "Shade", v.lingers and v.haunt and "Shade" or nil, "s", ${S(SPOT.figure)}, ${S(SPOT.figure)})
  puppet(self, "Envelope", v.envelope > 0 and "Red Envelope" or nil, "e", 7.4, 3.2, nil, nil)
  for i = 1, 5 do
    local q = QPOS[(v.qslot[i] or 0) + 1]
    puppet(self, "Queue" .. i, i <= v.nq and v.queue[i] or nil, v.queue[i], q[1], q[2], ${S(SPOT.door)})
  end
  for i = 1, 3 do
    local w = WPOS[i]
    puppet(self, "Waiter" .. i, i <= v.nw and v.waiters[i] or nil, v.waiters[i], w[1], w[2], w[1], w[2] + 1.6)
  end
  for i = 1, 6 do
    local on = i <= v.parcels
    local ghost = v.ghostParcel and i == v.parcels
    puppet(self, "Parcel" .. i, on and (ghost and "Parcel Cold" or "Parcel") or nil, ghost and "g" or "n", 14.5 + (i - 1) * 1.6, 8.6)
  end
  local k = math.min(1, dt * 3.2)
  for key, s in pairs(self.slots) do
    local o = s.obj
    local ox = o.x
    o.x = o.x + (s.tx - o.x) * k
    o.z = o.z + (s.tz - o.z) * k
    o.y = World.height(o.x, o.z)
    if math.abs(s.tx - ox) > 0.02 then o.flip = s.tx < ox end
    if key == "Reflection" then o.y = o.y + 0.55 end
    if key == "Shade" then
      o.y = o.y + math.sin(self.t * 2) * 0.04
      o.x = o.x + (math.floor(self.t * 9) % 3 - 1) * 0.02
      o.z = o.z + (math.floor(self.t * 0.5) % 2) * 0.12
    end
    -- natural motion: gait bounce while walking, slow breathing at rest, and a rare uncanny twitch when the shop feels wrong
    if key == "Customer" or key == "Courier" or string.sub(key, 1, 5) == "Owner" then
      local moving = math.abs(s.tx - o.x) > 0.03 or math.abs(s.tz - o.z) > 0.03
      if moving then o.y = o.y + math.abs(math.sin(self.t * 11 + #key)) * 0.07
      else
        o.y = o.y + math.sin(self.t * 1.7 + #key) * 0.012
        if key == "Customer" and (v.anomaly or 0) > 40 and (self.t * 0.37) % 1 < 0.04 then o.x = o.x + (math.floor(self.t * 30) % 2 == 0 and 0.05 or -0.05) end
      end
    end
  end
end

return M
`;

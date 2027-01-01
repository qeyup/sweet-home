[Sweet Home](../../README.md) › [Configuration](README.md) › House, rooms and furniture

# House, rooms and furniture

- [House](#house): floors, walls, doors, windows
- [Rooms](#rooms): shape, floor, devices, lights
- [Furniture](#furniture): every piece and its options
- [Parking and garden](#parking-and-garden)

The [card editor](../editor.md) draws all of this for you. Everything on this page goes under `house:`.

## House

| Option | Description |
|---|---|
| `rooms` | List of rooms, described below. Leave it out to build the house from your areas (one floor per Home Assistant floor). |
| `levels` | Floor names: `[{level: 0, name: Downstairs}, {level: 1, name: Upstairs}]` (default: the Home Assistant floor names) |
| `doorways` | `auto` puts a doorway in every wall between two rooms. By default walls stay closed until you add `doors` or `openings`. (The house built from your areas always gets doorways.) |
| `areas` | With automatic rooms: only these area ids |
| `auto_furniture` | Add furniture to every room based on its name, in English, Spanish (*Cocina*, *Baño*, *Dormitorio*…), French (*Cuisine*, *Salle de bain*, *Chambre*…), German (*Küche*, *Bad*, *Schlafzimmer*…), Italian (*Cucina*, *Bagno*, *Camera da letto*…), Dutch (*Keuken*, *Badkamer*, *Slaapkamer*…), Portuguese (*Cozinha*, *Banheiro*, *Quarto*…), Turkish (*Mutfak*, *Banyo*, *Yatak Odası*…) or Arabic (*المطبخ*, *الحمام*, *غرفة النوم*…) |
| `wall_height` | In metres (default 1.35, a cut-away dollhouse height) |
| `facade` | The outside of the outer walls: `brick` (salmon red), a colour (`'#e8d8c0'`), or `{material: brick, color: '#ffb896'}`. Left out: like the inside |
| `frames` | The colour of the window frames, skylights too (e.g. `white`) |
| `facing` | The compass direction the bottom of the plan faces, in degrees (north 0, east 90, south 180, west 270; default 180, a plan with north up): where the sun comes from (`environment`) |
| `storey_height` | From one floor to the next, in metres (default 2.7): how high the floors under the shown one are drawn with `floors_below: true` |
| `walls` | Your own wall segments `[x1, z1, x2, z2, type]`, where type is `w` (wall), `win` (window) or `rail` (glass railing). By default, walls are drawn around the rooms. |
| `extra_walls` | Walls that stand on their own, on top of the room walls: `from: [x, z]`, `to: [x, z]`, `type` (`wall`, `half`, `glass`, `fence` or `trellis`; a fence is 1.2 m high unless `height` says otherwise; a trellis is a square lattice between posts with a top rail, 1.8 m high, in `color`), `height` (m), `bow` (bends the wall into an arc: how many metres its middle moves to one side, negative for the other side), `level`. A plain `[x1, z1, x2, z2]` works too. Doors and openings cut them. |
| `roofs` | Roofs of curved clay tiles in `color`. Over a part of a lower floor that sticks out, seen with `floors_below`: `shape: lean_to`, `from`, `to`, `level`, `high` (the side it leans on: `n`, `e`, `s` or `w`), `eave` (height of its low side, default 2.4), `pitch` (default 15), `overhang`. Sloped roofs, for an attic: `from: [x, z]`, `to: [x, z]` (its floor, wall to wall), `level` (default the top floor), `pitch` (degrees, default 45), `eave` (height of the low walls, default 0.7 m), `ridge` (`x` or `z`: the way the ridge runs, default the long side), `ceiling` (height of the flat ceiling under the ridge: draws the tie beams), `overhang` (default 0.3 m), `thickness`, `color`, `own_floor` (`true` or a name, on the top floor: the roof becomes a floor of its own over the attic, shown whole with its solar panels, and the attic shows without it) and `windows`: skylights `{side: n/s (or w/e), from, to, low, high}`, from–to along the ridge, low–high the heights of the glass. What stands between you and the rooms turns see-through; from straight above the roof is hidden |
| `openings` | Gaps in the automatic walls `[x1, z1, x2, z2]`, plus the floor as a 5th item when it isn't the ground floor |
| `open_plan` | Pairs of rooms with no wall between them: `[[kitchen, living_room]]` |
| `windows` | Window segments on the automatic outer walls (`[x1, z1, x2, z2, level, sill, top]`). `sill` (optional) is the height of the bottom of the glass in metres, default 0.75; 0 is a floor-length window. `top` (optional) is where the glass ends, default the top of the wall; a lower top leaves a lintel above the window (card editor: Doors & windows → tap the window → Bottom / Top of the glass) |
| `doors` | Doors: `from: [x, z]`, `to: [x, z]`, `entity` (contact sensor: the door swings open while it is open; without one the door stays shut), `side` (1 / −1: which way it swings), `main` (the front door: more panels, a pull bar and a lock), `side_leaf` (a second, narrow leaf that stays shut, at `to`: its width in metres), `level`, `gate: true` (a gate leaf instead of a door; `height`, default 1.25 m; `entity` can be a cover too), `garage: true` (a roller garage door that rolls up while its sensor or cover says open), `style`: `glass` (a framed glass door that swings) or `sliding` (a sliding glass door: two glass panes, the one at `to` slides in front of the one at `from` while it is open; card editor: tap the door → Type), `color` (`"#ffffff"`: the leaf, a glass door's frame, a gate's bars or a garage door's curtain; not set: brown wood, a dark frame, a light grey curtain; card editor: tap the door → Color, with the code to copy onto other doors), `material`: `oak`, `pine`, `walnut`, `dark` (dark wood), `planks` (wood planks), `painted` or `metal` (card editor: tap the door → Material); each has its own color, and `color` gives it another while its grain stays. Light from a lit room shows through a glass door even while it is shut. A door cuts its own gap in the wall; one placed up to 0.4 m off a wall is moved onto it. |
| `door_info` | Names and timeout sensors for doors in the room popup (`entity`, `name`, `timeout`) |
| `lock_badges` | Small 3D badges for locks: `lock`, `x`, `z`, `y`, `axis`, `level`, `name` (shown above the badge; default the lock's name), `label: false` (no name). Tap the name for the lock's details; while the dashboard is edited, its pencil renames the badge (this dashboard only). |
| `furniture` | Furniture anywhere in the house (the same pieces as in rooms) |
| `twins` | Digital twins: `id`, `type` (a furniture type), `name`, `sensors` (by what they tell). A piece shows one with `twin: <id>`, in place of `entity` / `entities`. A light: `sensors: { state: binary_sensor.lamp, switch: switch.lamp }`; a TV: `media`, `power`; an appliance: `state`, `power`, `door`, `temperature`; a camera: `camera`, `motion`, `person`, `dog`, `cat`; `more`: others shown when it is tapped `card`: what a tap on it opens (see [A twin's card](#a-twins-card)) |
| `type: gltf`, `url`, `scale`, `rotation`, `offset`, `mesh_rooms` | Use your own 3D file instead of the drawn walls. See [examples/gltf.yaml](../../examples/gltf.yaml). |

Coordinates are in metres. **x** runs to the east (right) and **z** to the south (down the screen). The plan is
shifted so that it starts at 0.

## Rooms

Each item of `house.rooms`:

```yaml
- area: bedroom               # devices in this area are found automatically
  name: Main Bedroom          # default: the area name
  rects: [[0, 5, 5, 9]]       # one or more [x1, z1, x2, z2] (two that touch make an L, with no wall between them)
  # or an outline, for slanted and curved walls: the corners in order. A third number bends the wall that starts
  # at that corner into an arc (metres its middle bows out of the room; negative: into the room).
  # points: [[0, 5], [5, 5], [5, 9], [1.2, 9], [0, 7.8, 0.7]]   # a cut corner and a curved wall
  # points: [[0, 7, 2], [4, 7, 2]]                              # two bent corners make a round room
  icon: mdi:bed
  floor: carpet               # wood, tile, marble, carpet, stone, grass, asphalt (parking), and for gardens patio,
                              # slabs, gravel, bark, soil, decking, terracotta (red clay tiles), pavers (grey blocks)
  floor_color: '#1b2f5e'      # the floor's colour, whatever its texture; without it, the texture's own
  outdoor: false
  elevation: -0.3             # an outdoor area lower (or higher) than the house's floor, in metres; its furniture stands on it.
                              # Areas at different heights side by side make steps. rail_elevation: its railing's own height
  garden_walls: we            # an outdoor area: solid walls (in the house's facade) instead of railings on these sides
                              # (n, e, s, w; true: all), or {sides: we, height: 1.35}
  walls: false                # no walls or railing of its own (a garden, a lawn, a yard); its neighbours keep theirs
  garage: building            # a garage with walls and a car in it; `open`: a parking space outside, with no walls
  level: 1                    # the floor (default 0, the ground floor)
  stairs: true                # a flight of stairs, set by the floors: up from the lowest floor, down from the top
                              # one, both ways in between (one up, one down into a stairwell). Or: both, up, down;
                              # false: none. Rooms named "Stairs" get them on their own. With one floor (a flat in a
                              # building) they go both ways. The flight going down shows only through its hole in the
                              # floor, so nothing hangs below the house.
  furniture: [...]            # or `false` for none
  # overrides for what was discovered:
  lights: [light.bedroom]
  temperature: sensor.bedroom_temperature   # or a weather entity (weather.home: the temperature now), for a garden or a street
  humidity: sensor.bedroom_humidity
  motion: [binary_sensor.bedroom_motion]
  count: sensor.bedroom_person_count     # "People Detected" in the room's panel: one sensor or a list, no template sensor
                                         # needed. A count (Frigate's person count of a camera or zone, an mmWave
                                         # sensor's target count, a people counter), an on / off person or presence
                                         # sensor (shows Detected / None), or a phone's room sensor (Bermuda, ESPresense:
                                         # its state is the room's name). Not set: the counts found in the area;
                                         # `false` hides it. Counts of the same room are not added up (the highest one
                                         # shows); phones are. Card editor: the room → Devices → Add
  climate: climate.bedroom_ac
  media: media_player.bedroom_tv
  plugs: [switch.bedside_plug]
  exclude_appliances: [Mi Kettle]        # appliances of the area left out of this room's panel, by device name or ID
  appliances: false                      # no Appliances in this room's panel (see Device cards below)
  entities: [cover.bedroom_blinds, script.good_night]   # anything else, under "Other"
                                         # (a cover that can be set to a position gets a slider and a stop button)
                                         # (default: blinds, plain switches, valves… found in the area)
  light_fx: {light.bedroom_led: strip}   # center, pendant (hanging light: over the room's table unless placed),
                                         # spots, strip or tv (tv: glows around the room's TV piece); garden lights:
                                         # pedestal (a short post), wall (a wall lantern) or uplight (set in the ground,
                                         # a beam going up), placed like ceiling lights with light_place
                                         # (a ceiling light that reports a color, rgb_color, glows in it, and the
                                         # floor takes the color of the ceiling and hanging lights; others keep
                                         # the warm glow)
  light_names: {light.bedroom_led: LED Strip}
  names: {script.good_night: Bedtime}    # names for this card only: they replace the entity's name everywhere on
                                         # the dashboard (renaming in the card editor or the popup writes these)
  color_lights: [light.bedroom_led]      # show color swatches
  simple_lights: [light.tv_backlight]    # on/off only
  strip_sides: nes                       # walls that have the LED strip (an outline room: all of its walls)
  strip_mode: walls                      # stop the strip where a wall is missing (doors, openings); default: full side
  strip_runs: {light.bench_led: {from: [1, 4.6], to: [4, 4.6], height: 0.5}}
                                         # a strip along one stretch instead of the walls (behind a sofa, under a bench,
                                         # along a shelf), `height` m up (default 0.9). Card editor: Devices → the strip
                                         # → Runs along → One stretch drawn on the plan, then drag on the plan
  light_place: {light.spots_a: w, light.ceiling: [2, 3], light.spots_b: [[4, 1], [5, 1]]}
                                         # where a light goes: c (middle / whole room / all walls), n, s, e, w (a half;
                                         # a strip: that wall), nw, ne, sw, se (a quarter; a strip: those two walls), or
                                         # exact points in metres: [x, z] for a ceiling light, [[x, z], …] for each spot
                                         # (card editor: "Exact spot(s) on the plan", then tap the plan). Two lights of a
                                         # kind never share a place; one with none gets a free place on its own
  ac: {x: 0.2, z: 6, dx: 1, dz: 0}       # where the AC unit hangs and which way it blows
  anchor: [2.5, 7]                       # label position
  label: false                           # no label on the 3D view (it shows only while the room is selected;
                                         # card editor: room → Label on the 3D view). Labels that overlap a more
                                         # important one (selected, motion, lit, bigger room) fade back on their own
  lights_switch: false                   # with the top-level lights_switch on: no All on / All off button in this
                                         # room's pop-up (or, in edit mode, the eye by Lights in the room)
```


## A twin's card

A tap on a digital twin opens its card. Without `card` it lists the twin's sensors and the other entities of their device (a camera opens its
live picture and an appliance its device card, as always). With `card.items` it shows what you choose:

```yaml
house:
  twins:
    - id: pc
      type: pc
      name: PC
      sensors: { power: sensor.pc_power }
      card:
        title: Tower            # empty: the twin's name
        columns: 2              # 1 (default), 2 or 3
        items:
          - entity: sensor.pc_power
            show: graph         # row (default), big, graph (hours: 24) or bar (min: 0, max: 100)
            full: true          # the whole width
          - entity: switch.pc_plug
            name: Plug
            icon: mdi:power-socket-eu
          - light.desk          # an entity alone is a row
          - heading: Comfort
          - type: thermostat    # any Home Assistant card; { card: {…}, full: false } to have it in one column
            entity: climate.attic
```

A row has the controls of its entity (a switch, a thermostat's target, a cover's buttons); a tap on its name opens Home Assistant's details.

`schedule` on the twin gives its switches two rows under them, **Turn on in… / Turn off in…** and **Weekly schedule**, with its own card or the automatic one:

```yaml
    - id: heater
      type: radiator
      sensors: { state: switch.heater_plug }
      schedule: [switch.heater_plug]   # lights, switches, fans, humidifiers, sirens, input_booleans; true: all of the card's
```

**Turn on in… / Turn off in…** is one pending order, the other way from how the switch is now: a countdown (up to 24 hours) or a time. A new
one replaces it, a button cancels it, and so does turning the switch on or off in its card before the time. Changed in any other way (the plug's
button, the weekly schedule, an automation), it stays. **Weekly schedule** lists the times set for the days you pick, as
many as you want. The [Scheduler](https://github.com/nielsfaber/scheduler-component) integration, from HACS, has to be installed: it does them,
whether the card is open or not. What is set here is in the Scheduler card too, and the other way round. An order that was missed
(Home Assistant was off) is not done later: it is listed as not done until you remove it. Times are in Home Assistant's time zone. In the 3D view, a device with something pending has an icon over it: an hourglass (countdown), a clock (at
a time) or a calendar (weekly), also for what was set in the Scheduler card, where a countdown counts as a time.

## Furniture

Each piece has a `type` plus a position. `x`, `z` give the centre; `from` and `to` give the corners. Colors are `#hex`.

Any piece can be linked to entities with `entity` (or `entities` for several), plus an optional `name`. A linked
piece can be tapped in the 3D view: its room opens with the piece and its entities at the top. It also gets a small
badge, which shows the entity's icon while it is on or while its room is open. `badge: false` hides the badge.

```yaml
furniture:
  - { type: bed, x: 3, z: 7.8, head: s, entities: [light.bedside_left, light.bedside_right] }
  - { type: lamp, x: 1.6, z: 8.5, entity: light.reading_lamp }
  - { type: fan, x: 3, z: 6.8, entity: fan.bedroom }
  - { type: marker, name: Window sensor, x: 0.3, z: 6, entity: binary_sensor.bedroom_window }
  - { type: box, name: Coffee corner, x: 9.4, z: 1.4, w: 0.8, d: 0.6, h: 0.9, entity: switch.coffee_machine }
```

| type | Options |
|---|---|
| `box` | `x z w d h y color material top_material top roughness metalness opacity emissive`: a cabinet; `material`: `oak`, `pine`, `walnut`, `dark`, `planks`, `painted`, `metal`, `marble`, `granite` or `black_granite` (its color is the material's until you give one); `top_material` / `top`: a top of another material / color |
| `block` | `from to h y color material top_material top`: a counter; materials as for `box`, for example `material: walnut` with `top_material: marble` |
| `rug` | `x z w d color` |
| `table` | `x z w d h top leg top_material material style facing`: `style: wall` is a table fixed to the wall, on one wide leg, with cut corners; it comes out of the wall towards `facing`; `top` and `leg` are colors; `top_material` and `material` (the legs) as for `box` |
| `chair` | `x z face (n/s/e/w) style color seat material`: `style: wood` has four legs, a cushion (`seat`) and a back, in a `material` as for `box` (`oak` by default); `style: office` stands on castors, with armrests |
| `group` | `x z facing (n/s/e/w) icon parts`: one piece made of simple shapes. `parts` is a list of `box`, `cylinder` and `ball` with their own options, their `x` and `z` in metres from the group's own, as it stands facing south. Linked to an entity, `on_state` is the state in which it is on (`'off'` for a switch that blocks a boiler): its `emissive` parts and a glow around it light up then, and stay dark otherwise |
| `sofa` | `from to back (n/s/e/w) color cushion pillow arms (both/start/end/none)` |
| `bed` | `x z width length head (n/s/e/w) frame duvet headboard pillow house_headboard` |
| `nightstand` | `x z w d h facing (n/s/e/w: where the drawers look) drawers (1-4) lamp (false hides it) color top handle shade entity plug power charging_w`: a bedside table with a table lamp that glows with its light. With `plug` (a phone charger's smart plug), a phone lies on top while it charges: while the plug draws more than `charging_w` (1.5 W) on `power`. `power` is found from the plug's own device when left out; with no power sensor, plug on means charging. Automatic bedrooms get one each side of the bed. |
| `plant` | `x z size kind y color stems`: `kind` is `pot` (a potted plant, the default), `palm` (a fan palm; `stems` above 1 makes a clump), `banana`, `fern`, `shrub` or `grass` (ornamental grass); `color` tints the leaves; `y` lifts it, and a plant in a raised bed (no `y`) sits on the bed's fill |
| `cylinder`, `ball` | `x z radius h y color` |
| `tv` | `x z w h y facing entity`: the screen lights up while the TV is on, and flickers while it plays. When its player does not tell (it stays off), link its plug's power sensor too (`entities`): on above 5 W |
| `charger` | `x z y plug power charging_w color phone_color`: a charging pad; the phone on it shows (and glows) only while it charges, as for `nightstand` |
| `stairs` | `from to axis (x/z) reverse mode (up/down/split) steps motion`: a flight climbs along +x or +z (`axis`); `reverse: true` (or `from` past `to` along the climb) turns it round to climb toward -x or -z. In the card editor, Turn steps it round all four ways. `shape: u` makes two flights with a landing between them: out from the start, round the landing, back on the other side; `steps` is then per flight (default 7), `landing` the landing's depth (default half the width), `turn: left/right` which way it turns going up (default right) |
| `lamp` | `x z h size color shade entity`: the shade glows in the light's color and brightness |
| `fan` | `x z y radius color blade entity`: a ceiling fan whose blades turn at the fan's speed |
| `marker` | `x z y color entity`: a device with no furniture (a sensor, a plug): a dot that lights up while it is on |
| `blinds` | `from to y h color shade entity`: a blind along a window that rolls down with the cover's position |
| `curtain` | `from to y h side inset color rod entity`: curtains on a rod over a window, whose pleated panels slide to the sides as the cover opens (they follow its position). `side`: `both` (two panels, default), `start` or `end` (one panel); `y`: the rod's height; `inset`: how far into the room it hangs (default 0.08 m). In the card editor, curtains (and blinds) placed near a window fit it by themselves |
| `vacuum` | `x z color entity`: a dock and a robot that drives around the room while it cleans and goes back after |
| `car` | `x z facing (n/e/s/w: where its front points) color style length width bay entity parked_state`: a car in a painted bay (`style: suv`: a tall one, like a Hyundai Tucson) (`bay: false`: no bay, e.g. at the side of a street). With a sensor it is there only while it is parked, and drives in / off when that changes: a binary sensor that is on, a tracker or person at `home`, or a state like `parked` (`parked_state` sets the exact state, or several with commas: `connected, charging`; in the card editor once a sensor is linked). |
| `ac` | `x z style (wall/cassette/floor) facing (n/e/s/w: where it blows) color y entity`: an AC unit that glows and blows air in its mode's color while its climate entity runs. With no entity it uses its room's. A room with an `ac` piece has no automatic unit; in the editor a wall unit turns to blow away from the wall it is put against. |
| `toilet` | `x z w d facing color seat` |
| `sink` | `x z w d h facing color top entity`: a vanity with a basin, tap and mirror; the mirror glows while its light is on |
| `shower` | `x z w d facing entity`: a tray with glass; steam rises while a switch / water heater is on, or a humidity sensor is above 70 % |
| `bathtub` | `x z w d facing water (false: empty)` |
| `washer` | `x z w d h facing entity`: a front-loader whose drum turns while it runs (a power sensor above 5 W, minutes left, or a running / on state) |
| `fridge` | `x z w d h facing style color entity`: `style` is `bottom` (freezer below, the default), `top` (freezer on top), `side` (side by side) or `single` (one door). Its door opens while a linked door sensor is on |
| `freezer` | `x z w d h facing style color entity`: `style` is `upright` (default) or `chest`; its door or lid opens with a door sensor, as for `fridge` |
| `oven` | `x z w d h y facing style hob color entity`: a `range` (an oven with a hob on top, the default) or a `built-in` oven; the window and hob glow while it runs, and its display shows its temperature (a linked °C / °F sensor). A range in a counter takes the counter's height |
| `cooktop` | `x z w d y facing hob color entity`: `hob` is `induction` (glass, the default) or `gas`; the zones or flames light up while it runs |
| `hood` | `x z w d y facing style color entity`: an extractor hood, `chimney` (default) or `slim`: steam rises to it while its fan or switch is on, and its light glows (with its `light` entity, when one is linked) |
| `dishwasher` | `x z w d h facing color entity`: its display and a spot on the floor light up while it runs |
| `dryer` | `x z w d h y facing color entity`: its drum turns while it runs; put over a washing machine, it stands on it |
| `airfryer` | `x z w d h y facing color entity`: its display glows while it runs |
| `coffee` | `x z w d h y facing style color entity`: an `espresso` machine (default) or a filter coffee maker (`drip`); steam while it runs |
| `kettle` | `x z h y color entity`: a lit ring and steam while it heats |
| `fireplace` | `x z w d h y facing style fuel color top lit entity`: `style` is `mantel` (a mantelpiece, the default; `top` is its shelf's color), `linear` (wide and modern, on the wall) or `stove`; `fuel` is `logs`, `crystals` or `stones`. Its flames and the light they throw follow its device's settings, see [Fireplaces](#fireplaces). `lit: true`: burns all the time, for a real fire with nothing to link |
| `towel` | `x z w y facing color entity`: a towel warmer whose rails glow warm while it is on |
| `radiator` | `x z w d h y facing color entity`: a column radiator that glows, with warm air rising from it, while its thermostat is heating (`hvac_action`) or its switch or valve is on; a thermostat that waits glows faintly |
| `floorheat` | `entity color` (or `from to` for a part of the room, or `pipes: [[x, z], …]`, the pipes' own way in plan metres, through several rooms if need be): underfloor heating. Its pipes fill the whole room, whatever its shape, and glow and flow while it heats, as for `radiator`; while it is off they are hidden |
| `camera` | `x z y facing aim tilt fov reach entities camera`: a security camera, on a wall, or hung from the ceiling with `mount: ceiling` (outside, under a floor that sticks out: with `floors_below` it hangs right there). A tap opens its live picture: `camera`, or the camera entity its sensors belong to (`camera.patio` for `binary_sensor.patio_motion`, or the one on the same device). With Frigate, `stream` is the go2rtc stream to show (e.g. `patio_main`): it plays in the card's own window through Frigate's integration, as in the Frigate card, with no other port to open. `facing` is the side its wall looks to (`n`, `e`, `s`, `w`, or degrees on a slanted wall); `aim` turns its head (degrees like a compass: 0 north, 90 east), `tilt` is how far down it looks (degrees, 15) and `fov` is how wide it sees, in degrees. In the card editor it goes along the walls as it is dragged (from an empty spot too), slanted ones included, a corner makes it look along the middle of it, and the green dot sets where it looks and how far. Give it its binary sensors: the floor in front of it (`reach`, 2.6 m) glows while it sees motion, and a person, a dog or a cat stands there while it detects one. Which sensor is which comes from the ids (`…_person_occupancy`, `…_motion`), or set `person`, `dog`, `cat`, `motion` |
| `thermometer` | `x z w h y facing entity`: a wall thermometer or thermostat with its reading on it (`facing` also in degrees like a compass, for a slanted wall: 135 is south-east; temperature, and humidity when linked); a thermostat turns orange while it heats |
| `pc` | `x z w d y style facing color entity`: a computer (monitor, keyboard and tower, or `style: tower`, only the tower). Its screen and its lights shine while it is on: a power sensor decides when linked (above 5 W), else its switch, tracker or status. With no `y` it stands on the table under it |
| `router` | `x z w y style facing color entity`: a router with antennas, on a table or (`style: wall`) upright on a wall: green lights and radio waves while its connection sensor or tracker says it is online, a blinking red light while it is down. With no `y` it stands on the piece under it |
| `irrigation` | `x z w y facing color entities`: an irrigation controller on a wall. Link its valves or switches, one per zone: a light per open zone, how many on its screen, and water runs down its pipes. Switches that only set it up (rain delay, schedule…) are not zones |
| `solar` | `x z w d y facing tilt entity`: solar panels, as many as fit in `w` × `d` (as seen from above). Under a sloped roof (put them in the attic's room) they lie on its slope, above that spot; with no such roof, or with `y`, they stand on the ground or a flat roof, tilted `tilt` degrees (30) towards `facing`. To lay them out one by one, around skylights for example: `panels: [[x, z], [x, z, h], …]`, metres from the piece's `x` and `z`, `h` for a panel on its long side, each `panel_size` (`[1, 1.7]`); they stay one piece. They shine more the more their power sensor (W or kW) reads, about 400 W a panel at the most |
| `inverter` | `x z w y facing color entities`: a solar inverter on a wall. Its screen shows its first power sensor, its light is green while it makes power and blinks red when its status or a problem sensor reports a fault |
| `meter` | `x z w y facing color export_positive entity`: the electricity box on an outside wall. Its screen shows its power sensor; lights run along its cable towards the house while it imports (blue) and away from it while it exports (green). `export_positive: true` when the sensor is positive while exporting |
| `tree` | `x z size color trunk` |
| `hedge` | `from to h color` |
| `pool` | `from to color` |
| `sprinkler` | `x z radius entity`: sprays water in 3D while its valve or switch is on |
| `path` | `from to` (or `x z w d`) `surface h`: a path, paving or a patio, a thin slab of its `surface`: `patio`, `slabs`, `stone`, `gravel`, `bark`, `soil`, `decking`, `terracotta`, `pavers` or `grass`; `surface_color: '#rrggbb'`: that texture in another colour |
| `planter` | `from to` (or `x z w d`) `h edge fill color`: a raised bed, a timber border (`color`, `edge` thick) round a bed of `fill` (a surface, default bark; `fill_color`: in another colour), `h` high (0.45 m). Plants and garden lights in it sit on top |
| `bench` | `from to` (or `x z w d`) `h back (n/s/e/w/none) back_h color`: a built-in timber bench with slats, its back on the `back` side |
| `picnic` | `from to` (or `x z w d`) `color`: a picnic table with a bench along each long side |
| `shed` | `from to` (or `x z w d`) `h facing (n/s/e/w: the door's side) color roof door`: a timber garden shed with an overhanging roof |
| `bbq` | `x z color`: a kettle barbecue on a stand |
| all types | `entity` / `entities`, `name`, `badge` |

`facing` is the side a piece's front looks to; `w` and `d` are its size along x and z. In the editor, a toilet, sink, washer…
placed near a wall sits flat against it and turns to face into the room. Automatic bathrooms get a toilet, a sink and a
bathtub (or a shower when the room is small); laundries get a washing machine and a dryer.

An appliance **runs** while a linked plug or switch is on, a power sensor reads above 5 W (or 0.005 kW), a sensor counts
minutes left, or a status sensor says so (`running`, `Run`, `heating`, `brewing`…). Other readings (°C, %, kWh) show in its popup and change
nothing in 3D. A cooktop, air fryer, coffee machine or kettle with no `y` sits on the counter, table or low appliance under it.

```yaml
furniture:
  - { type: block, x: 2, z: 0.4, w: 3.6, d: 0.6, h: 0.9 }
  - { type: oven, x: 2, z: 0.4, facing: s, hob: gas, entity: sensor.oven_operation_state }
  - { type: hood, x: 2, z: 0.35, facing: s, entities: [fan.hood, light.hood] }
  - { type: dishwasher, x: 1.3, z: 0.4, facing: s, entity: sensor.dishwasher_power }
  - { type: kettle, x: 0.5, z: 0.4, entity: switch.kettle }
  - { type: fridge, x: 4.2, z: 0.45, facing: s, style: side, w: 0.9, entities: [binary_sensor.fridge_door, sensor.fridge_temperature] }
```

A `car` can also show its own sensors: what is open on it, and the cable to its charger.

```yaml
- type: car
  x: 5
  z: 2
  style: suv
  entity: binary_sensor.car_plugged_in          # the car is there while this is on
  doors: { front_left: binary_sensor.door_fl, front_right: binary_sensor.door_fr, rear_left: binary_sensor.door_rl, rear_right: binary_sensor.door_rr }
  windows: { front_left: binary_sensor.window_fl }   # the same four names
  boot: binary_sensor.trunk
  bonnet: binary_sensor.hood
  sunroof: binary_sensor.sunroof
  plug: binary_sensor.car_plugged_in            # the cable hangs between the charger and the car
  charging: binary_sensor.car_charging          # the cable glows green
  wallbox: [7.5, 1, 1, s]                       # where the charger is: x, z, height, the way it faces
  door_angle: [60, 18]                          # how far the doors open, in degrees (left, right): less next to a wall
  port_side: right                              # the side of the car with the socket
```

### Fireplaces

Link any one entity of the fireplace (its switch, its thermostat…): the card follows its whole device. With nothing linked, it
follows the only fireplace found in the room's area. In 3D and on its card:

| Setting in Home Assistant | What you see |
| --- | --- |
| on / off (a switch, a flame sensor, a stove's status, a thermostat that heats) | the fire is lit or out; a stove lighting up burns low |
| flame height, level or power (a number or a list) | the height of the flames, and how far their light reaches |
| flame color (a list, or a color light) | the color of the flames and of the light on the room; two colors burn side by side, *multi* goes round |
| flame speed, flame brightness | how fast they move and flicker, how bright they are |
| front burner | the front row of flames |
| ember / fuel bed (a light, a color, a level) | the glow under the flames; with none of its own, it glows with them |
| the light (overhead light, downlight, lights) | the lamp in its top, with its color and brightness |
| pilot light | a small blue flame while the fire is out |

A tap opens its own card: the same fire, then on / off, flame height, speed, brightness and color, front burner, pilot, embers, light,
thermostat, fan, the time it goes out, problems, and whatever else its integration gives. Lighting it (or its thermostat) asks for a
second tap; putting it out takes one.

Recognised by themselves: IntelliFire (also Quadra-Fire, Monessen, Vermont Castings), Proflame 2, Escea, Flame Connect (Dimplex, Faber),
Planika, and pellet and wood stoves (Palazzetti, Fumis, Ecoforest, Hase). Others are recognised by a flame setting (height, level, speed,
color), or by their name when they can heat. A smart plug, or a color light put in a fireplace, works too: link it to the piece.

```yaml
furniture:
  - { type: fireplace, x: 2, z: 0.3, facing: s, entity: switch.living_room_fireplace_flame }
  - { type: fireplace, x: 5, z: 0.2, facing: s, style: linear, fuel: crystals, entity: light.fireplace_flame }
  - { type: fireplace, x: 8, z: 0.3, facing: s, style: stove, color: '#7f1d1d', lit: true }
```

### Device cards

An appliance has its own card: tap it in 3D, or its row under **Appliances** in the room's panel. The card is filled from what
the brand's integration gives Home Assistant, so it differs from one appliance to the next:

- what it is doing, the program and phase, the time left, when it is done and how far it is;
- open doors and anything that needs attention (salt, rinse aid, an empty water tank, a filter to change, a fault);
- temperatures, with − and + where they can be set (each compartment of a fridge);
- the program, Start, Pause and Stop (Start and Stop ask for a second tap; Pause and Resume act at once), and its options;
- energy, water, counters and care, then every other detail.

Refrigerators, freezers, wine coolers, dishwashers, washing machines, dryers, ovens, microwaves, cooktops, hoods, air fryers,
multicookers, coffee machines, kettles, robot vacuums, air purifiers, humidifiers, dehumidifiers and [fireplaces](#fireplaces) are recognised. Known by
their integration: Samsung SmartThings, Home Connect (Bosch, Siemens, Neff, Gaggenau), LG ThinQ, Miele, Electrolux / AEG,
Whirlpool, VeSync (Cosori), Midea, Liebherr, La Marzocco, Tuya and Matter. Others (Xiaomi, Haier, GE…) are read from the names and
readings of their entities. Which buttons there are depends on the integration and on the appliance: many only start from a
distance once *remote start* is switched on at the appliance.

- An appliance piece with no entity follows the only device of its kind in the room's area. With none or several, link it yourself:
  any one entity of the device is enough for its card.
- An appliance on a smart plug shows the plug's switch, power and energy: link the piece to the plug.
- An appliance's own thermometer, thermostat, fan, door and lamp are no longer taken for the room's (a hood's light still is). To
  have one there, add it to the room yourself.
- To take one out of a room's panel, use its ✕ in the card editor (the room's **Devices**), or list it in the room's
  `exclude_appliances` (device name or ID). A furniture piece with no entity no longer follows it; an appliance that a piece is
  linked to keeps its row. `appliances: false` in a room hides all its Appliances rows. `device_cards: false` at the top level (card editor: **Look & access**)
  switches the cards off: a tap opens the room as before.

### Move furniture in 3D

While the dashboard is in edit mode, admins get a **move** button on the 3D view. Turn it on and drag pieces across the floor.
While the card editor is open, each move goes through it (with undo). Otherwise it is saved straight into the
dashboard. Pieces from the automatic set can be moved once their room has its own furniture (card editor → Furniture).

### Icons

Switches, fans, plugs, modes, scripts and phone buttons get an icon that suits their name (a fan, a water heater,
a guest mode…), in English or Arabic; a fan's icon turns while it is on. `smart_icons: false` (Look & access → *Automatic icons*
off) uses the icons set in Home Assistant instead. An icon you set in the card always wins.

## Parking and garden

- **Parking**: a room named Garage, Parking, Carport or Driveway gets an asphalt floor (or pick *Parking (asphalt)*
  as its floor). Outdoors on the ground floor it has a low kerb around it instead of a railing; `walls: false` leaves the kerb out. Add a **Car** in the card editor (Furniture), pick its color, and link the sensor that says the car
  is home: an occupancy or presence binary sensor from a camera, a `device_tracker` of the car, or a template sensor.
- **Garden**: draw a room for it, tick *Outdoor* and pick the *Grass* floor (rooms named Garden or Yard do this on
  their own). Add trees, hedges, a pool, plants and **sprinklers** in the card editor, and paths and patios (*Path /
  paving*, with its surface), raised beds, a bench, a picnic table, a shed and a BBQ: an outdoor room's Furniture step lists
  them first. Fences and trellis fences are separate walls (Shape → Draw with: Separate walls). Link each sprinkler to its
  irrigation valve or switch: it sprays water in 3D while the valve is open. The valves, their schedule and the water
  tank are on the **Water & Garden** tab (Tabs & panels → Irrigation and Water in the card editor).

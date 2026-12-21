# Last Watch · Blackwood County

[Play The Last Broadcast](http://127.0.0.1:5173/) · [Opening chapter and controls](CHAPTER-01.md) · [Game design and roadmap](docs/blackwood/README.md) · [Map editor](atlas/README.md)

Choose a survivor, name and outfit, then begin in Ward 03 at St. Alden Hospital at 06:12. Escape into the full 6 × 6 km county and reach Mara at Waterworks. Take Laurel Avenue east, follow the western bypass or explore on your own. The former sandbox, vehicle-start and survey URLs all open this story.

| Key | Action |
| --- | --- |
| WASD, Shift, C, Space, V | Move, sprint, crouch, jump or wave. Space also skips the opening shot. |
| E | Interact, collect supplies, enter a vehicle or get out once slow. |
| Left click, 1–4 | Attack, chop a tree with an axe, or switch weapons with the number keys. |
| I, 5–6 | Manage inventory or use a bound supply. |
| M | Switch between the hospital plan and the county map. Zoom in to find parked vehicles. |
| L | Toggle the flashlight or the Ranger’s headlights. A full day takes 30 minutes. |
| B | Choose a building piece. Rotate with R, place with left click or E, undo with Z and finish with X. |

## Leaving St. Alden

Outside the emergency exit, look left beyond the ambulance for the Ranger. Pick up the salvaged timber nearby. Use W to accelerate, A/D to steer and S to brake and reverse. Hold W and S together to stop. Impacts damage the car and can knock infected aside or fell trees. Stop and press T in the driver’s seat to spend two wood and repair up to 25 condition. The engine and impact sounds pause with the game.

The Marshstalker ATV and an axe are on the right. Hold Shift to boost, S to brake and R to reverse. Park outside the safe zone and approach Gate 07 on foot. The minimap shows vehicles in blue, infected in red and the next objective in amber.

Each tree takes three axe strikes and yields three wood. Build on clear terrain outside the hospital and refuges. Use E beside a storage chest to transfer items or beside a camp bed to rest. Look for weapons, food and equipment at aid caches.

## Story developer tools

Run `npm run dev` and spawn as a survivor. Press **F2** or choose **Developer tools** while paused. Use **F2** or **Escape** to resume. These controls are absent from production builds.

| Panel | Controls |
| --- | --- |
| Survivor | Toggle god mode, unlimited needs, stealth or one-hit melee. Change movement speed, restore or damage health, equip a survival kit, add wood or give items. |
| Travel | Jump to a chapter scene to set its doors and objective. Travel to a refuge or enter X/Z to move without changing the objective. Shift-click the county map to select a destination, then choose Teleport. Go back returns to the previous position. |
| Infected | Freeze encounters, spawn a chosen type in front of you or clear enemies within 50 m. Refuges stay protected. |
| World | Set or freeze the hour, repair or damage the Ranger, bring either vehicle to clear ground, go to a parked vehicle or copy coordinates. |

Turn on **Fly through walls** under Travel, resume and use WASD, Space to rise, C to descend and Shift to boost. Open F2 again and switch flight off to land. Exit vehicles before flying or teleporting.

**F3** toggles FPS, draw calls, triangles, tile count and position. **F4** hides the HUD for screenshots. Viewing the tools, using F3/F4 and copying coordinates keep saving enabled. The first gameplay override disables saves until reload, including after toggling the override off. Reload to return to the last normal account save or start over as a guest. Run `npm run test:tools` to check the panel against a simulated signed-in game.

## Progress

Guest appearance is remembered locally. Guest progress lasts until reload. Signed-in characters resume from a separate `story` account section including inventory, quests, lighting, vehicles, construction, picked-up items, cut trees and infected health. Death restarts the chapter. Existing seeded worlds are preserved in their original sections. They cannot be played from this branch. This branch needs its matching account server to save the new section.

## Run locally

The development [Survivor studio](http://127.0.0.1:5173/casting.html) adds camera, slow motion, backpack and shortlist controls. [Asset sources and rebuild instructions](assets/casting/README.md). After a build, run `node scripts/test-survivors.mjs` to check the ten playable characters and simulated save round trips, and `node scripts/test-casting.mjs` to check all 160 studio previews.

```bash
npm ci
npm run db:local  # optional, requires PostgreSQL tools on PATH
npm run dev
```

Open [localhost:5173](http://127.0.0.1:5173/). To create a production build in `dist/`, run `npm run build`.

Run `npm test` for generation, construction, map and terrain unit tests and the browser gameplay suite. Use `npm run test:unit` to run only the Node tests. The test starts a temporary Vite server and uses installed Edge on Windows or Chrome elsewhere. Set `BROWSER_PATH` to use another Chromium executable.

Run `npm run test:chapter` for the walking routes and delivery mission and `npm run test:motor` for the vehicle, building, storage and save checks. The old map and free camera are isolated in regression fixtures, with no playable links. The original seed and content notes below describe those archived systems and their assets.

<details>
<summary>Legacy world documentation and developer reference</summary>

## Seeded worlds and shelters

On the [home screen](http://127.0.0.1:5173/), choose **Sign in / Register** to create a personal world. Each account gets a unique seed. The game saves every seven seconds during play and on pause. Press **Esc** and check **Save** before leaving. Guest sessions and preview links are temporary. Use **My world** to return from a preview.

Compare [827](http://127.0.0.1:5173/?shelter=4&seed=827) and [winter](http://127.0.0.1:5173/?shelter=4&seed=winter). The seed controls river bends, waterfalls, hills, forest, twelve village locations and their approaches, lodges, city location and width, housing, rooftop fittings, transit, civic lots, loot and infected. Some anchors, including the three inner villages and river junctions, stay fixed. Replays assume the same generator version.

![World maps for winter (left) and 827 (right)](assets/worlds.webp)

### Account storage

Run `npm run db:local` after reboot to start the development cluster in `~/.last-watch/pgdata` on port 55473. Alternatively set the server's `DATABASE_URL` before starting Vite. The database role needs permission to create the application's schema. Dev and preview serve `/api/world`. Static files alone support guest play only.

PostgreSQL partitions saves by account across 16 partitions. Changes to trees, shelters and loot are grouped into 128 m regions. The browser sends changed sections and a revision number. If two tabs conflict, reload the stale tab. Run `npm run test:account` with a development database to verify persistence in a fresh browser context.

### Construction

![Adding a covered extension to a generated lodge](assets/covered-extension.webp)

![Generated lodge, reinforced entrance and sleeping area](assets/seeded-shelter.webp)

| Control | Interaction |
| --- | --- |
| **B** | Fit partitions, doorways, rails, windows, beds and storage to the current floor. Look down to build closer. Use **R** to rotate. |
| **P** while building | Aim at a clear exterior wall to attach a covered 3 m deck for 8 wood. Place storage on the deck. |
| **0** while building | Select a shelter bed for 4 wood. The map shows BASE. Beds suppress new spawns within 7 m on the same level. Existing infected can still enter. |
| **H** near a bed | Restore stamina for 5 food and 5 water when the area is clear. |
| **E** / **F** at a door | Open or close with E. Reinforce a closed door for 2 wood with F. Remove the boards with F to recover 1 wood. Boards absorb six strikes before the latch takes three more. |
| **G** at an empty supply chest | Recover 2 wood once per world chest. The chest remains usable. |


## Current world

Open the [station studies](http://127.0.0.1:5173/?stations=PD11) to compare three police precincts (PD11–PD13) and three underground platforms (MT11–MT13). Use the arrow keys to switch designs and the camera buttons to inspect details. **Shortlist** saves choices locally and **Copy** copies their codes. PD13 and MT11 are playable in North City. The other four designs are previews.

![Station picker showing the Kingsway vault](assets/station-picker.webp)

The outer routes lead to [Fir Bank](http://127.0.0.1:5173/?village=firbank), [Salt Marsh](http://127.0.0.1:5173/?village=saltmarsh), [Fox Den](http://127.0.0.1:5173/?village=foxden) and [Sun Vale](http://127.0.0.1:5173/?village=sunvale). Press **M** for the full road network. Scroll over a point to zoom up to 16× and drag to pan. **Find me** centers the view on your position where the map boundaries allow. **Full map** resets the view.

![Zoomed world map near the creek](assets/map-zoom.webp)

In `npm run dev`, press **F2** during play or choose **Dev tools** on the map. Click a point, enter X and Z (−1800 to 1800), or select a destination. **Teleport** checks for a walkable landing within 12 m and leaves your vehicle behind. **Return to last spot** swaps positions with your previous location. Use **Restore** to refill health and needs, **Ignore bites** to prevent bite damage, or **+50 wood** to test construction. Production builds omit the panel.

![Developer map with a waterfall selected](assets/dev-panel.webp)

### Waterfall valleys

Compare [WF01 Silver curtain](http://127.0.0.1:5173/?designs=WF01), [WF02 Moss stair](http://127.0.0.1:5173/?designs=WF02) and [WF03 Basalt twins](http://127.0.0.1:5173/?designs=WF03) in the **Falls** tab. Drag to orbit or choose **Wide view** to inspect the banks. These six-metre drops use procedural rock geometry, animated water, foam and spray. Choose **Visit** to play at the selected waterfall.

Press **M** to trace two rivers across the map. The western river runs diagonally from the northwest to the southern edge near Sun Vale. The eastern river enters from the north, passes through two waterfalls and exits to the east. A branch links the two through Blackwood. Visit [WF01 in the northwest fir forest](http://127.0.0.1:5173/?region=WF01), [WF02 in the northeast birch forest](http://127.0.0.1:5173/?region=WF02) or [WF03 among the southeastern oaks](http://127.0.0.1:5173/?region=WF03). Follow the east bank around each cliff to reach the upper stream. Trees along the banks can be felled for building materials. Ten road crossings carry foot and vehicle traffic over the water.

![River routes and waterfalls on the in-game map](assets/river-map.webp)

![Three playable waterfalls](assets/waterfall-valleys.webp)

![Three waterfall designs in the landscape viewer](assets/waterfall-studies.webp)

### Regional landscapes

Open [Landscape studies](http://127.0.0.1:5173/?designs) and choose **Visit** to start at the active design. All fifteen designs have fixed locations in the game. The gallery also lets you compare the [original studies](assets/landscape-studies.webp) in other combinations locally.

| Region | First design | Second design | Third design |
| --- | --- | --- | --- |
| Water | [WA01 · Between the falls](http://127.0.0.1:5173/?region=WA01) | [WA02 · Headwaters](http://127.0.0.1:5173/?region=WA02) | [WA03 · Lower creek](http://127.0.0.1:5173/?region=WA03) |
| Forest | [FR01 · Northwest fir](http://127.0.0.1:5173/?region=FR01) | [FR02 · Northeast birch](http://127.0.0.1:5173/?region=FR02) | [FR03 · Southeast oak](http://127.0.0.1:5173/?region=FR03) |
| Soil | [SO01 · Western moss](http://127.0.0.1:5173/?region=SO01) | [SO02 · Eastern clay](http://127.0.0.1:5173/?region=SO02) | [SO03 · Southern leaf litter](http://127.0.0.1:5173/?region=SO03) |
| Roads | [RD01 · North highway](http://127.0.0.1:5173/?region=RD01) | [RD02 · Village cart track](http://127.0.0.1:5173/?region=RD02) | [RD03 · Gravel connector](http://127.0.0.1:5173/?region=RD03) |

![Twelve in-game landscape locations](assets/landscape-regions.webp)

Run `node scripts/bake-landscape.mjs` after changing procedural patterns in `terrain-designs.js`. This generates the texture files in `assets/regions/` so gameplay skips canvas generation. Water uses the gallery's wave maps and colors with a single-pass approximation of sky and bank reflections. The original mixed Blackwood forest and urban streets remain in place.

Follow the perimeter roads to [Cedar Vale](http://127.0.0.1:5173/?village=cedar), [Eastwatch](http://127.0.0.1:5173/?village=eastwatch), [Willow Bend](http://127.0.0.1:5173/?village=willow) and [Red Hill](http://127.0.0.1:5173/?village=redhill). Four forest clearings between the new roads provide level building sites.

The [world and tools catalog](http://127.0.0.1:5173/secim.html?collection=world) marks integrated assets with an **In game** badge. Each card links to the creator and source. The [catalog manifest](public/catalog/world/index.json) lists individual licenses and credits for Sketchfab previews and [Poly Haven](https://polyhaven.com/license) CC0 color maps. Six selected surface maps and five inventory icons reuse the compressed WebP files.

Visit the [police station](http://127.0.0.1:5173/?site=PD13) on the northeast side of North City. The blue **P** marks it on both maps. Enter PD13 through the central doorway. Search the chest on the left, then walk around the right end of the desk to reach the second chest behind the bars. Use **E** to open each chest. Use **I** to manage gear, **1** to cycle knives and machetes or **2** to cycle axes. All three new axes cut trees. Village chests rotate through the five tool variants.

Preview the [original RW01 forest workshop](http://127.0.0.1:5173/?workshop&lang=en) or compare [realistic candidates](http://127.0.0.1:5173/binalar.html?view=real&lang=en). The preview controls the Door and Lid pivots. The downloadable GLB contains meshes and materials only. Import at meter scale and add colliders, search triggers and hinge controls before gameplay use. Regenerate with `node scripts/make-workshop.mjs` (Node 22+, network on first run). In the [playable forest workshop](http://127.0.0.1:5173/?site=RW01), press E to open the door and search the chest. Geometry streams near the site while interactions persist.

RW01 uses CC0 material maps from Poly Haven for [weathered planks](https://polyhaven.com/a/weathered_brown_planks), [corrugated iron](https://polyhaven.com/a/rusty_corrugated_iron) and [green metal](https://polyhaven.com/a/green_metal_rust). The [realistic candidate list](public/catalog/buildings/real.json) credits the Sketchfab authors for their respective previews under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [garage yard](http://127.0.0.1:5173/?site=RE02) uses RE02 by olegolegperepelica under CC BY 4.0. The closed bay was removed and textures compressed to WebP. RE01 and RE07 reuse B1 and G7.

Explore the [building library](http://127.0.0.1:5173/binalar.html?lang=en) for playable visits, interior photos, Unity and Sketchfab candidates, and four interior layouts. The 64 locations and variants include rooms and stairs. CT codes identify facades sharing ten floor plans. Use the interaction filter to distinguish scripts, movable components and clips. Picks are saved locally and can be exported as JSON.

The library uses game captures and creator previews. [Candidate credits](public/catalog/buildings/assets.json) list each author, original page and license. Unity packages remain on the Asset Store under their publisher terms. Sketchfab candidates list CC BY or CC0 individually. Check attribution, collisions, material compatibility and frame time before integration. Download size is not a runtime memory estimate.

Browse the [147 map picks](http://127.0.0.1:5173/koleksiyon.html?group=current). The list includes component parts, motions and references. The browser keeps the UNI4 village layout without stacking the Unity export on top of the playable scene. The player rig, jump transitions, surfaces, doors, fixtures and inventory icons support the selected models.

| [North City](http://127.0.0.1:5173/?site=CT56) | [Blackwood farm](http://127.0.0.1:5173/?site=V7) |
| --- | --- |
| ![North City](assets/selection-city.webp) | ![V7 porch](assets/selection-v7.webp) |
| [Hospital](http://127.0.0.1:5173/?site=clinic) | [Metro](http://127.0.0.1:5173/?metro=1) |
| ![Hospital](assets/selection-clinic.webp) | ![Kingsway](public/catalog/used/MT11.webp) |
| [Police reception](http://127.0.0.1:5173/?site=PD13) | [Restricted storage](http://127.0.0.1:5173/?site=PD13) |
| ![East Block reception](assets/precinct-lobby.webp) | ![Restricted storage chest](assets/precinct-room.webp) |

The ten playable models have 32 clips each. The development [Pinstripe motion library](http://127.0.0.1:5173/?survivor=Run) retains the original character for comparison.

![Pinstripe in idle, walking, running and stabbing poses](assets/pinstripe-poses.webp)

[Start beside the Marshstalker](http://127.0.0.1:5173/?marshstalker) on the north road out of North City. Press **E** to drive, **W** to accelerate, **A/D** to steer, **S** to brake and **R** to reverse. Slow down and press **E** to get off. A separate Drive pose aligns the character with the seat and handlebars.

![Marshstalker on the north road](assets/pinstripe-drive.webp)

The vehicle comes from the project owner’s Meshy export. To rebuild the legacy Pinstripe model, keep the supplied `assets/Pinstripe.glb` locally and run `node scripts/bake-pinstripe.mjs` with Node 24, @gltf-transform/core, functions and extensions v4, sharp and meshoptimizer on NODE_PATH. The script reuses the skeleton and clips from the checked-in `assets/meshy-survivor.glb`. The character bake reuses its tool and vehicle clips. Rebuild the vehicle separately with `node scripts/bake-meshy.mjs` and the original `assets/Meshy_AI_Marshstalker_20260501_character.glb`.

The [Survivor motion library](http://127.0.0.1:5173/?survivor=Drink) plays 21 clips on the legacy rig. Drag the timeline to inspect a pose, switch to the rear view or slow playback to quarter speed. The viewer shows isolated clips. Gameplay adds terrain adjustments, and tool alignment.

![Survivor motion library](assets/survivor-guide.webp)

Run `node scripts/make-survivor.mjs` to rebuild `assets/survivor-motions.glb` from the shared survivor rig. The nine authored clips cover idle scanning, exhaustion, injury, eating, drinking, bandaging, jumping, falling and landing. Using supplies applies their effects immediately. The last item used in a single inventory visit plays its animation when you resume on foot.

Open the [Infected field guide](http://127.0.0.1:5173/?roster) to inspect ten variants. Drag to orbit, use the arrow keys to switch characters, and select Idle, Walk, Bite, Recoil or Death. Infected never sprint.

![The Miner in the interactive field guide](assets/infected-guide.webp)

Run `node scripts/make-infected.mjs` to regenerate `assets/infected-kit.glb`. The browser pairs fifty upper-body animation layers with the two shared infected models and their existing clips. Profiles live in `infected-profiles.mjs`. Faces stay uncovered. No gear meshes are loaded. Z5 and Z6 remain special encounters.

UNI2 workers guard entrances, platforms and tracks. Platform and street populations have separate activation ranges. Repeated facades share geometry, and distant infected skip accessory draws and shadows.

## North City Hospital

[Enter HC01](http://127.0.0.1:5173/?site=clinic) through Emergency. Reception, triage, the pharmacy and Ward 01 are downstairs. Follow the hall to the west stairs for surgery, recovery and Wards 02 and 03. Use **E** at the medical counters to collect eight first aid kits and ten bandages across both floors.

![North City Hospital and its rooms](assets/hospital-tour.webp)

[Inspect the infected staff in 3D](http://127.0.0.1:5173/?roster=DOC01). From left to right, the ward physician, surgeon and emergency doctor share the UNI3 medic rig. Their clothing colors, badges, cap and stethoscopes are generated in `doctors.js`. They patrol both floors and the streets outside.

![Three infected doctor variants](assets/hospital-doctors.webp)

## Animation previews

The [selected motion library](http://127.0.0.1:5173/animasyon.html?group=active) supplies survivor walking and running (AN01, AN03), infected walking and idle (AN28, AN30), and death on both rigs (AN13). Press **E** to pick up an item (AN08) or open a chest (AN19). Face a clear ledge 0.65–1.15 m high and press **Space** to climb (AN17). Swing the axe near a tree to chop (AN21). The [tree demo](http://127.0.0.1:5173/?camp) starts with an equipped axe in development.

To rebuild the bundled motion tracks, run `node scripts/bake-selected-motions.mjs <folder>` with the CC0 files `UAL1_Standard.glb` and `UAL2_Standard.glb` in the same folder. The converter samples the source clips at 24 Hz and adapts joint rotations and hip motion to the survivor and both infected skeletons. Only the resulting tracks are loaded in gameplay.

Open the [motion library](http://127.0.0.1:5173/animasyon.html) or [suggested clips](http://127.0.0.1:5173/animasyon.html?best=1). Select a row to play it, adjust speed or scrub through frames, then use **+** and **Copy codes**. Picks stay in this browser and do not change gameplay.

![Motion library](assets/motion-library.webp)

The 60 previews use animations and demonstration rigs from the CC0 editions of [Quaternius UAL 1](https://quaternius.com/packs/universalanimationlibrary.html), [UAL 2](https://quaternius.com/packs/universalanimationlibrary2.html), [KinemIQ Free Game Animations](https://github.com/Kinemiq/free-game-animations) and [KayKit Character Animations](https://kaylousberg.itch.io/kaykit-character-animations). The Quaternius Standard files came from the [Ludots archive](https://github.com/MightyBubble/Ludots-Assets) and the KayKit files from the [Sketchpunk Labs demo](https://github.com/sketchpunklabs/kaykit_char). The gallery uses rendered WebP sheets. Some sequences combine start, loop and end clips. The camera follows forward motion for comparison. Weapons, contact timing and retargeting to the game rigs are outside these previews.

## Model library

Browse the [project collection](http://127.0.0.1:5173/koleksiyon.html) or [just buildings](http://127.0.0.1:5173/koleksiyon.html?group=houses). The collection combines project picks with rendered kit variants, old assets, local previews and scene references. Open an image to add a placement note. Copy the shortlist or export JSON. This browser-local list is independent of the original library and never edits the map.

![Project collection](assets/collection-preview.webp)

![Model library and selection controls](assets/catalog-preview.webp)

Open [the model library](http://127.0.0.1:5173/secim.html) from the title screen. Browse 188 models in 21 categories. Use **+** to select a model or click its image for details, notes and an optional online 3D preview. **My picks** stores choices in the current browser. Copy the codes or export the selection as JSON. The [project list](http://127.0.0.1:5173/secim.html?project) tracks 80 picks separately from browser edits. See [model credits](MODEL-CREDITS.md) for the selected models and earlier previews. Click **View in 3D** to inspect optimized files locally. Pending models use the original online viewer. Choosing a model does not install it.

Compare [farmhouses, barns, ruins, ground floors and basements](http://127.0.0.1:5173/secim.html?collection=farm). Use the **Enterable in game** filter to see tested entrances. Other access labels reflect creator descriptions. Select an entrance and a room separately if needed. Open a preview to note a pairing such as `F1 + U1`. Copying or exporting from this collection includes only its picks.

### Village homes and cellars

Each of the fifteen outlying villages has six homes drawn from F1–F5 and a [derelict hall](http://127.0.0.1:5173/?site=G8). The new entrances stay open. Walk straight in and use **E** at a chest.

- Climb the indoor stairs in [F1](http://127.0.0.1:5173/?site=F1) to the G7 study. [F5](http://127.0.0.1:5173/?site=F5) has an outside staircase.
- Visit the [porch house](http://127.0.0.1:5173/?site=F2), [log home](http://127.0.0.1:5173/?site=F3) or [cabin](http://127.0.0.1:5173/?site=F4).
- Look for cyan steps on **M** at the southeast home. Walk down the exterior stairwell and return the same way. Try the [laundry cellar](http://127.0.0.1:5173/?site=U1), [stone basement](http://127.0.0.1:5173/?site=U2), [brick room](http://127.0.0.1:5173/?site=U6), [storage annex](http://127.0.0.1:5173/?site=U8) or [abandoned control room](http://127.0.0.1:5173/?site=U10). U4 and U5 provide the two stair designs.

| Side entrance | Exterior stairs |
| --- | --- |
| ![F2 porch](assets/village-porch.webp) | ![F5 stairs](assets/village-stairs.webp) |
| ![U1 cellar](assets/village-cellar.webp) | ![U10 control room](assets/village-office.webp) |

### Other collections

Browse [metro stations](http://127.0.0.1:5173/secim.html?category=M), [underground and rail models](http://127.0.0.1:5173/secim.html?category=Y) or [models you haven’t picked](http://127.0.0.1:5173/secim.html?project=unpicked). Check the source license before approving any new asset.

![Outpost barn](assets/outpost-preview.webp)

Visit the [forest cabin](http://127.0.0.1:5173/?outpost=cabin), [barn](http://127.0.0.1:5173/?outpost=barn) or [wooden house](http://127.0.0.1:5173/?outpost=house). The **Enterable in game** filter lists tested entrances.

### Selected locations

Open **In game** in the catalog and use **Visit in game** on a model to start in its area. Models can be in nearby rooms, in loot or on roaming characters. The browser saves your personal list independently.

| Central station | City hospital | South farms | Bunker |
| --- | --- | --- | --- |
| ![MT11 platform](public/catalog/used/MT11.webp) | ![Hospital entrance](public/catalog/used/HC01.webp) | ![Farm](assets/farms.webp) | ![Underground](assets/bunker.webp) |

- Descend the [M3 stairs](http://127.0.0.1:5173/?metro=3) in North City. Search the platform for supplies or use the blue signs to transfer.
- Look for the crowbar in the [city hospital](http://127.0.0.1:5173/?site=clinic) across the street from M3 and the bat in the [barn](http://127.0.0.1:5173/?site=farms). Select them with **I** or **3** and **4** for the bat and crowbar respectively.
- Follow the southern road past the [forest cabins](http://127.0.0.1:5173/?site=cabins). Press **E** at the [concrete hatch](http://127.0.0.1:5173/?site=bunker) to enter the bunker. Return to the entry point and press **E** to leave.
- Z5 and Z6 use the infected animation skeleton in limited encounters. They use approximate skin weights fitted to the static source meshes.

### Metro and shelters

Visit [M1](http://127.0.0.1:5173/?metro=1) in the northwest or [M2](http://127.0.0.1:5173/?metro=2) in the southeast. Walk down the main stairs to reach the platform. All three stops use the MT11 Kingsway vault. Four pairs of yellow stairways connect the island platform to the two track beds. Search the raised lockers along both outer walls. Press **E** beneath either blue sign near the landing to travel to the named station. Follow the green exit signs to the surface. Only the stair openings and railings are visible at street level.

| Descent | Platform access | Track level |
| --- | --- | --- |
| ![Metro stairs](assets/metro-stairs.webp) | ![Metro exit](assets/metro-preview.webp) | ![Metro tracks](assets/metro-tracks.webp) |

Use [Shelter selection](http://127.0.0.1:5173/?barinak) to pair any of the three wooden houses with an infirmary, a storeroom or a solid floor. **Save and visit** stores all three layouts in this browser and starts a new game at the selected site.

![Shelter selection](assets/shelter-options.webp)

Use [Enterable in game](http://127.0.0.1:5173/secim.html?access=tested) for entrances checked in the browser. The southern cabins and farm buildings have open thresholds. Approach [B4](http://127.0.0.1:5173/?site=B4) from the east. Visit either [northern V7](http://127.0.0.1:5173/?site=V7) or [southern V7](http://127.0.0.1:5173/?site=V7b). Both use the original farm scan with a cleared entrance and reconstructed room.

The library uses resized WebP previews from [Sketchfab](https://sketchfab.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each preview links to its creator and original model through [the catalog manifest](public/catalog/models.json). Statistics and license checks reflect the collection date. Check the original source and any third-party credits before integrating a model. The game loads selected images directly without opening the gallery.

## Gameplay

Press **M** and look for the amber diamond west of the creek, north of South Farms. The minimap shows the [bunker entrance](http://127.0.0.1:5173/?site=bunker) when nearby. Walk to the hatch and press **E** to descend.

![Bunker location and map legend](assets/bunker-map.webp)

[Start beside Blackwood Creek](http://127.0.0.1:5173/?creek) east of the southern road. The blue line on the map and minimap follows the channel. You can wade across, but deeper water slows you down.

Follow the eastern branch upstream to the [lower falls](http://127.0.0.1:5173/?falls=1) and [upper falls](http://127.0.0.1:5173/?falls=2). Walk around either end of the cliff to reach the level campsite above it. Infected slow down in water and cannot climb the rock face. Keep watch along the banks. On the development server, [try building at the upper camp](http://127.0.0.1:5173/?falls=2&camp) with 150 wood.

| Lower falls | Upper camp | Southern cabin |
| --- | --- | --- |
| ![Lower falls](assets/lower-falls.webp) | ![Timber foundation](assets/upper-camp.webp) | ![Open cabin](assets/open-cabin.webp) |

| Creek construction | Upper floor |
| --- | --- |
| ![Stairs and timber supports](assets/creek-deck.webp) | ![Glazed windows on adjacent walls](assets/creek-windows.webp) |

| Blackwood forest | Creek bank |
| --- | --- |
| ![Blackwood forest in the browser](assets/blackwood-preview.webp) | ![Blackwood Creek](assets/creek.webp) |

| Building menu | Placement preview |
| --- | --- |
| ![Building pieces](assets/build-menu.webp) | ![Construction shortcuts](assets/build-shortcuts.webp) |

| Ruined house chest | Player-built storage |
| --- | --- |
| ![Moving items in a ruined house](assets/chest-transfer.webp) | ![Storage chest over the creek](assets/built-storage.webp) |

![Inventory showing a small backpack, stacked supplies and two quick slots](assets/inventory-panel.jpg)

[Try the inventory locally](http://127.0.0.1:5173/?inventory&city=market&seed=827). Spawn and press **I**. This development preview gives you a stocked small backpack, reduced health and thirst, and two bound supplies. It runs as a temporary guest.

| Forest shelter | Underground storeroom |
| --- | --- |
| ![Timber hut](assets/hut-preview.webp) | ![Cellar and stair map](assets/cellar-preview.webp) |

- Use **WASD** to move, **Shift** to sprint, **Space** to jump over low obstacles (12 stamina), and the **mouse** to look around. You start unarmed with an empty inventory. Find a melee weapon before attacking with **left-click**. Five zombie bites end the run unless you heal.
- Press **E** to open doors and pick up items, **I** to toggle your inventory (**Tab** also works), and **M** to open the map. Drag the inventory title to reposition the window. Press **Esc** or click **×** to close it.
- Each page has 45 slots. A small backpack unlocks page II and a large backpack unlocks both II and III. Supplies stack in groups of 10. Drag stacks to move or swap them, or drop them on another page tab. Account saves remember the layout.
- Click to inspect an item. Right-click or double-click to use a supply or equip a weapon. Click the equipped weapon to put it away. Drag supplies to **5** and **6**, or select a supply and press the number. Use the same key during play to consume one. Right-click the shortcut to clear it. Building mode keeps its usual number keys.
- Follow the northern road into North City. The 60 or 72 blocks include six shops, Kuzey 17, three metro entrances, a hospital, a police station and 48 or 60 residential lots with 21 Quayside facades. Use **E** at the front doors. Three- to five-storey blocks have switchback stairs on the left. Visit [CT22](http://127.0.0.1:5173/?site=CT22) to try the five-storey layout.
- [Start at the backpack demo](http://127.0.0.1:5173/?city). Search the table on the right inside the first apartment. The apartment directly above it has a larger pack. Picking up a better backpack replaces the one on the survivor's back.
- [Start at Kuzey 17](http://127.0.0.1:5173/?apartment=17) to try the two-storey apartment marked **17** on the map. Press **E** near the door, then walk down the hall, turn left and approach the stairs from the back wall. Expect more infected in the city. Infected paramedics spot you from farther away, while heavy workers take twice as much damage to kill as walkers. Howlers alert nearby infected for nine seconds. All infected walk, even at close range or when alerted. Fast cycling attracts nearby infected.
- Food and water drain faster during exercise. At 25% or below, each slows movement independently. Sprinting depletes stamina in about 12.5 seconds. Walk or stand still until stamina reaches 35% to sprint again. Standing still recovers stamina faster.
- Find water, milk, soda, apples, bread, and chocolate on tables and shop counters. Select a supply in the inventory to see its effects, use it, or store it in a chest. Canned food also restores 45 food.
- Bandages restore 20 health, first aid kits restore 45, and canned food restores 10. Salvaged timber provides 2 wood. Use supplies from the inventory.
- Search intact houses and doorless ruins for supplies. Cut down a tree with three axe strikes to receive 3 wood automatically.
- Search furniture and chests instead of the ground. Only homes, including [cabins](http://127.0.0.1:5173/?site=B2), and [old cottages](http://127.0.0.1:5173/?ruin) contain pre-placed chests. Face one and press **E**. The chest and inventory use matching thumbnails rendered from the game models. Click an item on either side to transfer it. Close with **E** or **Esc**. Contents last until the run ends.
- Open **B** and select **Storage chest** or press **9** while building. Each chest costs 6 wood and holds 12 items. Place one on dry ground or on a floor over water. Empty it before undoing placement.
- Press **B** for floors (2 wood), walls or window walls (3), doorways (4), stairs or roofs (5), and railings or windows (1). Click to place, **R** to rotate and **X** to stop. While building, use **1–9** or **0** to switch pieces. Aim down to build closer. Face a plain wall or a window opening and select **Window** to fit a fixed glass pane.
- Press **Z** while building or use **Undo** in the build menu within six metres of the last piece to recover its wood. Undoing a window restores the original wall. Keep stair entrances and landings clear. If the tile ahead has no roof supports, the roof preview snaps to the supported room you are standing in.
- [Build over the creek with 150 wood](http://127.0.0.1:5173/?creek&build) on the development server. Extend floors from the bank, then place stairs on a floor. Pilings are included over water. Climb the stairs and face forward to snap the first upper floor to the landing. Repeat up to eight levels. Roofs need two opposing walls.
- The north-up minimap tracks the player, roads, tree cover, buildings, vehicles and clearings. Cyan stair icons mark huts with cellars. Walk down the stairs to switch the minimap to the cellar plan. The green strip marks the exit.
- Try the [north hut](http://127.0.0.1:5173/?shelter=1), [west hut](http://127.0.0.1:5173/?shelter=2) or [south hut](http://127.0.0.1:5173/?shelter=3) on the development server. By default, the first has an infirmary and the second has a storeroom. Use **E** at the supply table.
- Tent icons on **M** mark five level clearings, including two near waterfalls. On the development server, [start with an axe at a clearing](http://127.0.0.1:5173/?camp). Felling a tree frees its footprint. Placing a ground floor clears the stump and low vegetation.
- Try [construction with 150 wood](http://127.0.0.1:5173/?build) on the development server or [start in Blackwood](http://127.0.0.1:5173/?forest).

Each run starts at a random point along a road. Each outlying settlement has seven searchable buildings. Roads north of the city lead to [Highridge](http://127.0.0.1:5173/?village=ridge) and [Northhaven](http://127.0.0.1:5173/?village=haven). Follow the southern highway beyond Blackwood for [Orchard Hill](http://127.0.0.1:5173/?village=grove) and [Stonepit](http://127.0.0.1:5173/?village=quarry). Open city doors with **E** and walk directly into the farm homes. Starting a new run resets loot, constructions, zombies, and vehicle locations.

Follow the southeast dirt track to the abandoned farm. You can enter the barn through its open doors and search the worktable. The farm has its own marker on the field map.

## Optional survivor animations

Download [Human Basic Motions FREE by Kevin Iglesias](https://assetstore.unity.com/packages/3d/animations/human-basic-motions-free-154271) in Unity Package Manager. After `npm ci`, run `python scripts/prepare-motions.py` with Python 3. Pass the downloaded `.unitypackage` path as an argument for a custom cache location. Restart Vite after conversion.

Append `&localMotions` in the Pinstripe motion library to use the optional package for jump, fall and landing transitions. Game physics controls displacement. Keep the package and generated `assets/local/motions.json` private. Builds made without this file use the bundled animations.

## Unity village scene

`unity/` is a Unity 6.7 LTS project. The textured browser terrain, roads, buildings, interiors, and vegetation are included in `unity/Assets/Environment/Village.glb`. The GLB uses instancing for repeated trees and vegetation. The Unity Web preview lets you explore the village with a free camera. Survival gameplay runs in the Three.js version.

1. Add the `unity/` folder as a project in Unity Hub and open it with the Editor version listed in `unity/ProjectSettings/ProjectVersion.txt`.
2. Once glTFast imports the asset, open `Assets/Environment/VillagePreview.unity` or choose **Son Nobet → Open Village Preview**. The scene includes the village, a camera, and lighting.
3. To export the village again, start the development server, open `/?unity-export`, and call `await window.exportUnityVillage()` in the browser console to obtain the GLB data.

[Unity glTFast Editor import guide](https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.14/manual/ImportEditor.html)

Unity Pipeline is configured for local editor commands. Run `unity pipeline editors` to check the connection once the project is open.

### Run the Unity Web preview

With Unity Web Build Support installed, select **Son Nobet → Build Village Web Preview**. Serve the resulting build locally from the repository root:

```bash
python -m http.server 5174 --bind 127.0.0.1 --directory unity/Builds/VillageWeb
```

Open [localhost:5174](http://127.0.0.1:5174/). Click the preview to focus it, drag the mouse to look around, and use **WASD** to move. **Q/E** move the camera down or up, **Shift** increases speed, and **1–6** select camera views. Press **4** for the abandoned farm, **5** for Pinecross, and **6** for Eastgate.

</details>

## Performance and deployment

The browser loads village exteriors at 120 m, the abandoned farm at 145 m and the residential city pack within 155 m of the district. A 32 m buffer prevents repeated loading at the boundary. Door, loot and collision state persist after the visual resources are released. Terrain is generated in 150 m tiles. Trees within 27 m use instanced trunks and foliage. Beyond that, camera-facing silhouettes share one texture and are culled by view and distance (210 m). Shared characters, materials, furniture and equipment are initialized at startup.

The browser prototype uses multi-draw for compatible city meshes when supported, indexes nearby walls, batches repeated city models, draws terrain details in regional GPU batches, skips distant groups of grass and shrubs, and limits the render buffer to about 3.7 million pixels at high resolutions. Zombies activate in regions near the player. The Unity village export caps texture dimensions at 512 pixels to reduce its Web download. Frame rates on target hardware are still unmeasured.

The single-player game can be deployed by serving `dist/` as static files. The Unity preview also produces static files. For a production Unity Web deployment, configure the host to serve the correct headers for the chosen compression format. [Unity Web deployment guide](https://docs.unity.com/en-us/engine/6000.0/manual/platform-specific/webgl/building-distribution/deploying)

## Third-party 3D assets

The browser game uses [Rocketbox survivor models](assets/casting/README.md). The Unity preview retains the earlier survivor. The projects share two infected base characters with embedded textures.

- The original survivor, infected road worker, and infected paramedic are based on CC0 MakeHuman character data exported with Ara 3D Gen. The bicycle and its synchronized rider animations also come from Ara 3D Gen. Zombie textures were recolored, and the models were simplified for real-time use. [Ara 3D Gen and its licensing notes](https://github.com/olatunde85/3d-gen#licensing) · [MakeHuman](https://github.com/makehumancommunity/makehuman)
- Zombie idle, walk, and scratch motion incorporates clips from the free CC0 edition of Quaternius’s Universal Animation Library 2, retargeted to the infected characters. [Universal Animation Library 2](https://quaternius.itch.io/universal-animation-library-2)
- Blackwood uses five baked variants of pine, oak, aspen and ash from Daniel Greenheck’s [EZ-Tree](https://github.com/dgreenheck/ez-tree) 1.1.0 ([MIT](assets/EZ-Tree-LICENSE.txt)). Ground cover reuses the ash leaves. Bark sources include [TextureCan pine](https://www.texturecan.com/details/588/), [TextureCan birch](https://www.texturecan.com/details/221/) and [Poly Haven brown bark](https://polyhaven.com/a/bark_brown_02).
- The meadow and terrain normal layer use GroundGrass 01 and GroundDirt 01 from [Texture Pack: Dirt Ground 01](https://juliovii.itch.io/ftp-dirt-ground) by JulioVII ([CC BY](https://creativecommons.org/licenses/by/4.0/)). Selected base color and OpenGL normal maps were resized, converted to WebP and blended with forest litter in the terrain shader.
- The forest huts combine Quaternius Medieval Village MegaKit details with furniture, storage, shelves, wall sections and torch fixtures from [KayKit Dungeon Pack](https://kaylousberg.itch.io/kaykit-dungeon-pack) by Kay Lousberg ([CC0 models](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0)). These parts share a compressed GLB streamed at 128 m. The walkable stair openings, timber shells and basements are built in the browser.
- The terrain combines leaf litter and forest mud at Blackwood and the four outer camps with dry soil on rural tracks. City streets use cracked asphalt, sidewalks use dirty concrete and village squares use cobblestone.
- Trees in the Unity export, stumps, rocks, furniture and consumables in the browser version use Kenney's [Nature Kit](https://kenney.nl/assets/nature-kit), [Furniture Kit](https://kenney.nl/assets/furniture-kit) and [Food Kit](https://kenney.nl/assets/food-kit) (CC0). Selected GLBs live in `assets/supplies/`. The food palette is embedded. Furniture and foliage use vertex colors and a muted palette.
- Quayside uses new residential meshes generated by `scripts/make-city.mjs` and preserves the layout measurements of the previous [Midnight Streets](https://jericowalang.itch.io/midnight-streets-houses-shops) integration by Jerico. The previous pack is not loaded in gameplay. The geometry generator and collision system share `city-plans.mjs`. Its single PBR atlas uses CC0 [brick](https://polyhaven.com/a/brick_wall_006), [plaster](https://polyhaven.com/a/damaged_plaster), [concrete](https://polyhaven.com/a/concrete_wall_005) and [wood](https://polyhaven.com/a/weathered_brown_planks) from Poly Haven.
- To regenerate the committed kit, install optional tools with `npm install --no-save --package-lock=false sharp@0.35.6 gltfpack@1.3.0`. Run `node scripts/make-city.mjs`, then `npx gltfpack -i "$env:TEMP/quayside.glb" -o assets/quayside.glb -cc -kn -noq` in PowerShell. Keep the named meshes intact for instancing. Run `npm test` to check streaming, stairs, entrances and shop access.
- Backpacks ([small](https://poly.pizza/m/vF7TuXCPDH), [large](https://poly.pizza/m/2g9Jm7kvIU)), [knife](https://poly.pizza/m/N9bfPFP1hr), [axe](https://poly.pizza/m/W0UYZPYSXf), [water bottle](https://poly.pizza/m/KpxDpidn1Z), [first aid kit](https://poly.pizza/m/Hp80p6148W) and [log](https://poly.pizza/m/L4E32Wee6C) by Quaternius, CC0 via Poly Pizza.
- [Bandage](https://poly.pizza/m/1NDBCuuP_W4) by Poly by Google, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Scaled and material colors adapted for gameplay.
- North City uses 21 of the 47 facade variants and all nine floor plans in the city kit. Awnings and overhangs in these meshes and eight buildings in the earlier Unity preview come from [City Kit (Commercial)](https://kenney.nl/assets/city-kit-commercial) by Kenney (CC0), with the palette embedded in each GLB and muted colors in-game.
- Wheelbarrow by tevy. CC0. [Wheelbarrow](https://tevy.dev/models/wheelbarrow)
- Walls, doors, windows, roofs, stairs, wagon, and crates from Quaternius’s free Medieval Village MegaKit Standard. CC0. The legacy Unity preview and collection retain the village kit. The playable villages use the selected farm homes. [Medieval Village MegaKit](https://quaternius.itch.io/medieval-village-megakit)
- **Abandoned Farm | PSX Environment** by McPato, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The adapted GLB keeps the barn, yard props and crops, with resized textures and combined meshes. The farm was placed on the game's terrain and given its own collision and loot. [Original model and download](https://mcpato.itch.io/abandoned-farm-psx-environment-asset)
- Kuzey 17 uses [Brick Wall 02](https://polyhaven.com/a/brick_wall_02) and [Damaged Plaster](https://polyhaven.com/a/damaged_plaster) from Poly Haven (CC0). The 1K brick color and normal maps are compressed as WebP.
- Timber, stone, and roof materials from Poly Haven. CC0. [Brown Planks](https://polyhaven.com/a/brown_planks_07) · [Mossy Stone Wall](https://polyhaven.com/a/mossy_stone_wall) · [Clay Roof Tiles](https://polyhaven.com/a/clay_roof_tiles)


### Police station, tools and surfaces

The following [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) models were scaled, reoriented and texture-compressed. PS08 and PD02 remain in the asset archive. The playable PD13 precinct and MT11 metro are original procedural designs. The tools have hand-relative pivots. The [Poly Haven](https://polyhaven.com/license) surfaces use compressed 1K base colors.

- [PS08 · Police station interior](https://sketchfab.com/3d-models/none-52be46c5ce264aa3af6aa6c3505c22b2) by Ford mondeo (CC BY 4.0)
- [PD02 · Interrogation Room](https://sketchfab.com/3d-models/none-2dd23f53a90f45088a4521bdfb150a7b) by Raystorms (CC BY 4.0)
- [KN01 · Old Survival Knife](https://sketchfab.com/3d-models/none-42496f36f25841ecae7814713cfd4db6) by Vishal_R (CC BY 4.0)
- [KN13 · Barcode Machete](https://sketchfab.com/3d-models/none-e3e3efb43edd4257afca9ee227c5299e) by Milacetious (CC BY 4.0)
- [AX01 · tactical hatchet](https://sketchfab.com/3d-models/none-89744b83feca42748eb84a465089cfbc) by sanyaork (CC BY 4.0)
- [AX03 · Axe](https://sketchfab.com/3d-models/none-5038f07f634345f5ac9bfa74fb821c97) by Yury Misiyuk (CC BY 4.0)
- [AX05 · Wooden Axe](https://sketchfab.com/3d-models/none-0fb760983e954d0b9eafe652dbd67155) by Zhelazniakov Aleksandr (CC BY 4.0)
- [SO03 · Brown Mud Leaves 01](https://polyhaven.com/a/brown_mud_leaves_01) by Rob Tuytel (CC0)
- [SO04 · Mud Forest](https://polyhaven.com/a/mud_forest) by eye-candy.xyz (CC0)
- [SO05 · Brown Mud Dry](https://polyhaven.com/a/brown_mud_dry) by Rob Tuytel (CC0)
- [RD09 · Asphalt 02](https://polyhaven.com/a/asphalt_02) by Rob Tuytel (CC0)
- [RD11 · Cobblestone Embedded Asphalt](https://polyhaven.com/a/cobblestone_embedded_asphalt) by Amal Kumar (CC0)
- [RD12 · Dirty Concrete](https://polyhaven.com/a/dirty_concrete) by Rob Tuytel (CC0)

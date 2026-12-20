# Last Watch · Survival Game

Last Watch (Son Nöbet) is a third-person zombie survival game set across a 2,400 m × 2,400 m region with North City, Blackwood forest, Old Village and eleven outlying settlements. The browser prototype uses Three.js and Vite. You can choose English or Turkish on the title screen.

## Run locally

```bash
npm ci
npm run dev
```

Open [localhost:5173](http://127.0.0.1:5173/). To create a production build in `dist/`, run `npm run build`.

Run `npm test` to check construction in a headless browser. The test starts a temporary Vite server and uses installed Edge on Windows or Chrome elsewhere. Set `BROWSER_PATH` to use another Chromium executable.

## Current world

Follow the perimeter roads to [Cedar Vale](http://127.0.0.1:5173/?village=cedar), [Eastwatch](http://127.0.0.1:5173/?village=eastwatch), [Willow Bend](http://127.0.0.1:5173/?village=willow) and [Red Hill](http://127.0.0.1:5173/?village=redhill). Four forest clearings between the new roads provide level building sites.

The [world and tools catalog](http://127.0.0.1:5173/secim.html?collection=world) marks integrated assets with an **In game** badge. Each card links to the creator and source. The [catalog manifest](public/catalog/world/index.json) lists individual licenses and credits for Sketchfab previews and [Poly Haven](https://polyhaven.com/license) CC0 color maps. Six selected surface maps and five inventory icons reuse the compressed WebP files.

Visit the [police station](http://127.0.0.1:5173/?site=PS08) on the northeast side of North City. The blue **P** marks it on both maps. Enter through either front door, search both chests with **E** and find the interrogation room at the back. Use **Tab** to equip an item, **1** to cycle knives and machetes or **2** to cycle axes. All three new axes cut trees. Village chests rotate through the five tool variants.

Preview the [original RW01 forest workshop](http://127.0.0.1:5173/?workshop&lang=en) or compare [realistic candidates](http://127.0.0.1:5173/binalar.html?view=real&lang=en). The preview controls the Door and Lid pivots. The downloadable GLB contains meshes and materials only. Import at meter scale and add colliders, search triggers and hinge controls before gameplay use. Regenerate with `node scripts/make-workshop.mjs` (Node 22+, network on first run). In the [playable forest workshop](http://127.0.0.1:5173/?site=RW01), press E to open the door and search the chest. Geometry streams near the site while interactions persist.

RW01 uses CC0 material maps from Poly Haven for [weathered planks](https://polyhaven.com/a/weathered_brown_planks), [corrugated iron](https://polyhaven.com/a/rusty_corrugated_iron) and [green metal](https://polyhaven.com/a/green_metal_rust). The [realistic candidate list](public/catalog/buildings/real.json) credits the Sketchfab authors for their respective previews under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [garage yard](http://127.0.0.1:5173/?site=RE02) uses RE02 by olegolegperepelica under CC BY 4.0. The closed bay was removed and textures compressed to WebP. RE01 and RE07 reuse B1 and G7.

Explore the [building library](http://127.0.0.1:5173/binalar.html?lang=en) for playable visits, interior photos, Unity and Sketchfab candidates, and four interior layouts. The 64 locations and variants include rooms and stairs. CT codes identify facades sharing eight floor plans. Use the interaction filter to distinguish scripts, movable components and clips. Picks are saved locally and can be exported as JSON.

The library uses game captures and creator previews. [Candidate credits](public/catalog/buildings/assets.json) list each author, original page and license. Unity packages remain on the Asset Store under their publisher terms. Sketchfab candidates list CC BY or CC0 individually. Check attribution, collisions, material compatibility and frame time before integration. Download size is not a runtime memory estimate.

Browse the [149 map picks](http://127.0.0.1:5173/koleksiyon.html?group=current). The list includes component parts, motions and references. The browser keeps the UNI4 village layout without stacking the Unity export on top of the playable scene. The player rig, jump transitions, surfaces, doors, fixtures and inventory icons support the selected models.

| [North City](http://127.0.0.1:5173/?site=CT56) | [Blackwood farm](http://127.0.0.1:5173/?site=V7) |
| --- | --- |
| ![North City](assets/selection-city.webp) | ![V7 porch](assets/selection-v7.webp) |
| [Hospital](http://127.0.0.1:5173/?site=clinic) | [Metro](http://127.0.0.1:5173/?metro=1) |
| ![Hospital](assets/selection-clinic.webp) | ![Metro](assets/selection-metro.webp) |
| [Police reception](http://127.0.0.1:5173/?site=PS08) | [Interrogation room](http://127.0.0.1:5173/?site=PD02) |
| ![Reception with the tactical hatchet](assets/precinct-lobby.webp) | ![Interrogation room with the machete](assets/precinct-room.webp) |

UNI2 workers guard entrances, platforms and tracks. UNI3 medics patrol the hospital corridor and nearby streets. Platform and street populations have separate activation ranges. Repeated facades share geometry, and distant infected skip accessory draws and shadows.

## Animation previews

The [nine in-game clips](http://127.0.0.1:5173/animasyon.html?group=active) replace survivor walking and running (AN01, AN03), infected walking and idle (AN28, AN30), and death on both rigs (AN13). Press **E** to pick up an item (AN08) or open a chest (AN19). Face a clear ledge 0.65–1.15 m high and press **Space** to climb (AN17). Swing the axe near a tree to chop (AN21). The [tree demo](http://127.0.0.1:5173/?camp) starts with an equipped axe in development.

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

Each of the eleven outlying villages has six homes drawn from F1–F5 and a [derelict hall](http://127.0.0.1:5173/?site=G8). The new entrances stay open. Walk straight in and use **E** at a chest.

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
| ![M3 platform](assets/depot.webp) | ![Hospital entrance](assets/hospital.webp) | ![Farm](assets/farms.webp) | ![Underground](assets/bunker.webp) |

- Descend the [M3 stairs](http://127.0.0.1:5173/?metro=3) in North City. Search the platform for supplies or use the blue signs to transfer. Approach the [mountain bike](http://127.0.0.1:5173/?site=bike) and press **E** to ride.
- Look for the crowbar in the [city hospital](http://127.0.0.1:5173/?site=clinic) across the street from M3 and the bat in the [barn](http://127.0.0.1:5173/?site=farms). Select them with **Tab** or **3** and **4** for the bat and crowbar respectively.
- Follow the southern road past the [forest cabins](http://127.0.0.1:5173/?site=cabins). Press **E** at the [concrete hatch](http://127.0.0.1:5173/?site=bunker) to enter the bunker. Return to the entry point and press **E** to leave.
- Z5 and Z6 use the infected animation skeleton in limited encounters. They use approximate skin weights fitted to the static source meshes.

### Metro and shelters

Visit [M1](http://127.0.0.1:5173/?metro=1) in the northwest or [M2](http://127.0.0.1:5173/?metro=2) in the southeast. Walk down the main stairs to reach the platform. The three yellow stairways on the minimap connect it to a 114 m stretch of track. Search the raised maintenance lockers near the tracks. Take the green stairs back to street level or press **E** by the blue destination sign to travel to the other stop. M1 and M2 share the M2 model. The central stop M3 uses the selected M1 model and has water on the locker. Press **E** at the blue signs for direct transfers between all three stations. Only the stair openings and railings are visible at street level.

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

![Inventory with item thumbnails](assets/inventory-items.webp)

| Forest shelter | Underground storeroom |
| --- | --- |
| ![Timber hut](assets/hut-preview.webp) | ![Cellar and stair map](assets/cellar-preview.webp) |

- Use **WASD** to move, **Shift** to sprint, **Space** to jump over low obstacles (12 stamina), and the **mouse** to look around. You start unarmed with an empty inventory. Find a melee weapon before attacking with **left-click**. Five zombie bites end the run unless you heal.
- Press **E** to open doors and pick up items, **Tab** to open your inventory, and **M** to open the map. You can carry 3 items without a backpack, 6 with a small backpack, or 9 with a large one.
- Press **E** near a bicycle to mount. Use **W** to pedal, **A/D** to steer, **S** to brake, **R** to reverse, and **Shift** for more speed. Slow down and press **E** to dismount. The map marks settlements, tree cover, and bicycles.
- Follow the northern road into North City. The 60 blocks include six shops, Kuzey 17, three metro entrances, a hospital and 49 residential lots with 21 Midnight Streets facades. Use **E** at the original front doors. The three-storey blocks have switchback stairs at the left of the facade.
- [Start at the backpack demo](http://127.0.0.1:5173/?city). Search the table on the right inside the first apartment. The apartment directly above it has a larger pack. Picking up a better backpack replaces the one on the survivor's back.
- [Start at Kuzey 17](http://127.0.0.1:5173/?apartment=17) to try the two-storey apartment marked **17** on the map. Press **E** near the door, then walk down the hall, turn left and approach the stairs from the back wall. Expect more infected in the city. Infected paramedics spot you from farther away, while heavy workers take twice as much damage to kill as walkers. Howlers alert nearby infected for nine seconds. All infected walk, even at close range or when alerted. Fast cycling attracts nearby infected.
- Food and water drain faster during exercise. At 25% or below, each slows movement independently. Sprinting depletes stamina in about 12.5 seconds. Walk or stand still until stamina reaches 35% to sprint again. Standing still recovers stamina faster.
- Find water, milk, soda, apples, bread, and chocolate on tables and shop counters. Select a supply in **Tab** to see its effects, use it, or store it in a chest. Canned food also restores 45 food.
- Bandages restore 20 health, first aid kits restore 45, and canned food restores 10. Salvaged timber provides 2 wood. Use supplies from the inventory.
- Search intact houses and doorless ruins for supplies. Cut down a tree with three axe strikes to receive 3 wood automatically.
- Search furniture and chests instead of the ground. Only homes, including [cabins](http://127.0.0.1:5173/?site=B2), and [old cottages](http://127.0.0.1:5173/?ruin) contain pre-placed chests. Face one and press **E**. The chest and **Tab** inventory use matching thumbnails rendered from the game models. Click an item on either side to transfer it. Close with **E** or **Esc**. Contents last until the run ends.
- Open **B** and select **Storage chest** or press **9** while building. Each chest costs 6 wood and holds 12 items. Place one on dry ground or on a floor over water. Empty it before undoing placement.
- Press **B** for floors (2 wood), walls or window walls (3), doorways (4), stairs or roofs (5), and railings or windows (1). Click to place, **R** to rotate and **X** to stop. While building, use **1–9** to switch pieces. Aim down to build closer. Face a plain wall or a window opening and select **Window** to fit a fixed glass pane.
- Press **Z** while building or use **Undo** in the build menu within six metres of the last piece to recover its wood. Undoing a window restores the original wall. Keep stair entrances and landings clear. If the tile ahead has no roof supports, the roof preview snaps to the supported room you are standing in.
- [Build over the creek with 150 wood](http://127.0.0.1:5173/?creek&build) on the development server. Extend floors from the bank, then place stairs on a floor. Pilings are included over water. Climb the stairs and face forward to snap the first upper floor to the landing. Repeat up to eight levels. Roofs need two opposing walls.
- The north-up minimap tracks the player, roads, tree cover, buildings, bicycles and clearings. Cyan stair icons mark huts with cellars. Walk down the stairs to switch the minimap to the cellar plan. The green strip marks the exit.
- Try the [north hut](http://127.0.0.1:5173/?shelter=1), [west hut](http://127.0.0.1:5173/?shelter=2) or [south hut](http://127.0.0.1:5173/?shelter=3) on the development server. By default, the first has an infirmary and the second has a storeroom. Use **E** at the supply table.
- Tent icons on **M** mark five level clearings, including two near waterfalls. On the development server, [start with an axe at a clearing](http://127.0.0.1:5173/?camp). Felling a tree frees its footprint. Placing a ground floor clears the stump and low vegetation.
- Try [construction with 150 wood](http://127.0.0.1:5173/?build) on the development server or [start in Blackwood](http://127.0.0.1:5173/?forest).

Each run starts at a random point along a road. Each outlying settlement has seven searchable buildings. Roads north of the city lead to [Highridge](http://127.0.0.1:5173/?village=ridge) and [Northhaven](http://127.0.0.1:5173/?village=haven). Follow the southern highway beyond Blackwood for [Orchard Hill](http://127.0.0.1:5173/?village=grove) and [Stonepit](http://127.0.0.1:5173/?village=quarry). Open city doors with **E** and walk directly into the farm homes. Starting a new run resets loot, constructions, zombies, and bicycle locations.

Follow the southeast dirt track to the abandoned farm. You can enter the barn through its open doors and search the worktable. The farm has its own marker on the field map.

## Optional survivor animations

Download [Human Basic Motions FREE by Kevin Iglesias](https://assetstore.unity.com/packages/3d/animations/human-basic-motions-free-154271) in Unity Package Manager. After `npm ci`, run `python scripts/prepare-motions.py` with Python 3. Pass the downloaded `.unitypackage` path as an argument for a custom cache location. Restart Vite after conversion.

The optional package supplies jump, fall and landing transitions only. Game physics controls displacement. Keep the package and generated `assets/local/motions.json` private. Builds made without this file use the bundled animations.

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

## Performance and deployment

The browser loads village exteriors at 120 m, the abandoned farm at 145 m and the residential city pack within 155 m of the district. A 32 m buffer prevents repeated loading at the boundary. Door, loot and collision state persist after the visual resources are released. Terrain is generated in 150 m tiles. Trees within 27 m use instanced trunks and foliage. Beyond that, camera-facing silhouettes share one texture and are culled by view and distance (210 m). Shared characters, materials, furniture and equipment are initialized at startup.

The browser prototype uses multi-draw for compatible city meshes when supported, indexes nearby walls, batches repeated city models, draws terrain details in regional GPU batches, skips distant groups of grass and shrubs, and limits the render buffer to about 3.7 million pixels at high resolutions. Zombies activate in regions near the player. The Unity village export caps texture dimensions at 512 pixels to reduce its Web download. Frame rates on target hardware are still unmeasured.

The single-player game can be deployed by serving `dist/` as static files. The Unity preview also produces static files. For a production Unity Web deployment, configure the host to serve the correct headers for the chosen compression format. [Unity Web deployment guide](https://docs.unity.com/en-us/engine/6000.0/manual/platform-specific/webgl/building-distribution/deploying)

## Third-party 3D assets

The browser and Unity use the same character models. The game ships an unarmed survivor and two distinct infected characters as optimized GLBs with embedded textures.

- The survivor, infected road worker, and infected paramedic are based on CC0 MakeHuman character data exported with Ara 3D Gen. The bicycle and its synchronized rider animations also come from Ara 3D Gen. Zombie textures were recolored, and the models were simplified for real-time use. [Ara 3D Gen and its licensing notes](https://github.com/olatunde85/3d-gen#licensing) · [MakeHuman](https://github.com/makehumancommunity/makehuman)
- Zombie idle, walk, and scratch motion incorporates clips from the free CC0 edition of Quaternius’s Universal Animation Library 2, retargeted to the infected characters. [Universal Animation Library 2](https://quaternius.itch.io/universal-animation-library-2)
- Blackwood uses five baked variants of pine, oak, aspen and ash from Daniel Greenheck’s [EZ-Tree](https://github.com/dgreenheck/ez-tree) 1.1.0 ([MIT](assets/EZ-Tree-LICENSE.txt)). Ground cover reuses the ash leaves. Bark sources include [TextureCan pine](https://www.texturecan.com/details/588/), [TextureCan birch](https://www.texturecan.com/details/221/) and [Poly Haven brown bark](https://polyhaven.com/a/bark_brown_02).
- Meadow, soil and path materials use GroundGrass 01 and GroundDirt 01 from [Texture Pack: Dirt Ground 01](https://juliovii.itch.io/ftp-dirt-ground) by JulioVII ([CC BY](https://creativecommons.org/licenses/by/4.0/)). Selected base color and OpenGL normal maps were resized, converted to WebP and blended with forest litter in the terrain shader.
- The three forest huts combine Quaternius Medieval Village MegaKit details with furniture, storage, shelves, wall sections and torch fixtures from [KayKit Dungeon Pack](https://kaylousberg.itch.io/kaykit-dungeon-pack) by Kay Lousberg ([CC0 models](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0)). These parts share a compressed GLB streamed at 128 m. The walkable stair openings, timber shells and basements are built in the browser.
- The terrain combines leaf litter and forest mud at Blackwood and the four outer camps with dry soil on rural tracks. City streets use cracked asphalt, sidewalks use dirty concrete and village squares use cobblestone.
- Trees in the Unity export, stumps, rocks, furniture and consumables in the browser version use Kenney's [Nature Kit](https://kenney.nl/assets/nature-kit), [Furniture Kit](https://kenney.nl/assets/furniture-kit) and [Food Kit](https://kenney.nl/assets/food-kit) (CC0). Selected GLBs live in `assets/supplies/`. The food palette is embedded. Furniture and foliage use vertex colors and a muted palette.
- The browser city uses nine adapted residential designs from [Midnight Streets: Houses & Shops](https://jericowalang.itch.io/midnight-streets-houses-shops) by Jerico. The free asset license permits modification and use in personal and commercial games, but prohibits standalone redistribution or resale. The game combines these into a compressed scene with distance variants. Original doorway and stair locations are preserved.
- Backpacks ([small](https://poly.pizza/m/vF7TuXCPDH), [large](https://poly.pizza/m/2g9Jm7kvIU)), [knife](https://poly.pizza/m/N9bfPFP1hr), [axe](https://poly.pizza/m/W0UYZPYSXf), [water bottle](https://poly.pizza/m/KpxDpidn1Z), [first aid kit](https://poly.pizza/m/Hp80p6148W) and [log](https://poly.pizza/m/L4E32Wee6C) by Quaternius, CC0 via Poly Pizza.
- [Bandage](https://poly.pizza/m/1NDBCuuP_W4) by Poly by Google, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Scaled and material colors adapted for gameplay.
- North City uses 21 of the 47 facade variants and all nine floor plans in the city kit. Awnings and overhangs in these meshes and eight buildings in the earlier Unity preview come from [City Kit (Commercial)](https://kenney.nl/assets/city-kit-commercial) by Kenney (CC0), with the palette embedded in each GLB and muted colors in-game.
- Wheelbarrow by tevy. CC0. [Wheelbarrow](https://tevy.dev/models/wheelbarrow)
- Walls, doors, windows, roofs, stairs, wagon, and crates from Quaternius’s free Medieval Village MegaKit Standard. CC0. The legacy Unity preview and collection retain the village kit. The playable villages use the selected farm homes. [Medieval Village MegaKit](https://quaternius.itch.io/medieval-village-megakit)
- **Abandoned Farm | PSX Environment** by McPato, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The adapted GLB keeps the barn, yard props and crops, with resized textures and combined meshes. The farm was placed on the game's terrain and given its own collision and loot. [Original model and download](https://mcpato.itch.io/abandoned-farm-psx-environment-asset)
- Kuzey 17 uses [Brick Wall 02](https://polyhaven.com/a/brick_wall_02) and [Damaged Plaster](https://polyhaven.com/a/damaged_plaster) from Poly Haven (CC0). The 1K brick color and normal maps are compressed as WebP.
- Timber, stone, and roof materials from Poly Haven. CC0. [Brown Planks](https://polyhaven.com/a/brown_planks_07) · [Mossy Stone Wall](https://polyhaven.com/a/mossy_stone_wall) · [Clay Roof Tiles](https://polyhaven.com/a/clay_roof_tiles)


### Police station, tools and surfaces

The following [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) models were scaled, reoriented and texture-compressed. PS08 uses the original reception wing with a custom exterior. PD02 has a relocated chair. The tools have hand-relative pivots. The [Poly Haven](https://polyhaven.com/license) surfaces use compressed 1K base colors.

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

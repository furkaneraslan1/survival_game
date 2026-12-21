# Last Watch | Blackwood County

[Play locally](../../README.md#run-locally) · [Chapter walkthrough](../../CHAPTER-01.md) · [Edit the county](../../atlas/README.md) · [Survivor studio](../../assets/casting/README.md)

The first trip should take a new player from isolation to safety in about 5–10 minutes on foot. Start in the southeast corner of the county, give the player a reason to follow the radio and let them choose the route. Reaching the guards should feel like a relief. Each later refuge needs a different reason to risk leaving it.

![Blackwood County planner with four refuges and the proposed journey from St. Alden to Eden](county-plan.jpg)

## What you can play

| Ward 03 | Gate 07 |
| --- | --- |
| ![A survivor waking to the evacuation broadcast in Ward 03](ward.jpg) | ![Calling the guards at the Waterworks entrance](gate.jpg) |
| Pick up the bandage, open the ward and work through triage. The admissions log leads to the dispatch slip and the optional pharmacy delivery. | Approach on foot. The guards cover the gate and infected stay outside even during entry. Speak to Mara for the next clue. |

The story starts at 06:12. Choose one of ten survivors, a name and an outfit. Outside, Laurel Avenue offers a direct, exposed route past traffic and roadside supplies. The western bypass trades distance for cover. Players can cross between the routes or drive. There are no mandatory road checkpoints.

![Driving the Ranger toward Waterworks on Laurel Avenue](ranger.jpg)

The Ranger and ATV sit on opposite sides of the emergency exit. Damage, repair timber and nearby tools give the player reasons to stop. On foot, collect gear, manage food and water, cut trees, build a camp, store items and rest. See the [controls](../../README.md#last-watch--blackwood-county) and [hospital floor plan](../../assets/campus.svg).

**End of the playable chapter.** Mara says the ward was cleared last night, yet someone used its radio to ask for the player by name. Delivering the sealed pharmacy case earns one medkit. Missing the case never blocks the conversation.

## Where the story goes next

The 6 × 6 km county contains all four protected compounds. Only Waterworks has a playable story encounter. The distances below follow the planner's roads between markers. They describe the proposed journey, including bends and detours.

| Leg | Road distance | Current state and design direction |
| --- | ---: | --- |
| St. Alden → Waterworks | 1.19 km | Playable. A return to the ward to investigate the transmission is a possible follow-up. |
| Waterworks → Ironhaven | 6.59 km | Proposed workshop and supply missions. A repaired bridge could shorten return trips. |
| Ironhaven → The Citadel | 13.10 km | Proposed urban factions. Earning their trust could open a route north. |
| The Citadel → Eden | 11.12 km | Proposed mountain approach through the north tunnel. Follow the broadcasts to their source. |

Before expanding the story, decide what forces the player to leave Waterworks, what evidence they carry and how Ironhaven reacts if they missed the pharmacy case. Keep the optional delivery optional.

## Map and implementation guide

Run `node atlas/serve.mjs` and open [the planner](http://127.0.0.1:5187/). Enable **Your sketch** to compare the original linework. Edit markers, routes, areas and notes, then export JSON for review. The planner stores local changes under ignored `assets/local/`. Editing a draft leaves the playable world and saves unchanged.

| Design or system | Where to work |
| --- | --- |
| Original sketch, district footprints and road samples | [Geography](../../atlas/geography.mjs) and [proposed features](../../atlas/proposal.mjs) |
| Hospital and refuge interiors, objectives and routes | [Local layout](../../chapter-layout.mjs), [county coordinates](../../story-route.mjs) and [chapter logic](../../chapter.js) |
| County streaming, terrain and map | [Tile lifecycle](../../county-stream.mjs), [ground](../../county-land.mjs) and [player map](../../story-map.js) |
| Survivor selection, clothing and animations | [Welcome flow](../../welcome.js), [survivors](../../survivors.js) and [model credits](../../MODEL-CREDITS.md) |
| Equipment, camps and vehicles | [Inventory](../../inventory.mjs), [camp](../../story-camp.js) and [vehicles](../../story-vehicles.js) |

County coordinates use metres from the centre, east along X and south along Z. Ward 03 starts at (1840, 2672.5). Gate 07 is at (2590, 2099). The district markers are reference points. Use the actual spawn and gate when testing travel.

## Review a change

![Development travel panel with scene jumps and coordinate teleportation](travel.jpg)

1. Run `npm run dev` and start as a guest. Test the hospital plan and the outdoor county map with **M**. Walk both routes and check the gate with and without the pharmacy case.
2. Use **F2 → Travel** to repeat a scene or inspect a refuge. Scene jumps set doors and objectives. Teleporting keeps the current objective. **F3** shows performance and position. **F4** hides the HUD.
3. Run `node --test atlas/*.test.mjs`, `npm test` and `npm run build`. Follow the [studio checks](../../assets/casting/README.md) for asset changes. Use a disposable development database for account checks.

**Save compatibility.** The matching account server accepts a separate `story` section. Prior seeded worlds remain stored but are inaccessible from the Story menu. Guest progress lasts until reload. Using a gameplay override suspends saving until reload. Before any release, verify an old account can save and resume Story without losing its other sections. See [deployment guidance](../../DEPLOY.md).

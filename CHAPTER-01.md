# The Last Broadcast

[Play the opening](http://127.0.0.1:5173/) · Blackwood County · Day 1 · 06:12

You wake to the sound of your own heart monitor. The bed next to yours is empty. A voice on the ward radio is repeating the same instruction. Get out of St. Alden and find Gate 07.

Head through triage and turn left outside for Laurel Avenue. The road swings north and then northeast to Waterworks. The longer bypass starts to the right, behind the hotel. Both routes meet at the south gate. You can leave the road and explore freely.

The Ranger is to the left beyond the ambulance, with repair timber nearby. The Marshstalker ATV and an axe are on the right. Press **E** to enter or exit at low speed. On foot, **L** operates the flashlight. In the Ranger, **L** switches the headlights and **T** repairs the parked vehicle for two wood. Park short of Gate 07 and call the guards on foot.

## Reaching Gate 07

| Place | What the player sees | What the player can do |
| --- | --- | --- |
| Ward 03 | A monitor, a spare bed and a sealed sliding door | Pick up the bandage by the monitor. Try the inventory before opening the door. |
| Triage | A disused ward, one infected and green exit signs | Take drinking water and a crowbar, or run for the double doors. |
| Reception | Waiting room to the left of triage | Read the admissions log and follow the paper trail to a dispatch slip in patient records. |
| CT imaging | Scanner and recovery beds to the right | Look for bandages before heading outside. |
| Emergency forecourt | A field tent and two open storefronts | Collect the sealed case at Laurel Pharmacy and read the night porter’s ledger at the Northline Hotel. |
| Laurel Avenue | About 1.2 km of paved road, stopped traffic and groups of infected | Follow the amber line on the map. Stop for supplies at the signs for 07. |
| Hospital bypass | About 1.5 km of trails and service roads through the woods | Take the dashed green route past smaller groups of infected. |
| Gate 07 | Two guards, two firing positions and a steel gate | Call the guards, wait for the gate and cross the threshold. They fire at approaching infected. |
| Waterworks | Clinic, bunks, garden beds, an intake desk and radio mast | Meet Mara and pick up a backpack. The player can stay in the refuge or ask to leave. |

**Controls** · Move with WASD. Hold Shift to run. Use E near doors, supplies, documents and people. Left-click to strike. I opens the inventory. Space skips the wake-up shot.

**M** opens the [floor plan](assets/campus.svg) inside St. Alden and its neighbouring shops, or the county map outdoors. The floor plan faces the exit to the south. The county map faces north. Switch maps with the button below the chart. The white arrow shows your location and direction. Drag the county map to pan, scroll to zoom, or use **Locate me** to see nearby supply stops. **Full county** shows the four refuges.

**Optional delivery** · Teal diamonds mark notes and the sealed case. You can take the case straight from the prescription counter even if you missed the dispatch slip. It travels with you outside the inventory. Give it to Mara at Waterworks for one medkit. You can also skip the delivery and go straight to the gate.

## Where the opening ends

Mara knows who cleared the hospital last night. She also knows someone has just asked for you over its radio. The chapter ends on that revelation. A return trip to the ward, following the radio signal, is an option for a future chapter.

## Implementation notes

- Story uses the county in east X and south Z metres. The ward starts at (1840, 2672.5) and the guarded entrance is at (2590, 2099). The hand-built buildings retain their local coordinates. The story places them on the county terrain and transforms their collision shapes and interactions.
- Terrain, roads, exterior buildings and vegetation stream around the player. The camera, NPCs and player follow the same ground triangles. Only nearby infected need animated models. Deaths and pickups persist during a run.
- Waterworks has the story NPCs. Ironhaven, the Citadel and Eden have protected compounds and roads. Their quests are still to come.
- The perimeter has physical walls and a working gate. Infected movement separately excludes the refuge, including the open threshold. No infected start inside. The gate closes after passage.
- Guest runs last until reload. Account runs autosave the chapter in a separate `story` section, preserving any previously generated worlds.
- Run `npm run test:chapter` to walk both escape routes and the delivery detour, check the locked ward, use inventory and map controls, exercise the gate and verify the final conversation and one-time reward.

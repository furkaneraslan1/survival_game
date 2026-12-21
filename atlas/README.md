# Blackwood County

Run `node atlas/serve.mjs` from the project root and open [the local planner](http://127.0.0.1:5187/). It runs independently of the game. Map edits have no effect on generated worlds or player saves.

## Work on the map

- Choose a stop in **Journey** to zoom to it. Drag a marker to move the stop, its district and the ends of the connecting roads. Edit the bends separately.
- Select a place to write a note. Search by note or name in **Places**. **Notes** includes the overall direction and individual location notes.
- Use **Pin**, **Route** or **Area** to add an idea. Click points and choose **Finish**, or drag to trace. Double-click an edge to insert a vertex, then drag to reshape it. Right-click a vertex to remove it.
- Scroll or pinch to zoom. Shift-drag to pan while drawing. Use **Measure** for distance. Press F for the county view, Esc to cancel, and Ctrl+Z or Ctrl+Shift+Z to undo or redo.
- Turn on **Map layers → Your sketch** to compare the original linework in purple with the editable map.

## Save and share

The local server saves edits to `assets/local/blackwood-plan.json` and keeps the previous revision as `assets/local/blackwood-plan.previous.json`. Both files are ignored by Git. **Save for review** finishes pending writes and provides a message to paste into the project chat. It sends nothing externally.

Use **Export** for a PNG of the visible layers or an editable JSON backup. Import accepts either JSON export or either local revision file. A stale browser cannot overwrite a newer revision. Export any unsaved changes before reloading after a conflict.

## Design assumptions

The original 3.6 km sketch is scaled to a 6 km square with X increasing east and Z increasing south. The centre is (0, 0) in metres. The design keeps all 159 road samples, removes a small loop in Ironhaven's filled outline and adds connections to the five arrival points. The artwork, buildings and proposed routes are conceptual.

| Journey | Along the proposed road |
| --- | ---: |
| St. Alden Hospital to Waterworks | 1.19 km |
| Waterworks to Ironhaven | 6.59 km |
| Ironhaven to The Citadel | 13.10 km |
| The Citadel to Eden | 11.12 km |

Distances run between markers. The first refuge boundary is closer than its centre. The 5–10 minute opening is a target to test in the playable world.

Run `node --test atlas/*.test.mjs` to check geometry, editing and storage validation.

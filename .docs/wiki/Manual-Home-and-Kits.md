# Manual: Home and Kits

A **kit** holds everything a film is made from: your media with licences, the music, the style, the product's information and claims. Home helps you start; the Kits page fills a kit.

## Home

Home opens at start (turn this off in Preferences, General, Startup, **Show Home at launch**) and from **File, Home** (Ctrl+Shift+H or Cmd+Shift+H) or the Home button on the rail.

| Part | What it does |
|---|---|
| Side list: **Start**, **Kits**, **Templates**, **Outputs** | The views of Home: the start view, all kits, all templates, and recent outputs |
| **Open kit** | Appears when a kit is open: goes back to it |
| **Go to** | Each page of the rail, with its Alt key (Alt+1 to Alt+8, Option on macOS) |
| **Create** | **New kit**, **New from a template** and **Import a template** |
| **Make a promo film** | A short guide that says what the current kit needs next, with one button: **New kit...**, **Open kit**, **Add media**, **Add claims**, **Open in Kits** or **Preview** |
| **Recent kits** | The kits you opened lately; **See all** and **All kits** open the full list |
| **Film formats** | The aspects FormPromo makes: 16:9 (YouTube and sites), 9:16 (Reels and Stories), 1:1 (Feed square), 4:5 (Feed portrait), 3:4 (App Store portrait), 9:19 (Tall phone) |

Drag the edge of the side list to make it wider or narrower, or double-click the edge for the usual width; the arrow hides the list and brings it back. FormPromo keeps your choice.

## Make a kit

1. Choose **New kit** on the Kits page (or **File, New Kit...**, Ctrl+N or Cmd+N).
2. Type a **Name**. The **id** fills in; change it if you like (lowercase letters, digits and dashes).
3. **Product** defaults to the name. Choose **Create**.

The kit list on the left shows every kit; click one to open it. The **Check** box under the list shows what the kit is missing, and the rail's Kits button carries the number of errors.

## Add media

1. Fill in **Licence (required)**, for example `Owner's image`. Preferences, General, Licence and Role sets the default.
2. Optionally set **Role** (what the file is for, such as `backdrop`, `logo`, `intro-image`, `poster`, `music`) and **Credit** (the photographer or source).
3. Drop images, video, audio or fonts onto **Drop images, video, audio or fonts here**, or choose **Add from disk** or **Choose files**. You can also drop files anywhere on the window: **Drop to add to the kit** appears. On Android use **Choose files**, which opens Android's own sheet.

Every file needs a licence; FormPromo will not add one without it.

### The Assets tab

A table of every file with its kind, role, licence, size and **Used by** (which template slots use it). Use **Search assets** and the kind filter to narrow it. A row's more button opens **Copy path**, **Show in folder** (desktop) or **Copy full path**, **Remove from kit**, and **Remove and delete file**.

### The Music tab

An audio file with the role `music` (or the first audio file when the kit has none) becomes the kit's track. FormPromo measures its **BPM**, **Bars** and **Markers**. A film needs a **bed** cut for each template cut:

1. Choose **Cut a bed**.
2. Type the **Cut id** (for example `s30`) and the **Seconds**.
3. Turn on **Replace an existing bed for this cut** to redo one.

A bed always has music to its end. When the track is too short for the length you typed, no bed is made and the message says how long a bed it can fill.

Music analysis does not run on Android.

### The Targets and motion tab

**Targets** are the places the film goes (YouTube, Stories, Feed, App Store), each with an aspect and a cut. Choose **Add target**, fill in the id, cut and aspect. FormEncoder delivers one file per target. **Motion and safe zone** sets the **Motion profile** (Calm, Crisp or Lively) and the **Safe zone**.

### The Evidence and charts tab

Evidence files back up claims. A chart is drawn from **Points, one per line: label | value | as shown (optional)**, for example `Before | 120` and `After | 40 | 40 ms`, with a **Chart title** and a **Unit**.

## Open, switch and forget kits

- **File, Open Kit...** (Ctrl+O or Cmd+O) shows all kits on Home.
- The kit switch in the top bar changes the kit for every page; its menu has **Manage kits**.
- Preferences, Workspace, **Forget the remembered kit and template** clears the remembered kit, template and recent kits. The kits stay.

Related: [[User-Manual]] · [[Manual-Style-and-Info]]

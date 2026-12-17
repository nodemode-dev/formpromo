# Manual: Templates and the Template editor

A template is a film's plan: its scenes, its cuts (lengths such as 15 or 30 seconds) and the timing of each step against the music. FormPromo comes with 76 built-in templates; you can duplicate them, make your own and share them as `.fptemplate` files.

## The Templates page

| Control | What it does |
|---|---|
| **Search templates** | Filters by name, description and tag |
| Wave filter: **All**, **1** to **5**, **User** | Shows one wave of built-in templates, or only your own (**User**) |
| **Any aspect** | Only templates cut for one aspect |
| **Any host** | Only templates that support a host: `preview`, `formcut` or `formvfx` |
| **Fits the kit** | Only templates the current kit has everything for |
| Tags, **More** | Filter by tag; **More** shows the tags that do not fit on one line |
| **Make posters** | Draws gallery pictures for templates that have none |
| **Import** | Adds a `.fptemplate` (or `.zip`) file as one of your templates |
| **New blank** | Starts an empty template of your own (give it a **Name** and an **Id**) |

Click a card to preview the template in every aspect it supports, with your kit or the **Sample kit**, then choose **Use this template**, or **Use** on the card. A card's **Duplicate** button makes your own copy (it asks for an **Id** and **Name**), and **Delete** removes one of your own templates.

Opening a `.fptemplate` file from the file manager opens the Import template dialog for it, and the imported template is selected.

## The Template editor

Open it from the rail or with Alt+5. With no template it shows **Pick a template to edit** and **Start blank**. A built-in template opens read-only with **Duplicate to edit**.

### The toolbar

| Button | What it does |
|---|---|
| **Validate** | Checks the template and says "The template is valid", or how many problems it found, showing the first |
| **Revert** | Throws away unsaved changes |
| **Import** | Loads a `.fptemplate` file |
| **Export** | Downloads the template as a `.fptemplate` file |
| **Save as** | Saves a copy as a new template |
| **Save** | Saves your template. **Unsaved** shows while there are changes |

### The four tabs

| Tab | Fields |
|---|---|
| **Template** | **Name**, **Description**, **Tags**, **Version** (like 1.0.0), **Hosts**, **Aspects (the layouts the preview shows)** |
| **Cut** | Each cut's **Id**, **Label** and **Seconds**; a cut needs at least one step |
| **Scene** | **Kind of scene**, **Act** (scenes in one act share a colour), **Label**, **Settings (params)**, **Per aspect settings (layouts)**, **Slot bindings (slots)**. A slot is filled from **Kit text**, a **Claim**, or **Wording** that belongs to the template, or **Leave empty** |
| **Step** | **Scene**, **Repeat for** (**One scene**, **Each feature**, **Each claim**, **Each platform**), timing (**Bars**, **Fill** or **Fit item**), **Start at marker** or **After the previous step**, **Offset (bars)**, **Limit (items)**, **Skip (claim ids)**, **Optional**, **Requires role** |

The **Timeline** shows the cut's steps against the bars. **Add a scene** adds one; each scene row has **Move up**, **Move down**, **Duplicate** and **Delete**, and the scene id can be changed with **Rename scene**.

## Share a template

1. In the Template editor choose **Export**. On a computer the file is saved to your downloads; on Android, Android's save sheet asks where (see [[Manual-Android]]).
2. Send the `.fptemplate` file.
3. The other person chooses **Import** on Templates, or **File, Import Template...**, or opens the file.

From the command line: `./formpromo template export <id>` and `./formpromo template import <file>`.

Related: [[User-Manual]] · [[Manual-Preview-and-Outputs]]

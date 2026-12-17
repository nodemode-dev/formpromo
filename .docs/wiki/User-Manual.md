# FormPromo User Manual

FormPromo makes promo films from your own media, your style and claims you can back up. You fill a **kit** with images, video, music and logos (each with a licence), set the kit's style and the product's information and claims, pick a **template**, preview the film, and then render an MP4 or hand the promo to FormCut, FormVFX or FormEncoder.

This manual is for the person using the app. Developers start at [[Home]].

## The window at a glance

| Part | What it is |
|---|---|
| Titlebar and menus | File, Edit, View, Window and Help. On macOS they are in the menu bar at the top of the screen; on Linux and Windows FormPromo draws them in its own titlebar |
| Rail (left) | The pages: Kits, Style, Info and claims, Templates, Template editor, Preview, Outputs, Agents, plus Home and Preferences |
| Top bar | The kit switch, the template, and the Cut, Aspect and Track the preview and every export use |
| Page | The page you picked on the rail |
| Terminal dock (bottom) | Terminal tabs, agent programs and the Assistant; Ctrl+J or Cmd+J opens and closes it |
| Status bar | The engine's state, the kit check and the Jobs list |

## Pages of this manual

| Page | Covers |
|---|---|
| [[Manual-Home-and-Kits]] | Home, making a kit, adding files with licences, music beds, targets, evidence, the kit check |
| [[Manual-Style-and-Info]] | Style (palette, type, motion, safe area) and Info and claims (product, claims with sources, copy, features, platforms) |
| [[Manual-Templates]] | The template gallery, importing and exporting `.fptemplate` files, and the Template editor |
| [[Manual-Preview-and-Outputs]] | Building and playing the preview, rendering the film, FormCut, FormVFX and FormEncoder |
| [[Manual-Agents-and-Assistant]] | The Agents page, agent programs in the dock, approvals, providers and the Assistant |
| [[Manual-Preferences-and-Shortcuts]] | Every menu item, every keyboard shortcut and every setting in Preferences |
| [[Manual-Android]] | FormPromo on Android tablets and phones |

## Your first film, step by step

1. Open FormPromo. Home shows **Make a promo film**.
2. Choose **New kit...** (Ctrl+N or Cmd+N). Give it a name; the id fills in. Choose **Create**.
3. On **Kits**, drop images, video, audio or fonts onto the drop zone, or choose **Add from disk**. Every file needs a licence: fill in **Licence (required)** before adding.
4. Add a music track with the role `music`, then open the **Music** tab and use **Cut a bed** for the cut you want (for example 30 seconds).
5. On **Info and claims**, fill in **Product**, then add **Claims**. Give every claim a source; a claim with none stops the film from building.
6. On **Templates**, turn on **Fits the kit**, pick a template and choose **Use**.
7. In the top bar pick the **Cut** and **Aspect**. On **Preview**, choose **Build** and play the film.
8. On **Outputs**, choose **Render film**. When the job finishes, the file is listed under **Builds in this kit**; choose **View** or **Download**.

## Files FormPromo uses

| File | What it is |
|---|---|
| A kit folder | Your media, style, info and claims, inside the kits folder of your workspace |
| `.fptemplate` | A template you can share: Export it from the Template editor, Import it on Templates or with File, Import Template... |
| `.mp4` | The rendered film |
| `.fc`, `.fvxproj` | Projects written by FormCut and FormVFX when you export to them |

Preferences, General, Settings Storage shows where the workspace, kits, your templates, engine data and the agent folder are on this computer.

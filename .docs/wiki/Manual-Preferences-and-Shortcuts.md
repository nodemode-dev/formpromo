# Manual: Menus, shortcuts and Preferences

In the shortcuts below, Mod is Ctrl on Linux and Windows and Cmd on macOS. Alt is Option on macOS. A shortcut does not fire while you type in a field, except Ctrl or Cmd with J, +, - and 0, and F1.

## Menus

| Menu | Items |
|---|---|
| **File** | **New Kit...** (Mod+N), **Open Kit...** (Mod+O), **Import Template...**, **Home** (Mod+Shift+H) |
| **Edit** | **Undo**, **Redo**, **Cut**, **Copy**, **Paste**, **Select All** (for text fields), **Preferences...** (Mod+,) |
| **View** | **Kits** (Alt+1), **Style** (Alt+2), **Info and Claims** (Alt+3), **Templates** (Alt+4), **Template Editor** (Alt+5), **Preview** (Alt+6), **Outputs** (Alt+7), **Agents** (Alt+8); **Terminal** (Mod+J), **New Terminal**, **Claude Code** (on Android: **Termux Agents** instead of these two), **Assistant**, **Light Theme**; **Zoom In** (Mod+=), **Zoom Out** (Mod+-), **Actual Size** (Mod+0) |
| **Window** | **Minimize**, **Maximize or Restore**, **Fullscreen** (macOS only), **Close Window** |
| **Help** | **formpromo Help** (F1), **About formpromo** |

On macOS the menus are in the menu bar at the top of the screen. On Linux and Windows they are in FormPromo's own titlebar; drag or double-click empty titlebar space to move or maximise the window, and resize from any edge.

## Other shortcuts

| Keys | Where | What it does |
|---|---|---|
| Mod+Shift+P (also Mod+K on macOS) | Anywhere | **Command Palette...**: type to find and run any command, including the Install commands |
| Space | Preview player | Play or pause |
| Left, Right | Preview player | One frame back or forward |
| Shift+Left, Shift+Right | Preview player | Ten frames back or forward |
| Left, Right | Tabs on Preview | The previous or next tab |
| Home, End | An open menu | The first or last row |
| Escape | A menu, a dialog, the tag list | Close it |

## Preferences

Open with **Edit, Preferences...** (Mod+,) or the gear on the rail. Sections:

### General

- **Startup**: **Show Home at launch**, **Open on the Templates page** (off: the window opens on the page you were last on), **Reopen the last kit and template**.
- **Licence and Role**: **Licence for new files** and **Role for new files**, used on the Kits page for every added file.
- **Settings Storage**: where the Workspace, Kits, Your templates, Engine data and Agent folder are, and the app and engine versions.
- **Applications Menu** (Linux AppImage only): **Add to the applications menu (AppImage)**.
- **About**: the licence (GPL-3.0-only) and the full licence texts of what FormPromo ships.
- **Reset**: **Reset All Preferences...** clears the theme, accent, Home and startup choices and the remembered selection. Kits, templates and agent approvals are kept. The window reloads.

### Interface

- **Theme**: the Form family's 26 themes, FORM-DARK by default, and FormPromo's own under **More looks**; **Accent** and **Accent strength**. **View, Light Theme** and the light or dark button switch quickly.
- **Interface Size**: 75, 90, 100, 110, 125 or 150 percent, or **Custom (%)** from 50 to 200.
- **Motion**: **Reduce motion** turns off the window's transitions (your films are not changed).
- **Window** (Linux only): **Use the desktop's titlebar** puts the menus in a row under the desktop's own titlebar.

### Workspace

- **Terminal**: **Terminal open** at the next start.
- **Agent dock tour**: the short tour shows once, the first time the dock opens. **Show agent dock tour again** brings it back.
- **Remembered selection**: **Forget the remembered kit and template**.

### Outputs

Each output keeps its options on the Outputs page; **Open the Outputs page** goes there.

### Plugins

- **Outside Agents**: **Agent access**: **Ask**, **Allowed** or **Blocked**.
- **Connected Apps**: whether FormCut, FormVFX and FormEncoder were found.

### Providers

The **Assistant** switch and the **Language Model Provider**; see [[Manual-Agents-and-Assistant]].

Related: [[User-Manual]]

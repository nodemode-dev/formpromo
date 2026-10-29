# Getting Started

## Install and run

```bash
./formpromo_oc_install && ./formpromo
```

The first command makes `backend/venv` with the engine's packages and installs the window's. The second builds `frontend/dist` when it is missing (Node 20.19 or newer), starts an engine on a free port with a fresh launch token and opens the window. Closing the window stops the engine. On Windows use `formpromo_oc_install.bat` and `formpromo.bat`.

`./formpromo help` lists every verb. `./formpromo doctor` says what is installed and whether the engine answers.

## Set the workspace

Footage, music and renders live in the workspace, never in the repository. Set `workspace` in `formpromo.config.json`, or `FORMPROMO_WORKSPACE`, before making anything.

## A first promo

```bash
./formpromo kit new my-app --product "My App"
./formpromo kit add my-app shots/*.png --licence "Owner's capture" --role backdrop
./formpromo kit check my-app
./formpromo template list
./formpromo export film --kit my-app --template feature-spotlight --cut s30 --out ~/Promos/spotlight.mp4
```

The same steps are in the window: Home has New kit and the recent kits, the Kits panel fills a kit, the Templates panel picks one, and Preview plays the promo before you export it.

## Development

```bash
./formpromo boot     # the engine and the Vite dev server together
./formpromo clean    # remove build output (--all also removes the venv and node_modules)
./formpromo counts   # the README's Code size table
```

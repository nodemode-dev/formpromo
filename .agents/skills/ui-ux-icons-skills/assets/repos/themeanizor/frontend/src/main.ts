// Entry: create the engine, load the extensions (registration is the import
// side effect), mount the UI. Adding a feature = add its folder under
// extensions/ and one import line here.

import "./styles/main.css";
import { Engine } from "./engine";
import { mountApp } from "./ui/app";

import "./extensions/colors";
import "./extensions/glass";
import "./extensions/background";
import "./extensions/typography";
import "./extensions/icons-panel";
import "./extensions/icon-library";
import "./extensions/panel-anatomy";
import "./extensions/stage-elements";
import "./extensions/export-panel";
import "./extensions/kit-library";

const engine = await Engine.create();
mountApp(document.getElementById("app")!, engine);

// dev/testing handle (harmless in production; the app has no secrets)
(window as unknown as { __themeanizor: { engine: Engine } }).__themeanizor = { engine };

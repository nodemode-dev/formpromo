(function () {
  var $ = FP.byId;
  var refs = {
    app: $("app"),
    chip: $("chip"),
    chipText: $("chip-text"),
    refresh: $("refresh"),
    kitNote: $("kit-note"),
    kitFilter: $("kit-filter"),
    kits: $("kits"),
    kitsBox: $("kits-box"),
    kitsEmpty: $("kits-empty"),
    cut: $("cut"),
    aspect: $("aspect"),
    track: $("track"),
    intoNew: $("into-new"),
    intoPlace: $("into-place"),
    tplNote: $("tpl-note"),
    tplFilter: $("tpl-filter"),
    chips: $("chips"),
    tpls: $("tpls"),
    tplsEmpty: $("tpls-empty"),
    build: $("build"),
    buildText: $("build").querySelector("span"),
    status: $("status"),
    statusText: $("status-text"),
    retry: $("status-retry"),
    undo: $("status-undo"),
    down: $("down"),
    downTitle: $("down-title"),
    downText: $("down-text"),
    folder: $("folder"),
    version: $("version")
  };

  function natural(a, b) {
    return String(a).localeCompare(String(b), undefined, { numeric: true });
  }

  function findBy(list, key, value) {
    for (var i = 0; i < (list || []).length; i++) if (list[i][key] === value) return list[i];
    return null;
  }

  function fitKeyOf(s) {
    return s.kitId + "|" + s.cut + "|" + s.track;
  }

  function derive(s) {
    var tpl = findBy(s.templates, "id", s.templateId);
    var cuts = s.kit ? s.kit.cuts.slice() : [];
    var from = [];
    if (tpl) from = tpl.cuts || [];
    else if (s.kit && !cuts.length) {
      var seen = {};
      (s.templates || []).forEach(function (t) {
        (t.cuts || []).forEach(function (c) {
          seen[c] = true;
        });
      });
      from = Object.keys(seen).sort(natural);
    }
    from.forEach(function (c) {
      if (cuts.indexOf(c) < 0) cuts.push(c);
    });
    var tracks = s.kit ? s.kit.tracks.filter(function (t) { return t.cuts.indexOf(s.cut) >= 0; }) : [];
    var fitNow = s.fitKey === fitKeyOf(s) && s.kitId !== "";
    var row = tpl ? s.fit[tpl.id] || null : null;
    var busy = s.phase === "asking" || s.phase === "approval" || s.phase === "laying";
    var ready = s.conn === "ok" && !!s.kit && !!tpl && !!s.cut && !!s.aspect && fitNow && !!row && row.fits && !busy;
    return { tpl: tpl, cuts: cuts, tracks: tracks, row: row, fitNow: fitNow, busy: busy, ready: ready };
  }

  function visibleTemplates(s) {
    var q = s.tplFilter.trim().toLowerCase();
    var list = (s.templates || []).map(function (t, i) { return { t: t, i: i }; }).filter(function (x) {
      var t = x.t;
      if (s.chip === "builtin" && t.origin !== "builtin") return false;
      if (s.chip === "user" && t.origin !== "user") return false;
      if (s.chip === "fits") {
        var r = s.fit[t.id];
        if (!r || !r.fits) return false;
      }
      if (!q) return true;
      return (t.name + " " + t.id + " " + (t.description || "") + " " + (t.tags || []).join(" ")).toLowerCase().indexOf(q) >= 0;
    });
    list.sort(function (a, b) {
      var fa = s.fit[a.t.id] ? (s.fit[a.t.id].fits ? 0 : 1) : 2;
      var fb = s.fit[b.t.id] ? (s.fit[b.t.id].fits ? 0 : 1) : 2;
      return fa - fb || a.i - b.i;
    });
    return list.map(function (x) { return x.t; });
  }

  function visibleKits(s) {
    var q = s.kitFilter.trim().toLowerCase();
    return (s.kits || []).filter(function (k) {
      return !q || (k.name + " " + k.id + " " + k.product).toLowerCase().indexOf(q) >= 0;
    });
  }

  function chipLabel(s, d) {
    if (s.conn === "ok" && s.phase === "approval") return ["wait", "Waiting for approval in FormPromo"];
    if (s.conn === "ok") return ["ok", "Connected, FormPromo " + s.version];
    if (s.conn === "down") return ["bad", "FormPromo is not running"];
    if (s.conn === "blocked") return ["bad", "Blocked in FormPromo's Agents panel"];
    if (s.conn === "nohost") return ["warn", "Open this panel from FormVFX"];
    return ["wait", "Looking for FormPromo"];
  }

  function idleMessage(s, d) {
    if (s.conn === "blocked") return ["bad", "Outside agents are turned off in FormPromo. Allow them in its Agents panel, then check again."];
    if (!s.kitId) return ["dim", "Pick a kit and a template, then build."];
    if (!d.tpl) return ["dim", "Pick a template."];
    if (!d.fitNow || !d.row) return ["dim", "Checking whether " + d.tpl.name + " fits this kit."];
    if (!d.row.fits) return ["bad", d.row.reason || d.tpl.name + " does not fit this kit."];
    var warn = d.row.warnings && d.row.warnings.length ? " Claims under check build with a warning: " + d.row.warnings.join(", ") + "." : "";
    return ["dim", "Ready: " + d.tpl.name + ", " + s.cut + ", " + (s.aspect || "") + "." + warn];
  }

  function makeKit() {
    var li = FP.make("li", "");
    li.innerHTML = '<button type="button" class="row" aria-pressed="false"><span class="r1"><span class="name"></span></span><span class="r2"><span class="sub"></span></span></button>';
    return li;
  }

  function updateKit(li, k, s) {
    var b = li.firstChild;
    FP.attr(b, "aria-pressed", s.kitId === k.id ? "true" : "false");
    FP.text(b.querySelector(".name"), k.name || k.id);
    FP.text(b.querySelector(".sub"), (k.product || "no product") + ", " + k.assets + " assets, " + k.claims + " claims");
  }

  function makeTemplate(t) {
    var li = FP.make("li", "");
    li.innerHTML = '<button type="button" class="row" aria-pressed="false"><span class="r1"><span class="name"></span><i class="warn"></i><span class="badge">Checking</span></span><span class="r2"><span class="sub"></span><span class="asp"></span></span></button>';
    return li;
  }

  function updateTemplate(li, t, s) {
    var b = li.firstChild;
    var row = s.fit[t.id];
    FP.attr(b, "aria-pressed", s.templateId === t.id ? "true" : "false");
    FP.text(b.querySelector(".name"), t.name);
    var badge = b.querySelector(".badge");
    var sub = b.querySelector(".sub");
    var warn = b.querySelector(".warn");
    if (!row) {
      FP.text(badge, s.kitId ? "Checking" : "No kit");
      FP.attr(badge, "data-tone", null);
      FP.attr(badge, "title", null);
      FP.text(sub, t.description || "");
      FP.attr(sub, "data-tone", null);
      FP.attr(warn, "data-on", null);
    } else if (row.fits) {
      FP.text(badge, "Fits");
      FP.attr(badge, "data-tone", "ok");
      FP.attr(badge, "title", null);
      FP.text(sub, t.description || "");
      FP.attr(sub, "data-tone", null);
      FP.attr(warn, "data-on", row.warnings && row.warnings.length ? "1" : null);
      FP.attr(warn, "title", row.warnings && row.warnings.length ? "Claims under check: " + row.warnings.join(", ") : null);
    } else {
      FP.text(badge, "Needs");
      FP.attr(badge, "data-tone", "bad");
      FP.attr(badge, "title", row.reason);
      FP.text(sub, row.reason);
      FP.attr(sub, "data-tone", "bad");
      FP.attr(warn, "data-on", null);
    }
    FP.attr(sub, "title", sub.textContent);
    var asp = b.querySelector(".asp");
    var joined = (t.aspects || []).join(",");
    if (asp.getAttribute("data-asp") !== joined) {
      asp.setAttribute("data-asp", joined);
      asp.innerHTML = "";
      (t.aspects || []).forEach(function (a) {
        var chip = document.createElement("b");
        chip.textContent = a;
        asp.appendChild(chip);
      });
    }
  }

  function render(s) {
    var d = derive(s);
    var tone = chipLabel(s, d);
    FP.attr(refs.app, "data-conn", s.conn);
    FP.attr(refs.app, "data-busy", d.busy ? "1" : "0");
    FP.attr(refs.chip, "data-tone", tone[0]);
    FP.text(refs.chipText, tone[1]);
    FP.text(refs.version, s.version ? "FormPromo " + s.version : "FormPromo panel");

    var down = s.conn === "down" || s.conn === "nohost";
    FP.prop(refs.down, "hidden", !down);
    FP.text(refs.downTitle, s.conn === "nohost" ? "Open this panel from FormVFX" : "FormPromo is not running");
    FP.text(refs.downText, s.conn === "nohost" ? "This page needs FormVFX's script bridge. Open it from Window, Extensions, FormPromo." : "Open the FormPromo app, or run ./formpromo serve, then check again. This panel connects on its own when it finds it.");

    var kits = visibleKits(s);
    FP.patchList(refs.kits, kits, function (k) { return k.id; }, makeKit, function (n, k) { updateKit(n, k, s); });
    FP.prop(refs.kitsEmpty, "hidden", kits.length > 0);
    FP.text(refs.kitsEmpty, s.kits === null ? "Looking for your kits" : s.kits.length ? "No kit matches" : "No kits yet. Make one in FormPromo.");

    var note = "";
    var noteTone = "dim";
    if (s.kitBusy) note = "Reading the kit";
    else if (s.kit) {
      var c = s.kit.check;
      if (c.errors.length) {
        note = c.errors.length + (c.errors.length === 1 ? " error: " : " errors: ") + c.errors[0];
        noteTone = "bad";
      } else {
        note = c.notes.length ? "Valid, " + c.notes.length + (c.notes.length === 1 ? " note" : " notes") : "Valid";
        noteTone = c.notes.length ? "warn" : "ok";
      }
      FP.attr(refs.kitNote, "title", c.errors.concat(c.notes).join("\n") || null);
    } else FP.attr(refs.kitNote, "title", null);
    FP.text(refs.kitNote, note);
    FP.attr(refs.kitNote, "data-tone", noteTone);

    var cutOpts = d.cuts.length ? d.cuts.map(function (v) { return { value: v, label: v }; }) : [{ value: "", label: s.kitId ? "No cuts" : "Pick a kit" }];
    FP.patchSelect(refs.cut, cutOpts, d.cuts.indexOf(s.cut) >= 0 ? s.cut : "");
    FP.prop(refs.cut, "disabled", !d.cuts.length || d.busy);
    var aspOpts = d.tpl && d.tpl.aspects.length ? d.tpl.aspects.map(function (v) { return { value: v, label: v }; }) : [{ value: "", label: "Pick a template" }];
    FP.patchSelect(refs.aspect, aspOpts, d.tpl && d.tpl.aspects.indexOf(s.aspect) >= 0 ? s.aspect : "");
    FP.prop(refs.aspect, "disabled", !d.tpl || d.busy);
    var trackOpts = [{ value: "", label: "Default bed" }].concat(d.tracks.map(function (t) { return { value: t.id, label: t.title }; }));
    FP.patchSelect(refs.track, trackOpts, findBy(d.tracks, "id", s.track) ? s.track : "");
    FP.prop(refs.track, "disabled", !d.tracks.length || d.busy);
    FP.attr(refs.intoNew, "aria-pressed", s.into === "new" ? "true" : "false");
    FP.attr(refs.intoPlace, "aria-pressed", s.into === "place" ? "true" : "false");
    FP.prop(refs.intoPlace, "disabled", s.activeComp === null || d.busy);
    FP.prop(refs.intoNew, "disabled", d.busy);

    FP.prop(refs.tplFilter, "disabled", false);
    var tpls = visibleTemplates(s);
    FP.patchList(refs.tpls, tpls, function (t) { return t.id; }, makeTemplate, function (n, t) { updateTemplate(n, t, s); });
    FP.prop(refs.tplsEmpty, "hidden", tpls.length > 0);
    FP.text(refs.tplsEmpty, s.templates === null ? "Looking for templates" : s.templates.length ? "No template matches" : "No FormVFX templates found");
    var fitsCount = 0;
    (s.templates || []).forEach(function (t) { if (s.fit[t.id] && s.fit[t.id].fits) fitsCount++; });
    FP.text(refs.tplNote, s.templates === null ? "" : s.kitId && d.fitNow ? fitsCount + " of " + s.templates.length + " fit" : s.templates.length + " for FormVFX");
    var chips = refs.chips.children;
    for (var i = 0; i < chips.length; i++) FP.attr(chips[i], "aria-pressed", chips[i].getAttribute("data-chip") === s.chip ? "true" : "false");

    FP.prop(refs.build, "disabled", !d.ready);
    var idle = s.phase === "idle" || s.phase === "done" ? idleMessage(s, d) : null;
    if (s.phase === "done") idle = null;
    FP.text(refs.statusText, idle ? idle[1] : s.message);
    FP.attr(refs.status, "data-tone", idle ? idle[0] : s.tone);
    FP.attr(refs.statusText, "title", refs.statusText.textContent);
    FP.prop(refs.retry, "hidden", !s.canRetry);
    FP.prop(refs.undo, "hidden", !s.canUndo);
  }

  FP.view = { refs: refs, derive: derive, fitKeyOf: fitKeyOf, render: render, natural: natural, findBy: findBy };
})();

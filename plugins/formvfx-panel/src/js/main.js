(function () {
  var S = FP.store;
  var st = S.state;
  var R = FP.view.refs;
  var fitGen = 0;
  var kitGen = 0;
  var connecting = false;
  var poll = 0;

  function status(phase, message, tone, extra) {
    var next = { phase: phase, message: message, tone: tone, canRetry: false, canUndo: false };
    for (var k in extra) next[k] = extra[k];
    S.set(next);
  }

  function settle() {
    if (st.phase === "done" || (st.phase === "error" && !st.canUndo)) S.set({ phase: "idle", message: "", tone: "dim", canRetry: false });
  }

  function startPolling() {
    if (poll) return;
    poll = setInterval(function () {
      connect();
    }, 3000);
  }

  function stopPolling() {
    if (!poll) return;
    clearInterval(poll);
    poll = 0;
  }

  function lost() {
    FP.api.drop();
    S.set({ conn: "down" });
    startPolling();
  }

  function hello() {
    return FP.discover.records(st.custom).then(function (recs) {
      return recs.reduce(function (chain, rec) {
        return chain.then(function (found) {
          if (found) return found;
          FP.api.use(rec);
          return FP.api.get("/panel/hello", 4000).then(
            function (info) {
              return info;
            },
            function () {
              FP.api.drop();
              return null;
            }
          );
        });
      }, Promise.resolve(null));
    });
  }

  function request(fn) {
    return fn().catch(function (err) {
      if (!err.down) throw err;
      return hello().then(function (info) {
        if (!info) {
          lost();
          throw err;
        }
        return fn().catch(function (again) {
          if (again.down) lost();
          throw again;
        });
      });
    });
  }

  function refreshHost() {
    return FP.host.summary().then(function (info) {
      var comp = info ? info.activeComp : null;
      S.set({ activeComp: comp, into: comp === null && st.into === "place" ? "new" : st.into });
    });
  }

  function loadKits() {
    return request(function () {
      return FP.api.get("/panel/kits");
    }).then(function (data) {
      S.set({ kits: data.kits });
      if (st.kitId && !FP.view.findBy(data.kits, "id", st.kitId)) S.set({ kitId: "", kit: null, fit: {}, fitKey: "", cut: "", track: "" });
      else if (st.kitId) loadKit(st.kitId, true);
    });
  }

  function loadTemplates() {
    return request(function () {
      return FP.api.get("/panel/templates");
    }).then(function (data) {
      S.set({ templates: data.templates });
      if (st.templateId && !FP.view.findBy(data.templates, "id", st.templateId)) S.set({ templateId: "", aspect: "" });
    });
  }

  function loadKit(id, keep) {
    var gen = ++kitGen;
    if (!keep) S.set({ kitBusy: true });
    return request(function () {
      return FP.api.get("/panel/kits/" + encodeURIComponent(id));
    }).then(
      function (kit) {
        if (gen !== kitGen) return;
        S.set({ kit: kit, kitBusy: false });
        var cuts = FP.view.derive(st).cuts;
        S.set({ cut: cuts.indexOf(st.cut) >= 0 ? st.cut : cuts[0] || "" });
        S.set({ track: FP.view.findBy(FP.view.derive(st).tracks, "id", st.track) ? st.track : "" });
        requestFit();
      },
      function (err) {
        if (gen !== kitGen) return;
        S.set({ kitBusy: false, kit: null });
        status("error", err.message, "bad", {});
      }
    );
  }

  function runFit() {
    var key = FP.view.fitKeyOf(st);
    if (!st.kitId || !st.cut) return;
    var gen = ++fitGen;
    var path = "/panel/fit?kit=" + encodeURIComponent(st.kitId) + "&cut=" + encodeURIComponent(st.cut) + (st.track ? "&track=" + encodeURIComponent(st.track) : "");
    request(function () {
      return FP.api.get(path);
    }).then(
      function (data) {
        if (gen !== fitGen) return;
        var map = {};
        data.rows.forEach(function (r) {
          map[r.template] = r;
        });
        S.set({ fit: map, fitKey: key });
      },
      function (err) {
        if (gen !== fitGen) return;
        status("error", err.message, "bad", {});
      }
    );
  }

  var requestFit = FP.debounce(runFit, 150);

  function connect() {
    if (connecting) return Promise.resolve();
    if (!FP.host.available()) {
      S.set({ conn: "nohost" });
      return Promise.resolve();
    }
    connecting = true;
    if (st.conn !== "ok" && st.conn !== "down") S.set({ conn: "checking" });
    return hello()
      .then(function (info) {
        if (!info) {
          if (st.conn !== "down") S.set({ conn: "down" });
          startPolling();
          return null;
        }
        stopPolling();
        if (st.phase === "error" && !st.canUndo) settle();
        S.set({ conn: info.policy === "blocked" ? "blocked" : "ok", version: info.version, policy: info.policy });
        if (info.policy === "blocked") return null;
        return Promise.all([loadKits(), loadTemplates(), refreshHost()]);
      })
      .catch(function () {
        if (st.conn === "checking") S.set({ conn: "nohost" });
      })
      .then(function () {
        connecting = false;
      });
  }

  function pickKit(id) {
    if (id === st.kitId) return;
    settle();
    S.set({ kitId: id, kit: null, fit: {}, fitKey: "", cut: "", track: "" });
    loadKit(id, false);
  }

  function pickTemplate(id) {
    if (id === st.templateId) return;
    settle();
    var tpl = FP.view.findBy(st.templates, "id", id);
    if (!tpl) return;
    var cut = st.cut;
    if (tpl.cuts.indexOf(cut) < 0) {
      var own = st.kit ? st.kit.cuts.filter(function (c) { return tpl.cuts.indexOf(c) >= 0; }) : [];
      cut = own[0] || tpl.cuts[0] || "";
    }
    var aspect = tpl.aspects.indexOf(st.aspect) >= 0 ? st.aspect : tpl.aspects[0] || "";
    var cutChanged = cut !== st.cut;
    S.set({ templateId: id, cut: cut, aspect: aspect });
    if (cutChanged) requestFit();
  }

  function build() {
    var d = FP.view.derive(st);
    if (!d.ready) return;
    status("asking", "Asking FormPromo for the build", "wait", {});
    refreshHost().then(function () {
      if (st.into === "place" && st.activeComp === null) {
        status("error", "Open a composition in FormVFX to place the promo in it, or build a new composition.", "bad", {});
        return null;
      }
      var timer = setTimeout(function () {
        if (st.phase === "asking" && st.policy === "ask") status("approval", "Waiting for your approval in FormPromo", "wait", {});
      }, 1500);
      var body = { kit: st.kitId, template: st.templateId, cut: st.cut, aspect: st.aspect, mode: st.into };
      if (st.track) body.track = st.track;
      return request(function () {
        return FP.api.post("/panel/program", body, 130000);
      }).then(
        function (out) {
          clearTimeout(timer);
          status("laying", "Laying it into FormVFX (" + out.summary.steps + " steps)", "wait", {});
          return FP.runner.run(out.program).then(function (res) {
            if (!res.ok) {
              status("error", "Step " + (res.done + 1) + " of " + res.of + " (" + res.cmd + ") failed: " + res.error, "bad", { canUndo: true });
              return;
            }
            var text = "Built \"" + out.summary.title + "\": " + out.summary.layers + " layers, " + out.summary.controls + " Template Controls. Edit > Undo takes it back in one step.";
            var lost = res.imported_errors || [];
            if (lost.length) text += " " + lost.length + (lost.length === 1 ? " file" : " files") + " did not import: " + String(lost[0]);
            status("done", text, "ok", {});
            return refreshHost();
          });
        },
        function (err) {
          clearTimeout(timer);
          status("error", err.down ? "FormPromo stopped answering. Open it and try again." : err.message, "bad", { canRetry: true });
        }
      );
    });
  }

  function undoPartial() {
    FP.host.undo().then(function (text) {
      status("idle", text === "ok" ? "Undone: FormVFX is as it was before the build." : "Could not undo: " + text, text === "ok" ? "dim" : "bad", {});
      settle();
    });
  }

  function bind() {
    R.kits.addEventListener("click", function (e) {
      var li = e.target.closest("li[data-key]");
      if (li) pickKit(li.getAttribute("data-key"));
    });
    R.tpls.addEventListener("click", function (e) {
      var li = e.target.closest("li[data-key]");
      if (li) pickTemplate(li.getAttribute("data-key"));
    });
    R.kitFilter.addEventListener("input", function () {
      S.set({ kitFilter: R.kitFilter.value });
    });
    R.tplFilter.addEventListener("input", function () {
      S.set({ tplFilter: R.tplFilter.value });
    });
    R.chips.addEventListener("click", function (e) {
      var b = e.target.closest("[data-chip]");
      if (b) S.set({ chip: b.getAttribute("data-chip") });
    });
    R.cut.addEventListener("change", function () {
      settle();
      S.set({ cut: R.cut.value, track: "" });
      requestFit();
    });
    R.aspect.addEventListener("change", function () {
      settle();
      S.set({ aspect: R.aspect.value });
    });
    R.track.addEventListener("change", function () {
      settle();
      S.set({ track: R.track.value });
      requestFit();
    });
    R.intoNew.addEventListener("click", function () {
      S.set({ into: "new" });
    });
    R.intoPlace.addEventListener("click", function () {
      if (st.activeComp !== null) S.set({ into: "place" });
    });
    R.build.addEventListener("click", build);
    R.retry.addEventListener("click", build);
    R.undo.addEventListener("click", undoPartial);
    R.refresh.addEventListener("click", function () {
      connect();
    });
    FP.byId("down-retry").addEventListener("click", function () {
      connect();
    });
    R.folder.addEventListener(
      "input",
      FP.debounce(function () {
        S.set({ custom: R.folder.value });
        connect();
      }, 400)
    );
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") connect();
    });
  }

  S.subscribe(FP.view.render);
  bind();
  FP.view.render(st);
  connect();
})();

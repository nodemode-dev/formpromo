(function () {
  var FAILED = "EvalScript error.";

  function bridge() {
    return window.__adobe_cep__ && typeof window.__adobe_cep__.evalScript === "function" ? window.__adobe_cep__ : null;
  }

  function run(script, ms) {
    return new Promise(function (resolve, reject) {
      var host = bridge();
      if (!host) {
        reject(new Error("This panel runs inside FormVFX: open it from Window, Extensions, FormPromo."));
        return;
      }
      var done = false;
      var timer = ms
        ? setTimeout(function () {
            if (done) return;
            done = true;
            reject(new Error("FormVFX did not answer."));
          }, ms)
        : 0;
      host.evalScript(script, function (result) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(typeof result === "string" ? result : String(result));
      });
    });
  }

  function parse(text) {
    if (!text || text === FAILED) return null;
    try {
      return JSON.parse(text);
    } catch (e) {
      return null;
    }
  }

  FP.host = {
    FAILED: FAILED,
    available: function () {
      return !!bridge();
    },
    run: run,
    parse: parse,
    facts: function () {
      return run('(function(){var o={os:"",home:""};try{o.os=String($.os);}catch(e){}try{o.home=String(Folder.desktop.path);}catch(e){}return JSON.stringify(o);})()', 8000).then(function (t) {
        return parse(t) || { os: "", home: "" };
      });
    },
    read: function (path) {
      var script = '(function(){var f=new File(' + JSON.stringify(path) + ');if(!f.open("r"))return "";var t=f.read();f.close();return t;})()';
      return run(script, 8000).then(function (t) {
        return t === FAILED ? "" : t;
      });
    },
    summary: function () {
      return run('(function(){try{return JSON.stringify(app.executeCommand("project.summary",{}));}catch(e){return "";}})()', 8000).then(function (t) {
        var s = parse(t);
        return s ? { activeComp: s.activeComp === undefined ? null : s.activeComp, dirty: !!s.dirty } : null;
      });
    },
    undo: function () {
      return run('(function(){try{app.executeCommand("edit.undo",{});return "ok";}catch(e){return String(e&&e.message?e.message:e);}})()', 20000);
    }
  };
})();

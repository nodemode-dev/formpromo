(function () {
  var FILE = "panel.json";
  var facts = null;

  function tidy(home) {
    var h = String(home || "").replace(/\\/g, "/").replace(/\/+$/, "");
    return h.replace(/\/Desktop$/i, "");
  }

  function candidates(f, custom) {
    var home = tidy(f.home);
    var os = String(f.os || "").toLowerCase();
    var mac = home + "/Library/Application Support/FormPromo/" + FILE;
    var win = home + "/AppData/Roaming/FormPromo/" + FILE;
    var nix = home + "/.local/share/formpromo/" + FILE;
    var order = os.indexOf("mac") >= 0 || os.indexOf("darwin") >= 0 ? [mac, nix, win] : os.indexOf("win") >= 0 ? [win, nix, mac] : [nix, mac, win];
    var typed = String(custom || "").trim().replace(/\\/g, "/").replace(/\/+$/, "");
    if (typed) order.unshift(/\.json$/i.test(typed) ? typed : typed + "/" + FILE);
    return order;
  }

  function accept(text) {
    var rec = FP.host.parse(text);
    if (!rec || rec.format !== "formpromo-panel" || rec.contract !== 1) return null;
    if (typeof rec.url !== "string" || typeof rec.token !== "string" || !/^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(rec.url)) return null;
    return rec;
  }

  FP.discover = {
    records: function (custom) {
      var ready = facts ? Promise.resolve(facts) : FP.host.facts();
      return ready.then(function (f) {
        facts = f;
        var paths = candidates(f, custom);
        var found = [];
        return paths
          .reduce(function (chain, path) {
            return chain.then(function () {
              return FP.host.read(path).then(function (text) {
                var rec = text ? accept(text) : null;
                if (rec) found.push(rec);
              });
            });
          }, Promise.resolve())
          .then(function () {
            return found;
          });
      });
    }
  };
})();

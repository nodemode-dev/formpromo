(function () {
  var base = "";
  var token = "";
  var HEADER = "x-formpromo-panel";

  function failure(message, extra) {
    var err = new Error(message);
    for (var k in extra) err[k] = extra[k];
    return err;
  }

  function call(method, path, body, ms) {
    if (!base) return Promise.reject(failure("not connected", { down: true }));
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 20000) : 0;
    var init = { method: method, headers: {}, cache: "no-store", signal: ctl ? ctl.signal : undefined };
    init.headers[HEADER] = token;
    if (body !== undefined) {
      init.headers["content-type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    return fetch(base + path, init).then(
      function (res) {
        clearTimeout(timer);
        return res.text().then(function (raw) {
          var data = null;
          try {
            data = raw ? JSON.parse(raw) : null;
          } catch (e) {
            data = null;
          }
          if (!res.ok) throw failure((data && data.error) || "FormPromo answered " + res.status, { status: res.status });
          return data;
        });
      },
      function (err) {
        clearTimeout(timer);
        throw failure(err && err.name === "AbortError" ? "FormPromo took too long to answer." : "FormPromo did not answer.", { down: true });
      }
    );
  }

  FP.api = {
    use: function (rec) {
      base = rec.url;
      token = rec.token;
    },
    drop: function () {
      base = "";
      token = "";
    },
    get: function (path, ms) {
      return call("GET", path, undefined, ms);
    },
    post: function (path, body, ms) {
      return call("POST", path, body, ms);
    }
  };
})();

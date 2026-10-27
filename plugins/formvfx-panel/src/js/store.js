(function () {
  var state = {
    conn: "checking",
    version: "",
    policy: "ask",
    custom: "",
    kits: null,
    kitFilter: "",
    kitId: "",
    kit: null,
    kitBusy: false,
    templates: null,
    tplFilter: "",
    chip: "all",
    templateId: "",
    fit: {},
    fitKey: "",
    cut: "",
    aspect: "",
    track: "",
    into: "new",
    activeComp: null,
    phase: "idle",
    message: "",
    tone: "dim",
    canRetry: false,
    canUndo: false
  };
  var listeners = [];
  var queued = false;

  function flush() {
    queued = false;
    for (var i = 0; i < listeners.length; i++) listeners[i](state);
  }

  FP.store = {
    state: state,
    set: function (patch) {
      var changed = false;
      for (var k in patch) {
        if (state[k] !== patch[k]) {
          state[k] = patch[k];
          changed = true;
        }
      }
      if (changed && !queued) {
        queued = true;
        requestAnimationFrame(flush);
      }
    },
    subscribe: function (fn) {
      listeners.push(fn);
    },
    now: flush
  };
})();

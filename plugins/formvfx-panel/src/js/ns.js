(function () {
  var FP = (window.FP = {});

  FP.byId = function (id) {
    return document.getElementById(id);
  };

  FP.make = function (tag, cls, html) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html) node.innerHTML = html;
    return node;
  };

  FP.text = function (node, value) {
    var next = value === null || value === undefined ? "" : String(value);
    if (node.textContent !== next) node.textContent = next;
  };

  FP.attr = function (node, name, value) {
    if (value === null || value === undefined || value === false) {
      if (node.hasAttribute(name)) node.removeAttribute(name);
      return;
    }
    var next = value === true ? "" : String(value);
    if (node.getAttribute(name) !== next) node.setAttribute(name, next);
  };

  FP.prop = function (node, name, value) {
    if (node[name] !== value) node[name] = value;
  };

  FP.patchList = function (parent, items, keyOf, make, update) {
    var existing = {};
    var kids = parent.children;
    for (var i = 0; i < kids.length; i++) existing[kids[i].getAttribute("data-key")] = kids[i];
    var want = {};
    var cursor = parent.firstElementChild;
    for (var j = 0; j < items.length; j++) {
      var key = String(keyOf(items[j]));
      var node = existing[key];
      if (!node) {
        node = make(items[j]);
        node.setAttribute("data-key", key);
      }
      update(node, items[j]);
      want[key] = true;
      if (node === cursor) cursor = cursor.nextElementSibling;
      else parent.insertBefore(node, cursor);
    }
    var all = Array.prototype.slice.call(parent.children);
    for (var k = 0; k < all.length; k++) {
      if (!want[all[k].getAttribute("data-key")]) parent.removeChild(all[k]);
    }
  };

  FP.patchSelect = function (select, options, value) {
    FP.patchList(
      select,
      options,
      function (o) {
        return o.value;
      },
      function (o) {
        var opt = document.createElement("option");
        opt.value = o.value;
        return opt;
      },
      function (node, o) {
        FP.text(node, o.label);
      }
    );
    if (select.value !== value) select.value = value;
  };

  FP.debounce = function (fn, ms) {
    var timer = 0;
    return function () {
      var args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(null, args);
      }, ms);
    };
  };

  FP.sleep = function (ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  };
})();

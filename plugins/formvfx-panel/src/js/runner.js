(function () {
  var BODY = [
    "var V={};var done=0;var last=\"\";",
    "function dig(o,p){var s=String(p).split(\".\");for(var i=0;i<s.length;i++){if(o===null||o===undefined)return o;o=o[s[i]];}return o;}",
    "function ident(p){p=String(p);return /(^|\\.)(comp|layer|activeComp)$/.test(p)||/\\.items\\.[0-9]+$/.test(p);}",
    "function val(x){if(x===null||typeof x!==\"object\")return x;",
    "if(x instanceof Array){var a=[];for(var i=0;i<x.length;i++)a.push(val(x[i]));return a;}",
    "if(x[\"$\"]!==undefined){var d=dig(V,x[\"$\"]);return typeof d===\"number\"&&ident(x[\"$\"])?String(d):d;}",
    "if(x[\"$add\"]!==undefined)return val(x[\"$add\"][0])+val(x[\"$add\"][1]);",
    "if(x[\"$round\"]!==undefined){var m=Math.pow(10,x[\"$round\"][1]);return Math.round(val(x[\"$round\"][0])*m)/m;}",
    "var o={};for(var k in x)o[k]=val(x[k]);return o;}",
    "var M=\"formpromo-\"+(new Date()).getTime()+\"-\"+Math.floor(Math.random()*1000000000);",
    "app.beginUndoGroup(P.undo);",
    "try{for(var i=0;i<P.steps.length;i++){var s=P.steps[i];last=s.cmd;var q=val(s.params);if(q!==null&&typeof q===\"object\"&&q.merge===undefined)q.merge=M;var r=app.executeCommand(s.cmd,q);V[s.as]=r;done++;}}",
    "catch(e){app.endUndoGroup();return JSON.stringify({ok:false,done:done,of:P.steps.length,cmd:last,error:String(e&&e.message?e.message:e)});}",
    "app.endUndoGroup();",
    "var imp=[];for(var n in V){if(V[n]&&V[n].errors&&V[n].errors.length)imp=imp.concat(V[n].errors);}",
    "return JSON.stringify({ok:true,done:done,of:P.steps.length,imported_errors:imp});"
  ].join("\n");

  var SEPARATORS = [String.fromCharCode(0x2028), String.fromCharCode(0x2029)];

  function literal(program) {
    var text = JSON.stringify(JSON.stringify(program));
    for (var i = 0; i < SEPARATORS.length; i++) text = text.split(SEPARATORS[i]).join("\\u" + SEPARATORS[i].charCodeAt(0).toString(16));
    return text;
  }

  function script(program) {
    return "(function(){\nvar P=JSON.parse(" + literal(program) + ");\n" + BODY + "\n})()";
  }

  function valid(program) {
    return !!program && program.format === "formpromo-formvfx-program" && program.version === 1 && Array.isArray(program.steps) && typeof program.undo === "string";
  }

  FP.runner = {
    script: script,
    run: function (program) {
      if (!valid(program)) return Promise.reject(new Error("FormPromo sent a program this panel does not know."));
      return FP.host.run(script(program), 0).then(function (text) {
        var out = FP.host.parse(text);
        if (!out) return { ok: false, done: 0, of: program.steps.length, cmd: "", error: "FormVFX could not run the script." };
        return out;
      });
    }
  };
})();

var settings = {
  "keys": [
    "theme-default",
    "accent",
    "console.fill",
    "content.stretch",
    "clipboard.mode",
    "compare.view",
    "suffix-optimized",
    "keep-original",
    "pngquant.quality",
    "pngquant.speed",
    "optipng.level",
    "bic.maxsize",
    "resize.mode",
    "resize.value",
    "webp.enabled",
    "webp.quality",
    "downloadall.format",
    "queue.limit",
    "selected-engine"
  ],
  "number": function (value, min, max, fallback) {
    const n = Number(value);
    if (!isFinite(n) || n < min || n > max) return fallback;
    return n;
  },
  "render": function () {
    const read = config.storage.read;
    /*  */
    document.getElementById("theme-default").value = read("theme-default") || "system";
    document.getElementById("accentcolor").value = read("accent") === "green" ? "green" : "black";
    document.getElementById("console-fill").checked = read("console.fill") !== false;
    document.getElementById("content-stretch").checked = read("content.stretch") !== false;
    document.getElementById("clipboard-mode").value = read("clipboard.mode") === "native" ? "native" : "standard";
    document.getElementById("compare-view").value = read("compare.view") === "inline" ? "inline" : "popup";
    document.getElementById("suffix-optimized").checked = read("suffix-optimized") !== false;
    document.getElementById("keep-original").checked = read("keep-original") !== false;
    document.getElementById("pngquant-speed").value = read("pngquant.speed") !== undefined ? String(read("pngquant.speed")) : "";
    document.getElementById("optipng-level").value = read("optipng.level") !== undefined ? String(read("optipng.level")) : "";
    document.getElementById("bic-maxsize").value = read("bic.maxsize") !== undefined ? read("bic.maxsize") : "";
    document.getElementById("resize-mode").value = read("resize.mode") || "off";
    document.getElementById("resize-value").value = read("resize.value") !== undefined ? read("resize.value") : "";
    document.getElementById("webp-enabled").checked = read("webp.enabled") === true;
    document.getElementById("webp-quality").value = read("webp.quality") !== undefined ? read("webp.quality") : 80;
    document.getElementById("downloadall-format").value = read("downloadall.format") || "zip";
    document.getElementById("queue-limit").value = read("queue.limit") || 2;
    /*  */
    const selector = document.getElementById("selector");
    selector.value = read("selected-engine") || selector.value;
    if (selector.selectedIndex === -1) selector.selectedIndex = 0;
    /*  */
    const quality = read("pngquant.quality");
    document.getElementById("pngquant-quality-min").value = quality && quality.min !== undefined ? quality.min : "";
    document.getElementById("pngquant-quality-max").value = quality && quality.max !== undefined ? quality.max : "";
  },
  "write": function (id, value) {
    config.storage.write(id, value === '' ? null : value);
  },
  "wire": function () {
    const theme = document.getElementById("theme-default");
    theme.addEventListener("change", function (e) {
      config.storage.write("theme-default", e.target.value);
      config.app.applytheme();
    }, false);
    /*  */
    document.getElementById("accentcolor").addEventListener("change", function (e) {
      config.storage.write("accent", e.target.value === "green" ? "green" : null);
      config.app.applytheme();
    }, false);
    /*  */
    document.getElementById("console-fill").addEventListener("change", function (e) {
      config.storage.write("console.fill", e.target.checked);
      config.app.applytheme();
    }, false);
    /*  */
    document.getElementById("content-stretch").addEventListener("change", function (e) {
      config.storage.write("content.stretch", e.target.checked);
      config.app.applytheme();
    }, false);
    /*  */
    document.getElementById("clipboard-mode").addEventListener("change", function (e) {
      config.storage.write("clipboard.mode", e.target.value === "native" ? "native" : null);
    }, false);
    /*  */
    document.getElementById("compare-view").addEventListener("change", function (e) {
      config.storage.write("compare.view", e.target.value === "inline" ? "inline" : null);
    }, false);
    /*  */
    document.getElementById("suffix-optimized").addEventListener("change", function (e) {
      config.storage.write("suffix-optimized", e.target.checked);
    }, false);
    /*  */
    document.getElementById("keep-original").addEventListener("change", function (e) {
      config.storage.write("keep-original", e.target.checked);
    }, false);
    /*  */
    const qualitymin = document.getElementById("pngquant-quality-min");
    const qualitymax = document.getElementById("pngquant-quality-max");
    const writequality = function () {
      const min = qualitymin.value;
      const max = qualitymax.value;
      if (min === '' || max === '') {
        config.storage.write("pngquant.quality", null);
      } else {
        const lo = settings.number(min, 0, 100, null);
        const hi = settings.number(max, 0, 100, null);
        if (lo === null || hi === null) {
          config.storage.write("pngquant.quality", null);
        } else {
          config.storage.write("pngquant.quality", {"min": lo, "max": hi});
        }
      }
    };
    /*  */
    qualitymin.addEventListener("change", writequality, false);
    qualitymax.addEventListener("change", writequality, false);
    /*  */
    document.getElementById("pngquant-speed").addEventListener("change", function (e) {
      settings.write("pngquant.speed", e.target.value);
    }, false);
    /*  */
    document.getElementById("optipng-level").addEventListener("change", function (e) {
      settings.write("optipng.level", e.target.value);
    }, false);
    /*  */
    document.getElementById("bic-maxsize").addEventListener("change", function (e) {
      settings.write("bic.maxsize", e.target.value);
    }, false);
    /*  */
    document.getElementById("resize-mode").addEventListener("change", function (e) {
      settings.write("resize.mode", e.target.value);
    }, false);
    /*  */
    document.getElementById("resize-value").addEventListener("change", function (e) {
      settings.write("resize.value", e.target.value);
    }, false);
    /*  */
    document.getElementById("webp-enabled").addEventListener("change", function (e) {
      config.storage.write("webp.enabled", e.target.checked ? true : null);
    }, false);
    /*  */
    document.getElementById("webp-quality").addEventListener("change", function (e) {
      settings.write("webp.quality", e.target.value);
    }, false);
    /*  */
    document.getElementById("downloadall-format").addEventListener("change", function (e) {
      config.storage.write("downloadall.format", e.target.value);
    }, false);
    /*  */
    document.getElementById("queue-limit").addEventListener("change", function (e) {
      settings.write("queue.limit", e.target.value);
    }, false);
    /*  */
    document.getElementById("reloadbutton").addEventListener("click", function () {
      document.location.reload();
    }, false);
    /*  */
    document.getElementById("export").addEventListener("click", settings.export, false);
    document.getElementById("import").addEventListener("click", function () {
      document.getElementById("import-file").click();
    }, false);
    document.getElementById("reset").addEventListener("click", settings.reset, false);
    document.getElementById("import-file").addEventListener("change", settings.import, false);
  },
  "export": function () {
    const dump = {};
    for (let i = 0; i < settings.keys.length; i++) {
      const value = config.storage.read(settings.keys[i]);
      if (value !== undefined) dump[settings.keys[i]] = value;
    }
    /*  */
    const envelope = {"app": "png-optimizer", "format": 1, "settings": dump};
    const blob = new Blob([JSON.stringify(envelope, null, 2)], {"type": "application/json"});
    const url = window.URL.createObjectURL(blob);
    /*  */
    const a = document.createElement("a");
    a.href = url;
    a.download = "png-optimizer-settings.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () {
      window.URL.revokeObjectURL(url);
    }, 1000);
  },
  "import": function (e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    /*  */
    const reader = new FileReader();
    reader.onload = function () {
      let dump = null;
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed && parsed.app === "png-optimizer" && parsed.settings) dump = parsed.settings;
      } catch (err) {
        dump = null;
      }
      if (!dump) return config.log("settings import failed :: not a valid settings file");
      /*  */
      if (dump["theme-default"] === "system" || dump["theme-default"] === "light" || dump["theme-default"] === "dark") {
        config.storage.write("theme-default", dump["theme-default"]);
      }
      if (dump["accent"] === "green" || dump["accent"] === "black") config.storage.write("accent", dump["accent"] === "green" ? "green" : null);
      if (typeof dump["console.fill"] === "boolean") config.storage.write("console.fill", dump["console.fill"]);
      if (typeof dump["content.stretch"] === "boolean") config.storage.write("content.stretch", dump["content.stretch"]);
      if (dump["clipboard.mode"] === "native" || dump["clipboard.mode"] === "standard") config.storage.write("clipboard.mode", dump["clipboard.mode"] === "native" ? "native" : null);
      if (dump["compare.view"] === "popup" || dump["compare.view"] === "inline") config.storage.write("compare.view", dump["compare.view"] === "inline" ? "inline" : null);
      if (typeof dump["suffix-optimized"] === "boolean") config.storage.write("suffix-optimized", dump["suffix-optimized"]);
      if (typeof dump["keep-original"] === "boolean") config.storage.write("keep-original", dump["keep-original"]);
      if (typeof dump["webp.enabled"] === "boolean") config.storage.write("webp.enabled", dump["webp.enabled"] ? true : null);
      /*  */
      if (dump["pngquant.quality"] && typeof dump["pngquant.quality"] === "object") {
        const min = settings.number(dump["pngquant.quality"].min, 0, 100, null);
        const max = settings.number(dump["pngquant.quality"].max, 0, 100, null);
        if (min !== null && max !== null) config.storage.write("pngquant.quality", {"min": min, "max": max});
      }
      /*  */
      const speed = Number(dump["pngquant.speed"]);
      if (speed >= 1 && speed <= 11) config.storage.write("pngquant.speed", speed);
      const level = Number(dump["optipng.level"]);
      if (level >= 1 && level <= 7) config.storage.write("optipng.level", level);
      const maxsize = Number(dump["bic.maxsize"]);
      if (isFinite(maxsize) && maxsize > 0 && maxsize <= 1000) config.storage.write("bic.maxsize", maxsize);
      /*  */
      if (dump["resize.mode"] === "off" || dump["resize.mode"] === "maxw" || dump["resize.mode"] === "maxh" || dump["resize.mode"] === "percent") {
        config.storage.write("resize.mode", dump["resize.mode"]);
      }
      if (dump["resize.mode"] === "percent") {
        const value = settings.number(dump["resize.value"], 1, 100, null);
        if (value !== null) config.storage.write("resize.value", value);
      } else {
        const value = settings.number(dump["resize.value"], 1, 100000, null);
        if (value !== null) config.storage.write("resize.value", value);
      }
      /*  */
      const webpquality = settings.number(dump["webp.quality"], 1, 100, null);
      if (webpquality !== null) config.storage.write("webp.quality", webpquality);
      if (dump["downloadall.format"] === "zip" || dump["downloadall.format"] === "separate") {
        config.storage.write("downloadall.format", dump["downloadall.format"]);
      }
      const queuelimit = settings.number(dump["queue.limit"], 1, 4, null);
      if (queuelimit !== null) config.storage.write("queue.limit", queuelimit);
      /*  */
      const engines = ["best", "optipng", "pngcrush", "pngquant", "compressor", "browser-image-compression"];
      if (engines.indexOf(dump["selected-engine"]) > -1) {
        config.storage.write("selected-engine", dump["selected-engine"]);
      }
      /*  */
      config.app.applytheme();
      settings.render();
      config.log("settings imported");
    };
    reader.readAsText(file);
  },
  "reset": function () {
    const answer = confirm("Factory reset?\n\nAll settings return to their defaults and stored data is cleared.");
    if (!answer) return;
    config.storage.clear(function () {
      window.location.reload();
    });
  }
};

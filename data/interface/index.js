var background = (function () {
  let tmp = {};
  let context = document.documentElement.getAttribute("context");
  if (context === "webapp") {
    return {
      "send": function () {},
      "receive": function (callback) {}
    }
  } else {
    chrome.runtime.onMessage.addListener(function (request) {
      for (let id in tmp) {
        if (tmp[id] && (typeof tmp[id] === "function")) {
          if (request.path === "background-to-interface") {
            if (request.method === id) tmp[id](request.data);
          }
        }
      }
    });
    /*  */
    return {
      "receive": function (id, callback) {tmp[id] = callback},
      "send": function (id, data) {
        chrome.runtime.sendMessage({
          "method": id,
          "data": data,
          "path": "interface-to-background"
        }, function () {
          return chrome.runtime.lastError;
        });
      }
    }
  }
})();

var config  = {
  "drop": {
    "element": null,
    "key": 0,
    "batch": 0,
    "files": null
  },
  "select": {
    "element": null
  },
  "output": {
    "element": null
  },
  "result": {
    "element": null
  },
  "console": {
    "element": null
  },
  "optimize": {
    "element": null
  },
  "summary": {
    "element": null,
    "total": 0,
    "done": 0,
    "original": 0,
    "final": 0,
    "render": function () {
      const element = config.summary.element;
      if (!element) return;
      const count = element.querySelector("#summary-count");
      const saved = element.querySelector("#summary-saved");
      /*  */
      const savedsize = config.summary.original - config.summary.final;
      element.setAttribute("data-visible", config.summary.total > 0 ? "true" : "false");
      count.textContent = config.summary.done + "/" + config.summary.total + " files";
      if (savedsize > 0) {
        saved.textContent = "saved " + config.size(savedsize) + " (−" + Math.round((savedsize / Math.max(1, config.summary.original)) * 100) + "%)";
        saved.setAttribute("data-empty", "false");
      } else {
        saved.textContent = '';
        saved.setAttribute("data-empty", "true");
      }
    }
  },
  "addon": {
    "homepage": function () {
      return chrome.runtime.getManifest().homepage_url;
    }
  },
  "percent": function (o, n) {
    if (o > 0) {
      return Math.floor(((n - o) / o) * 100);
    }
    /*  */
    return 0;
  },
  "size": function (s) {
    if (s || s === 0) {
      if (s >= Math.pow(2, 30)) {return (s / Math.pow(2, 30)).toFixed(1) + " GB"};
      if (s >= Math.pow(2, 20)) {return (s / Math.pow(2, 20)).toFixed(1) + " MB"};
      if (s >= Math.pow(2, 10)) {return (s / Math.pow(2, 10)).toFixed(1) + " KB"};
      return s + " B";
    }
  },
  "log": function (line) {
    config.console.element.textContent += line + "\n";
    config.console.element.scrollTop = config.console.element.scrollHeight || 0;
    document.documentElement.setAttribute("data-console", "open");
  },
  "action": {
    "dragover": function (e) {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.types.indexOf("Files") > -1) {
        document.documentElement.setAttribute("data-drag", "true");
      }
    },
    "dragleave": function (e) {
      if (!e.relatedTarget) {
        document.documentElement.removeAttribute("data-drag");
      }
    },
    "drop": function (e) {
      document.documentElement.removeAttribute("data-drag");
      if (e.target.id !== "fileio") {
        e.preventDefault();
        /*  */
        if (e.dataTransfer.files.length) {
          config.drop.element.files = e.dataTransfer.files;
          config.drop.files = Array.from(config.drop.element.files);
          config.app.clean(false, true, true);
          config.app.optimize();
        }
      }
    },
    "paste": function (e) {
      const files = e.clipboardData ? e.clipboardData.files : null;
      if (files && files.length) {
        e.preventDefault();
        config.drop.element.files = files;
        config.drop.files = Array.from(files);
        config.app.clean(false, true, true);
        config.app.optimize();
        config.log("pasted " + files.length + " file(s) from the clipboard");
      }
    },
    "key": function (e) {
      if (e.key === "Escape") {
        if (document.documentElement.getAttribute("data-compare") === "true") config.compare.close();
        return;
      }
      /*  */
      if (e.key !== "Enter" && e.key !== " ") return;
      const target = e.target.closest ? e.target.closest("[role='button']") : null;
      if (target) {
        e.preventDefault();
        target.click();
      }
    }
  },
  "resize": {
    "timeout": null,
    "method": function () {
      if (config.port.name === "win") {
        if (config.resize.timeout) window.clearTimeout(config.resize.timeout);
        config.resize.timeout = window.setTimeout(async function () {
          const current = await chrome.windows.getCurrent();
          /*  */
          config.storage.write("interface.size", {
            "top": current.top,
            "left": current.left,
            "width": current.width,
            "height": current.height
          });
        }, 1000);
      }
    }
  },
  "storage": {
    "local": {},
    "read": function (id) {
      return config.storage.local[id];
    },
    "load": function (callback) {
      chrome.storage.local.get(null, function (e) {
        config.storage.local = e;
        callback();
      });
    },
    "write": function (id, data) {
      if (id) {
        if (data !== '' && data !== null && data !== undefined) {
          let tmp = {};
          tmp[id] = data;
          config.storage.local[id] = data;
          chrome.storage.local.set(tmp, function () {});
        } else {
          delete config.storage.local[id];
          chrome.storage.local.remove(id, function () {});
        }
      }
    },
    "clear": function (callback) {
      chrome.storage.local.clear(function () {
        config.storage.local = {};
        callback();
      });
    }
  },
  "port": {
    "name": '',
    "connect": function () {
      config.port.name = "webapp";
      const context = document.documentElement.getAttribute("context");
      /*  */
      if (chrome.runtime) {
        if (chrome.runtime.connect) {
          if (context !== config.port.name) {
            if (document.location.search === "?tab") config.port.name = "tab";
            if (document.location.search === "?win") config.port.name = "win";
            if (document.location.search === "?popup") config.port.name = "popup";
            /*  */
            if (config.port.name === "popup") {
              document.body.style.width = "750px";
              document.body.style.height = "550px";
            }
            /*  */
            chrome.runtime.connect({
              "name": config.port.name
            });
          }
        }
      }
      /*  */
      document.documentElement.setAttribute("context", config.port.name);
    }
  },
  "blob": {
    "urls": [],
    "revoke": function (url) {
      if (url) {
        window.URL.revokeObjectURL(url);
        const index = config.blob.urls.indexOf(url);
        if (index > -1) config.blob.urls.splice(index, 1);
      }
    },
    "revokeall": function () {
      for (let i = 0; i < config.blob.urls.length; i++) {
        window.URL.revokeObjectURL(config.blob.urls[i]);
      }
      /*  */
      config.blob.urls = [];
    }
  },
  "clipboard": {
    "blobs": {},
    "ready": function (key, blob) {
      if (String(key).indexOf("::") > -1) return;
      if (blob.type === "image/png") {
        config.clipboard.blobs[key] = new Blob([blob], {"type": "image/png"});
        return;
      }
      /*  */
      const image = new Image();
      const url = window.URL.createObjectURL(blob);
      image.onload = function () {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext("2d").drawImage(image, 0, 0);
        window.URL.revokeObjectURL(url);
        canvas.toBlob(function (out) {
          config.clipboard.blobs[key] = out ? out : new Blob([blob], {"type": "image/png"});
        }, "image/png");
      };
      image.onerror = function () {
        window.URL.revokeObjectURL(url);
        config.clipboard.blobs[key] = new Blob([blob], {"type": "image/png"});
      };
      image.src = url;
    },
    "clear": function (key) {
      delete config.clipboard.blobs[key];
    },
    "clearall": function () {
      config.clipboard.blobs = {};
    }
  },
  "queue": {
    "list": [],
    "active": 0,
    "token": 0,
    "running": [],
    "hold": function (file, canceller) {
      config.queue.token += 1;
      config.queue.running.push({"id": config.queue.token, "key": file.key, "file": file, "cancel": canceller});
      return config.queue.token;
    },
    "release": function (file, id) {
      const key = file.key;
      config.queue.running = config.queue.running.filter(function (entry) {
        if (id !== undefined) return entry.id !== id;
        return entry.file !== file || entry.key !== key;
      });
      if (String(file.key).indexOf("::") > -1) return;
      config.queue.active -= 1;
      config.queue.checkdrain();
    },
    "checkdrain": function () {
      if (config.queue.active <= 0 && !config.queue.list.length) {
        document.documentElement.setAttribute("data-running", "false");
      }
    },
    "pump": function () {
      const limit = config.storage.read("queue.limit") || 2;
      while (config.queue.active < limit && config.queue.list.length) {
        const file = config.queue.list.shift();
        config.queue.active += 1;
        config.app.resizefile(file).then(function (enginefile) {
          if (file.cancelled) {
            config.item.add.state(file.key, "cancelled");
            config.item.add.text(file.key, ".progress", "✖ cancelled", "#888888");
            if (file.batch === config.drop.batch) {
              config.summary.done += 1;
              config.summary.render();
            }
            /*  */
            config.queue.release(enginefile, -1);
            config.queue.pump();
            return;
          }
          /*  */
          const index = config.select.element.selectedIndex;
          const name = config.select.element[index].value || "compressor";
          optimizer.engines[name](enginefile, function () {
            config.queue.pump();
          });
        });
      }
      /*  */
      config.queue.checkdrain();
    },
    "cancel": function () {
      if (!config.queue.running.length && !config.queue.list.length) return;
      const waiting = config.queue.list;
      const entries = config.queue.running;
      /*  */
      config.queue.list = [];
      /*  */
      const mark = function (key, file) {
        config.item.add.state(key, "cancelled");
        config.item.add.text(key, ".progress", "✖ cancelled", "#888888");
        if (String(key).indexOf("::") === -1 && file.batch === config.drop.batch) {
          config.summary.done += 1;
        }
      };
      /*  */
      for (let i = 0; i < waiting.length; i++) {
        waiting[i].cancelled = true;
        mark(waiting[i].key, waiting[i]);
      }
      for (let i = 0; i < entries.length; i++) {
        try {entries[i].cancel()} catch (e) {}
        mark(entries[i].key, entries[i].file);
      }
      /*  */
      config.queue.running = [];
      config.queue.active = 0;
      document.documentElement.setAttribute("data-running", "false");
      config.summary.render();
      config.log("batch cancelled");
    }
  },
  "compare": {
    "files": {},
    "data": {},
    "originalurl": null,
    "current": null,
    "open": function (key) {
      const entry = config.compare.data[key];
      const original = config.compare.files[key];
      if (!entry || !original || !entry.url) {
        config.log("nothing to compare yet for this row");
        return;
      }
      /*  */
      if (config.compare.originalurl) window.URL.revokeObjectURL(config.compare.originalurl);
      config.compare.originalurl = window.URL.createObjectURL(original);
      config.compare.current = key;
      /*  */
      if (config.storage.read("compare.view") === "inline") {
        document.getElementById("compareline-title").textContent = entry.name;
        document.getElementById("compareline-sizes").textContent = config.size(entry.original) + " → " + config.size(entry.final) + " (" + config.percent(entry.original, entry.final) + "%)";
        document.getElementById("compareline-osize").textContent = config.size(entry.original);
        document.getElementById("compareline-fsize").textContent = config.size(entry.final);
        document.getElementById("compareline-original").src = config.compare.originalurl;
        document.getElementById("compareline-optimized").src = entry.url;
        document.documentElement.setAttribute("data-compareline", "true");
        return;
      }
      /*  */
      const title = document.getElementById("compare-title");
      const sizes = document.getElementById("compare-sizes");
      const originalimg = document.getElementById("compare-original");
      const optimizedimg = document.getElementById("compare-optimized");
      /*  */
      title.textContent = entry.name;
      sizes.textContent = config.size(entry.original) + " → " + config.size(entry.final) + " (" + config.percent(entry.original, entry.final) + "%)";
      originalimg.src = config.compare.originalurl;
      optimizedimg.src = entry.url;
      config.compare.show("original");
      document.documentElement.setAttribute("data-compare", "true");
    },
    "show": function (which) {
      const originalimg = document.getElementById("compare-original");
      const optimizedimg = document.getElementById("compare-optimized");
      const badge = document.getElementById("compare-badge");
      const entry = config.compare.data[config.compare.current];
      originalimg.style.display = which === "original" ? "block" : "none";
      optimizedimg.style.display = which === "optimized" ? "block" : "none";
      /*  */
      if (badge && entry) {
        badge.textContent = which === "original"
          ? "Original · " + config.size(entry.original)
          : "Optimized · " + config.size(entry.final) + " (" + config.percent(entry.original, entry.final) + "%)";
      }
      /*  */
      const buttons = document.querySelectorAll("#compare .toggle span");
      for (let i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute("data-active", buttons[i].getAttribute("data-which") === which ? "true" : "false");
      }
    },
    "close": function () {
      document.documentElement.removeAttribute("data-compare");
      document.documentElement.removeAttribute("data-compareline");
      if (config.compare.originalurl) {
        window.URL.revokeObjectURL(config.compare.originalurl);
        config.compare.originalurl = null;
      }
      config.compare.current = null;
    }
  },
  "load": function () {
    const theme = document.getElementById("theme");
    const reload = document.getElementById("reload");
    const support = document.getElementById("support");
    const donation = document.getElementById("donation");
    const settingsbtn = document.getElementById("settings");
    const backbutton = document.getElementById("backbutton");
    const compareclose = document.getElementById("compare-close");
    const comparebackdrop = document.getElementById("compare");
    const consoleToggle = document.getElementById("console-toggle");
    const compareToggles = document.querySelectorAll("#compare .toggle span");
    /*  */
    reload.addEventListener("click", function () {
      document.location.reload();
    }, false);
    /*  */
    support.addEventListener("click", function () {
      const url = config.addon.homepage();
      chrome.tabs.create({"url": url, "active": true});
    }, false);
    /*  */
    donation.addEventListener("click", function () {
      const url = config.addon.homepage() + "?reason=support";
      chrome.tabs.create({"url": url, "active": true});
    }, false);
    /*  */
    theme.addEventListener("click", function () {
      let attribute = document.documentElement.getAttribute("theme");
      attribute = attribute === "dark" ? "light" : "dark";
      /*  */
      document.documentElement.setAttribute("theme", attribute);
      config.storage.write("theme", attribute);
      config.storage.write("theme-default", attribute);
      if (typeof settings !== "undefined") settings.render();
    }, false);
    /*  */
    settingsbtn.addEventListener("click", function () {
      document.documentElement.setAttribute("view", "settings");
    }, false);
    /*  */
    backbutton.addEventListener("click", function () {
      document.documentElement.removeAttribute("view");
    }, false);
    /*  */
    consoleToggle.addEventListener("click", function () {
      if (document.documentElement.getAttribute("data-console") === "open") {
        document.documentElement.setAttribute("data-console", "closed");
      } else {
        document.documentElement.setAttribute("data-console", "open");
      }
      config.storage.write("console.open", document.documentElement.getAttribute("data-console") === "open" ? "open" : null);
    }, false);
    /*  */
    compareclose.addEventListener("click", config.compare.close, false);
    document.getElementById("compareline-close").addEventListener("click", config.compare.close, false);
    comparebackdrop.addEventListener("click", function (e) {
      if (e.target === comparebackdrop) config.compare.close();
    }, false);
    /*  */
    for (let i = 0; i < compareToggles.length; i++) {
      compareToggles[i].addEventListener("click", function () {
        config.compare.show(this.getAttribute("data-which"));
      }, false);
    }
    /*  */
    document.getElementById("compare-zoom").addEventListener("change", function (e) {
      document.getElementById("compare-box").setAttribute("data-zoom", e.target.checked ? "true" : "false");
    }, false);
    /*  */
    config.storage.load(config.app.start);
    window.removeEventListener("load", config.load, false);
  },
  "item": {
    "add": {
      "text": function (name, key, text, color) {
        if (name && key && text) {
          const output = document.getElementById("png-optimizer-item-id-" + name);
          if (output) {
            const target = output.querySelector(key);
            if (target) {
              target.textContent = text.trim();
              if (color) target.style.color = color;
              if (key === ".percent") {
                const value = Number(text.trim().replace('%', ''));
                output.setAttribute("optimized", value < 0);
              }
            }
          }
        }
      },
      "state": function (key, state) {
        const output = document.getElementById("png-optimizer-item-id-" + key);
        if (output) output.setAttribute("data-state", state);
      },
      "failed": function (key, name, message) {
        config.item.add.state(key, "failed");
        config.item.add.text(key, ".progress", "✖ failed: " + message, "#d32f2f");
        config.log(name + " :: " + "failed: " + message);
      },
      "skipped": function (key, name, reason) {
        config.item.add.state(key, "skipped");
        config.item.add.text(key, ".progress", "✖ skipped: " + reason, "#ef6c00");
        config.log(name + " :: " + "skipped: " + reason);
      },
      "template": function (key, name, size) {
        let output = document.getElementById("png-optimizer-item-id-" + key);
        if (!output) {
          const template = document.querySelector("template");
          const parent = template.content.querySelector(".output");
          output = document.importNode(parent, true);
          output.setAttribute("id", "png-optimizer-item-id-" + key);
          output.setAttribute("name", name);
          output.setAttribute("size", size);
          output.querySelector(".name").setAttribute("title", name);
          output.querySelector(".thumb").addEventListener("click", function () {
            config.compare.open(key);
          }, false);
          output.querySelector(".copy").addEventListener("click", function () {
            config.app.copy(key);
          }, false);
          output.querySelector(".remove").addEventListener("click", function () {
            config.app.removerow(key);
          }, false);
          config.result.element.appendChild(output);
        }
      },
      "suffixname": function (name) {
        return name.replace(/(\.[a-z0-9]+)$/i, "-optimized$1");
      },
      "done": function (file, blob, label) {
        const key = file.key;
        const original = file.size;
        const row = document.getElementById("png-optimizer-item-id-" + key);
        if (!row) return Promise.resolve(null);
        /*  */
        const keepon = config.storage.read("keep-original") !== false;
        const webpon = config.storage.read("webp.enabled") === true && blob.type !== "image/webp";
        /*  */
        const chain = webpon ? config.app.towebp(blob, file.name) : Promise.resolve({"blob": blob, "name": file.name});
        return chain.then(function (result) {
          const finalblob = result.blob;
          /*  */
          if (keepon && finalblob.size >= original) {
            config.item.add.state(key, "done");
            config.item.add.text(key, ".progress", "✔ no gain, original kept");
            config.item.add.text(key, ".final-size", config.size(original));
            config.item.add.text(key, ".percent", "0%");
            row.setAttribute("final", original);
            config.clipboard.ready(key, file);
            config.compare.data[key] = {"name": file.name, "url": row.getAttribute("bloburl") || '', "original": original, "final": original};
            config.log(file.name + " :: " + "no gain, the original file was kept");
            return {"original": original, "final": original};
          }
          /*  */
          const suffix = config.storage.read("suffix-optimized") !== false;
          const base = file.name.replace(/\.[a-z0-9]+$/i, "");
          const finalname = base + (finalblob.type === "image/webp" ? ".webp" : ".png");
          const downloadname = suffix ? config.item.add.suffixname(finalname) : finalname;
          /*  */
          config.item.add.state(key, "done");
          config.item.add.download.link(key, downloadname, finalblob);
          config.item.add.text(key, ".progress", label ? "✔ best: " + label : "100% ✔");
          config.item.add.text(key, ".final-size", config.size(finalblob.size));
          config.item.add.text(key, ".percent", config.percent(original, finalblob.size) + "%");
          row.setAttribute("final", finalblob.size);
          /*  */
          config.clipboard.ready(key, finalblob);
          const newrow = document.getElementById("png-optimizer-item-id-" + key);
          config.compare.data[key] = {"name": file.name, "url": newrow ? newrow.getAttribute("bloburl") : '', "original": original, "final": finalblob.size};
          config.log(file.name + " :: " + "optimized image is ready for download");
          return {"original": original, "final": finalblob.size};
        });
      },
      "download": {
        "link": function (key, name, blob) {
          const output = document.getElementById("png-optimizer-item-id-" + key);
          if (output) {
            const a = document.createElement("a");
            const download = output.querySelector(".download");
            const url = window.URL.createObjectURL(blob);
            /*  */
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.setAttribute("width", "16");
            svg.setAttribute("height", "16");
            svg.setAttribute("viewBox", "0 0 24 24");
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("d", "M11,4h2v7h3l-4,5l-4-5h3V4z M5,18h14v2H5V18z");
            svg.appendChild(path);
            /*  */
            config.blob.revoke(output.getAttribute("bloburl"));
            config.blob.urls.push(url);
            output.setAttribute("bloburl", url);
            download.textContent = '';
            /*  */
            a.href = url;
            a.download = name;
            a.setAttribute("title", "Download " + name);
            a.appendChild(svg);
            download.appendChild(a);
          }
        }
      }
    }
  },
  "app": {
    "clean": function (d, r, c) {
      const index = config.select.element.selectedIndex;
      const title = config.select.element[index] ? config.select.element[index].textContent || "Compressor" : "Compressor";
      /*  */
      if (d) config.drop.element.value = '';
      if (r) {
        config.blob.revokeall();
        config.result.element.textContent = '';
        config.compare.close();
        config.clipboard.clearall();
        config.compare.data = {};
        config.compare.files = {};
        config.summary.total = 0;
        config.summary.done = 0;
        config.summary.original = 0;
        config.summary.final = 0;
        config.summary.render();
        config.app.setmode("start");
      }
      if (c) {
        config.console.element.textContent = "PNG Optimizer is ready\n";
        config.console.element.textContent += "To start, please drop a .png file(s) in the above area" + "\n" + "\n";
        config.console.element.textContent += "Selected optimization engine :: " + title + "\n" + "\n";
      }
      /*  */
      config.resize.method();
    },
    "setmode": function (mode) {
      const content = document.querySelector(".content");
      if (content) content.setAttribute("data-mode", mode);
    },
    "applytheme": function () {
      const mode = config.storage.read("theme-default");
      const stored = config.storage.read("theme");
      const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      /*  */
      let theme = stored || system;
      if (mode === "system") theme = system;
      if (mode === "light" || mode === "dark") theme = mode;
      document.documentElement.setAttribute("theme", theme);
      document.documentElement.setAttribute("data-accent", config.storage.read("accent") === "green" ? "green" : "black");
      document.documentElement.setAttribute("data-consolefill", config.storage.read("console.fill") !== false ? "on" : "off");
      document.documentElement.setAttribute("data-stretch", config.storage.read("content.stretch") === false ? "off" : "on");
      document.documentElement.setAttribute("data-console", config.storage.read("console.open") === "open" ? "open" : "closed");
    },
    "thumb": function (file) {
      const key = file.key;
      if (String(key).indexOf("::") > -1) return;
      createImageBitmap(file).then(function (bitmap) {
        file.dims = bitmap.width + "×" + bitmap.height;
        const canvas = document.createElement("canvas");
        const scale = Math.min(36 / bitmap.width, 36 / bitmap.height, 1);
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        /*  */
        const row = document.getElementById("png-optimizer-item-id-" + key);
        if (row) {
          const cell = row.querySelector(".thumb");
          cell.style.backgroundImage = "url(\"" + canvas.toDataURL("image/png") + "\")";
          cell.setAttribute("title", file.name + " · " + file.dims + " · click to compare original and optimized");
        }
      }).catch(function () {});
    },
    "resizefile": function (file) {
      const mode = config.storage.read("resize.mode");
      const value = Number(config.storage.read("resize.value"));
      /*  */
      if (!mode || mode === "off" || !value || value <= 0) return Promise.resolve(file);
      return createImageBitmap(file).then(function (bitmap) {
        let scale = 1;
        if (mode === "maxw") scale = Math.min(1, value / bitmap.width);
        if (mode === "maxh") scale = Math.min(1, value / bitmap.height);
        if (mode === "percent") scale = Math.min(1, value / 100);
        /*  */
        if (scale >= 1) {
          bitmap.close();
          return file;
        }
        /*  */
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        /*  */
        return new Promise(function (resolve) {
          canvas.toBlob(function (blob) {
            if (!blob) return resolve(file);
            /*  */
            try {
              Object.defineProperty(blob, "size", {"value": file.size});
            } catch (e) {
              return resolve(file);
            }
            /*  */
            blob.name = file.name;
            blob.key = file.key;
            blob.dims = canvas.width + "×" + canvas.height;
            blob.batch = file.batch;
            blob.cancelled = file.cancelled;
            config.log(file.name + " :: " + "resized to " + canvas.width + "×" + canvas.height);
            resolve(blob);
          }, "image/png");
        });
      }).catch(function () {
        return file;
      });
    },
    "towebp": function (blob, name) {
      return new Promise(function (resolve) {
        const quality = (config.storage.read("webp.quality") || 80) / 100;
        const image = new Image();
        const url = window.URL.createObjectURL(blob);
        /*  */
        image.onload = function () {
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          canvas.getContext("2d").drawImage(image, 0, 0);
          window.URL.revokeObjectURL(url);
          canvas.toBlob(function (out) {
            if (out) {
              resolve({"blob": out, "name": name.replace(/\.png$/i, ".webp")});
            } else {
              resolve({"blob": blob, "name": name});
            }
          }, "image/webp", quality);
        };
        /*  */
        image.onerror = function () {
          window.URL.revokeObjectURL(url);
          resolve({"blob": blob, "name": name});
        };
        /*  */
        image.src = url;
      });
    },
    "copy": function (key) {
      const row = document.getElementById("png-optimizer-item-id-" + key);
      if (!row) return;
      const blob = config.clipboard.blobs[key];
      if (!blob) return config.log("nothing to copy yet for this row");
      const cell = row.querySelector(".copy");
      const nativemode = config.storage.read("clipboard.mode") === "native";
      /*  */
      const done = function (mode) {
        config.log(mode ? "image copied to the clipboard (" + mode + ")" : "image copied to the clipboard");
        cell.setAttribute("data-copied", "true");
        window.setTimeout(function () {
          cell.removeAttribute("data-copied");
        }, 900);
      };
      /*  */
      const giveup = function () {
        config.log("copy failed :: the window lost focus, click the page once and copy again");
      };
      /*  */
      const native = function (final) {
        const img = document.createElement("img");
        const url = window.URL.createObjectURL(blob);
        img.style.position = "fixed";
        img.style.left = "-10000px";
        img.style.top = "0";
        img.style.userSelect = "text";
        img.style.webkitUserSelect = "text";
        img.onload = function () {
          const range = document.createRange();
          const sel = window.getSelection();
          range.selectNode(img);
          sel.removeAllRanges();
          sel.addRange(range);
          const ok = document.execCommand("copy");
          sel.removeAllRanges();
          img.remove();
          window.URL.revokeObjectURL(url);
          if (ok) done("native mode");
          else if (final) giveup();
          else modern(true);
        };
        img.onerror = function () {
          window.URL.revokeObjectURL(url);
          if (final) giveup();
          else modern(true);
        };
        document.body.appendChild(img);
        img.src = url;
      };
      /*  */
      const modern = function (final) {
        if (!navigator.clipboard || !window.ClipboardItem) {
          if (final) return giveup();
          return native(true);
        }
        try {
          navigator.clipboard.write([new ClipboardItem({"image/png": blob})]).then(function () {
            done("");
          }).catch(function () {
            if (final) giveup();
            else native(true);
          });
        } catch (e) {
          if (final) giveup();
          else native(true);
        }
      };
      /*  */
      if (nativemode) native(false);
      else modern(false);
    },
    "removerow": function (key) {
      const row = document.getElementById("png-optimizer-item-id-" + key);
      if (!row) return;
      const original = Number(row.getAttribute("size") || 0);
      const final = Number(row.getAttribute("final") || 0);
      /*  */
      config.blob.revoke(row.getAttribute("bloburl"));
      if (config.compare.current === key) config.compare.close();
      config.clipboard.clear(key);
      delete config.compare.data[key];
      delete config.compare.files[key];
      row.remove();
      /*  */
      config.summary.total -= 1;
      if (row.getAttribute("final")) {
        config.summary.done -= 1;
        config.summary.original -= original;
        config.summary.final -= final;
      }
      config.summary.render();
    },
    "downloadall": function () {
      const rows = config.result.element.querySelectorAll(".output");
      const items = [];
      /*  */
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].id.indexOf("::") > -1) continue;
        const link = rows[i].querySelector(".download a");
        if (link) {
          items.push({"name": link.getAttribute("download"), "url": link.href});
        }
      }
      if (!items.length) return config.log("nothing to download yet");
      /*  */
      const format = config.storage.read("downloadall.format") || "zip";
      if (format === "separate") {
        const click = function (i) {
          if (i >= items.length) return;
          const a = document.createElement("a");
          a.href = items[i].url;
          a.download = items[i].name;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(function () {
            click(i + 1);
          }, 300);
        };
        click(0);
        return;
      }
      /*  */
      const packed = [];
      const read = function (i) {
        if (i >= items.length) {
          zipwriter.create(packed, function (zipblob) {
            const url = window.URL.createObjectURL(zipblob);
            config.blob.urls.push(url);
            const a = document.createElement("a");
            a.href = url;
            a.download = "png-optimizer-" + items.length + "-files.zip";
            document.body.appendChild(a);
            a.click();
            a.remove();
            config.log("downloaded a zip with " + items.length + " file(s)");
          });
          return;
        }
        fetch(items[i].url).then(function (r) {
          return r.blob();
        }).then(function (blob) {
          packed.push({"name": items[i].name, "blob": blob});
          read(i + 1);
        });
      };
      read(0);
    },
    "finished": function (file, sizes) {
      if (String(file.key).indexOf("::") > -1) return;
      if (file.batch !== config.drop.batch) return;
      config.summary.done += 1;
      if (sizes) {
        config.summary.original += sizes.original;
        config.summary.final += sizes.final;
      }
      /*  */
      if (config.summary.done >= config.summary.total && config.summary.total > 0) {
        const saved = config.summary.original - config.summary.final;
        if (saved > 0) {
          config.log("batch done :: " + config.summary.total + " file(s), " + config.size(config.summary.original) + " → " + config.size(config.summary.final) + ", saved " + config.size(saved));
        } else {
          config.log("batch done :: " + config.summary.total + " file(s), no size saved");
        }
      }
      /*  */
      config.summary.render();
    },
    "optimize": function () {
      const files = config.drop.files || config.drop.element.files;
      if (files && files.length) {
        config.drop.files = files;
        config.drop.batch += 1;
        document.documentElement.setAttribute("data-running", "true");
        config.summary.total = files.length;
        config.summary.done = 0;
        config.summary.original = 0;
        config.summary.final = 0;
        config.summary.render();
        config.app.setmode("results");
        config.log("starting the optimization process");
        /*  */
        config.queue.list = [];
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          file.key = file.name + "-" + config.drop.key;
          file.batch = config.drop.batch;
          file.cancelled = false;
          config.drop.key += 1;
          config.compare.files[file.key] = file;
          config.queue.list.push(file);
        }
        /*  */
        config.queue.pump();
      } else {
        config.log("no files selected, please drop a .png file(s) first");
      }
    },
    "start": function () {
      config.drop.element = document.getElementById("fileio");
      config.result.element = document.querySelector(".result");
      config.select.element = document.getElementById("selector");
      config.console.element = document.getElementById("console");
      config.optimize.element = document.getElementById("optimize");
      config.summary.element = document.getElementById("summary");
      /*  */
      config.app.applytheme();
      if (config.storage.read("selected-engine") !== undefined) {
        config.select.element.value = config.storage.read("selected-engine");
      }
      if (config.select.element.selectedIndex === -1) {
        config.select.element.selectedIndex = 0;
      }
      /*  */
      config.optimize.element.addEventListener("click", function () {
        config.queue.cancel();
        config.app.clean(false, true, true);
        config.app.optimize();
      });
      /*  */
      document.getElementById("downloadall").addEventListener("click", config.app.downloadall, false);
      document.getElementById("cancel").addEventListener("click", config.queue.cancel, false);
      document.getElementById("summary-clear").addEventListener("click", function () {
        config.queue.cancel();
        config.app.clean(false, true, true);
      }, false);
      document.getElementById("summary-add").addEventListener("click", function () {
        config.drop.element.click();
      }, false);
      /*  */
      config.drop.element.addEventListener("change", function (e) {
        config.drop.files = Array.from(e.target.files);
        config.drop.element.value = '';
        config.app.clean(false, false, true);
        config.app.optimize();
      }, false);
      /*  */
      config.select.element.addEventListener("change", function (e) {
        config.storage.write("selected-engine", e.target.value);
        config.app.clean(false, true, true);
        config.app.optimize();
      }, false);
      /*  */
      if (typeof settings !== "undefined") {
        settings.render();
        settings.wire();
      }
      /*  */
      config.app.clean(true, true, true);
    }
  }
};

config.port.connect();

window.addEventListener("load", config.load, false);
window.addEventListener("drop", config.action.drop, false);
window.addEventListener("paste", config.action.paste, false);
window.addEventListener("keydown", config.action.key, false);
window.addEventListener("resize", config.resize.method, false);
window.addEventListener("dragover", config.action.dragover, false);
window.addEventListener("dragleave", config.action.dragleave, false);

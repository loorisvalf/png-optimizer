var optimizer = {
  "engines": {
    "compressor": function (file, finished) {
      config.item.add.template(file.key, file.name, file.size);
      config.item.add.text(file.key, ".name", file.name);
      config.item.add.text(file.key, ".original-size", config.size(file.size));
      config.item.add.text(file.key, ".progress", "optimizing in progress, please wait...");
      config.app.thumb(file);
      config.log(file.name + " :: " + "optimizing image, please wait...");
      /*  */
      config.queue.hold(file, function () {
        file.cancelled = true;
      });
      /*  */
      let action = function () {
        new Compressor(file, {
          "convertSize": Infinity,
          error (e) {
            config.item.add.failed(file.key, file.name, (e && e.message) || "unknown error");
            config.app.finished(file, null);
            config.queue.release(file);
            finished();
          },
          success (blob) {
            if (file.cancelled) return;
            if (blob) {
              config.item.add.done(file, blob).then(function (sizes) {
                config.app.finished(file, sizes);
                config.queue.release(file);
                finished();
              });
            } else {
              config.item.add.failed(file.key, file.name, "engine returned no output");
              config.app.finished(file, null);
              config.queue.release(file);
              finished();
            }
          }
        });
      };
      /*  */
      if (typeof Compressor === "undefined") {
        let script = document.createElement("script");
        script.src = chrome.runtime.getURL("/data/interface/vendor/compressor/compressor.js");
        script.onload = action;
        script.onerror = function () {
          config.item.add.failed(file.key, file.name, "engine could not be loaded");
          config.app.finished(file, null);
          config.queue.release(file);
          finished();
        };
        document.body.appendChild(script);
      } else {
        action();
      }
    },
    "browser-image-compression": function (file, finished) {
      config.item.add.template(file.key, file.name, file.size);
      config.item.add.text(file.key, ".name", file.name);
      config.item.add.text(file.key, ".original-size", config.size(file.size));
      config.item.add.text(file.key, ".progress", "optimizing in progress, please wait...");
      config.app.thumb(file);
      config.log(file.name + " :: " + "optimizing image, please wait...");
      /*  */
      config.queue.hold(file, function () {
        file.cancelled = true;
        if (file.controller) file.controller.abort();
      });
      /*  */
      let action = function () {
        let context = document.documentElement.getAttribute("context");
        file.controller = new AbortController();
        const options = {"useWebWorker": context === "webapp", "signal": file.controller.signal};
        const maxsize = config.storage.read("bic.maxsize");
        if (maxsize !== undefined && maxsize !== '') {
          options.maxSizeMB = Number(maxsize);
        }
        /*  */
        new imageCompression(file, options).then(function (blob) {
          if (file.cancelled) return;
          if (blob) {
            config.item.add.done(file, blob).then(function (sizes) {
              config.app.finished(file, sizes);
              config.queue.release(file);
              finished();
            });
          } else {
            config.item.add.failed(file.key, file.name, "engine returned no output");
            config.app.finished(file, null);
            config.queue.release(file);
            finished();
          }
        }).catch(function (e) {
          if (file.cancelled) return;
          config.item.add.failed(file.key, file.name, (e && e.message) || "unknown error");
          config.app.finished(file, null);
          config.queue.release(file);
          finished();
        });
      };
      /*  */
      if (typeof imageCompression === "undefined") {
        let script = document.createElement("script");
        script.src = chrome.runtime.getURL("/data/interface/vendor/browser-image-compression/browser-image-compression.js");
        script.onload = action;
        script.onerror = function () {
          config.item.add.failed(file.key, file.name, "engine could not be loaded");
          config.app.finished(file, null);
          config.queue.release(file);
          finished();
        };
        document.body.appendChild(script);
      } else {
        action();
      }
    },
    "pngcrush": function (file, finished) {
      config.item.add.template(file.key, file.name, file.size);
      config.item.add.text(file.key, ".name", file.name);
      config.item.add.text(file.key, ".original-size", config.size(file.size));
      config.item.add.text(file.key, ".progress", "optimizing in progress, please wait...");
      config.app.thumb(file);
      config.log(file.name + " :: " + "optimizing image, please wait...");
      /*  */
      if (file.type !== "image/png") {
        config.item.add.skipped(file.key, file.name, "not a png file");
        config.app.finished(file, null);
        config.queue.release(file);
        finished();
        return;
      }
      let worker = null;
      /*  */
      config.queue.hold(file, function () {
        file.cancelled = true;
        if (worker) worker.terminate();
      });
      /*  */
      let reader = new FileReader();
      reader.onerror = function () {
        config.item.add.failed(file.key, file.name, "file could not be read");
        config.app.finished(file, null);
        config.queue.release(file);
        finished();
      };
      /*  */
      reader.readAsArrayBuffer(file);
      reader.addEventListener("load", async function (e) {
        if (file.cancelled) return;
        let context = document.documentElement.getAttribute("context");
        let url = chrome.runtime.getURL("/data/interface/vendor/pngcrush/worker.js");
        /*  */
        if (context === "webapp") {
          let response = await fetch(url);
          let responsecode = await response.text();
          let responseblob = new Blob([responsecode], {"type": "text/javascript"});
          /*  */
          worker = new Worker(URL.createObjectURL(responseblob));
          worker.postMessage({
            "type": "import",
            "path": chrome.runtime.getURL("/data/interface/vendor/pngcrush/")
          });
        } else {
          worker = new Worker(url);
          worker.postMessage({
            "path": '',
            "type": "import"
          });
        }
        if (file.cancelled) {
          worker.terminate();
          return;
        }
        /*  */
        worker.input = new Uint8Array(e.target.result);
        /*  */
        worker.onerror = function () {
          config.item.add.failed(file.key, file.name, "engine error");
          config.app.finished(file, null);
          config.queue.release(file);
          finished();
        };
        /*  */
        worker.onmessage = function (e) {
          if (e.data.type === "ready") {
            worker.postMessage({"type": "file", "data": worker.input});
            worker.postMessage({"type": "command", "command": "action"});
          } else if (e.data.type === "stdout") {
            if (e.data.line.indexOf('| ') === -1) {
              config.item.add.text(file.key, ".progress", e.data.line);
              if (e.data.line) {
                config.log(file.name + " :: " + e.data.line);
              }
            }
          } else if (e.data.type === "done") {
            if (e.data.data) {
              let blob = new Blob([e.data.data], {"type": "image/png"});
              /*  */
              config.item.add.done(file, blob).then(function (sizes) {
                config.app.finished(file, sizes);
                config.queue.release(file);
                finished();
              });
            } else {
              config.item.add.failed(file.key, file.name, "engine returned no output");
              config.app.finished(file, null);
              config.queue.release(file);
              finished();
            }
            if (e.target) {
              e.target.terminate();
            }
          }
          /*  */
          config.console.element.scrollTop = config.console.element.scrollHeight || 0;
        };
      }, false);
    },
    "pngquant": function (file, finished) {
      config.item.add.template(file.key, file.name, file.size);
      config.item.add.text(file.key, ".name", file.name);
      config.item.add.text(file.key, ".original-size", config.size(file.size));
      config.item.add.text(file.key, ".progress", "optimizing in progress, please wait...");
      config.app.thumb(file);
      config.log(file.name + " :: " + "optimizing image, please wait...");
      /*  */
      if (file.type !== "image/png") {
        config.item.add.skipped(file.key, file.name, "not a png file");
        config.app.finished(file, null);
        config.queue.release(file);
        finished();
        return;
      }
      let worker = null;
      /*  */
      config.queue.hold(file, function () {
        file.cancelled = true;
        if (worker) worker.terminate();
      });
      /*  */
      let reader = new FileReader();
      reader.onerror = function () {
        config.item.add.failed(file.key, file.name, "file could not be read");
        config.app.finished(file, null);
        config.queue.release(file);
        finished();
      };
      /*  */
      reader.readAsArrayBuffer(file);
      reader.addEventListener("load", async function (e) {
        if (file.cancelled) return;
        let context = document.documentElement.getAttribute("context");
        let url = chrome.runtime.getURL("/data/interface/vendor/pngquant/worker.js");
        /*  */
        if (context === "webapp") {
          let response = await fetch(url);
          let responsecode = await response.text();
          let responseblob = new Blob([responsecode], {"type": "text/javascript"});
          /*  */
          worker = new Worker(URL.createObjectURL(responseblob));
          worker.postMessage({
            "type": "import",
            "path": chrome.runtime.getURL("/data/interface/vendor/pngquant/")
          });
        } else {
          worker = new Worker(url);
          worker.postMessage({
            "path": '',
            "type": "import"
          });
        }
        if (file.cancelled) {
          worker.terminate();
          return;
        }
        /*  */
        worker.input = new Uint8Array(e.target.result);
        /*  */
        worker.onerror = function () {
          config.item.add.failed(file.key, file.name, "engine error");
          config.app.finished(file, null);
          config.queue.release(file);
          finished();
        };
        /*  */
        worker.onmessage = function (e) {
          if (e.data.type === "ready") {
            let options = {};
            const quality = config.storage.read("pngquant.quality");
            const speed = config.storage.read("pngquant.speed");
            if (quality && quality.min !== '' && quality.max !== '') {
              options.quality = quality.min + "-" + quality.max;
            }
            if (speed !== undefined && speed !== '') {
              options.speed = String(speed);
            }
            /*  */
            worker.postMessage({
              "arguments": options,
              "type": "command",
              "file": {
                "data": worker.input,
                "name": "input.png"
              }
            });
          } else if (e.data.type === "stdout") {
            config.item.add.text(file.key, ".progress", e.data.line);
            if (e.data.line) {
              config.log(file.name + " :: " + e.data.line);
            }
          } else if (e.data.type === "done") {
            if (e.data.data && e.data.data.data) {
              let blob = new Blob([e.data.data.data], {"type": "image/png"});
              /*  */
              config.item.add.done(file, blob).then(function (sizes) {
                config.app.finished(file, sizes);
                config.queue.release(file);
                finished();
              });
            } else {
              config.item.add.failed(file.key, file.name, "engine returned no output (quality limit refused the image)");
              config.app.finished(file, null);
              config.queue.release(file);
              finished();
            }
            if (e.target) {
              e.target.terminate();
            }
          }
          /*  */
          config.console.element.scrollTop = config.console.element.scrollHeight || 0;
        };
      }, false);
    },
    "optipng": function (file, finished) {
      config.item.add.template(file.key, file.name, file.size);
      config.item.add.text(file.key, ".name", file.name);
      config.item.add.text(file.key, ".original-size", config.size(file.size));
      config.item.add.text(file.key, ".progress", "optimizing in progress, please wait...");
      config.app.thumb(file);
      config.log(file.name + " :: " + "optimizing image, please wait...");
      /*  */
      if (file.type !== "image/png") {
        config.item.add.skipped(file.key, file.name, "not a png file");
        config.app.finished(file, null);
        config.queue.release(file);
        finished();
        return;
      }
      let worker = null;
      /*  */
      config.queue.hold(file, function () {
        file.cancelled = true;
        if (worker) worker.terminate();
      });
      /*  */
      let reader = new FileReader();
      reader.onerror = function () {
        config.item.add.failed(file.key, file.name, "file could not be read");
        config.app.finished(file, null);
        config.queue.release(file);
        finished();
      };
      /*  */
      reader.readAsArrayBuffer(file);
      reader.addEventListener("load", async function (e) {
        if (file.cancelled) return;
        let context = document.documentElement.getAttribute("context");
        let url = chrome.runtime.getURL("/data/interface/vendor/optipng/worker.js");
        /*  */
        if (context === "webapp") {
          let response = await fetch(url);
          let responsecode = await response.text();
          let responseblob = new Blob([responsecode], {"type": "text/javascript"});
          /*  */
          worker = new Worker(URL.createObjectURL(responseblob));
          worker.postMessage({
            "type": "import",
            "path": chrome.runtime.getURL("/data/interface/vendor/optipng/")
          });
        } else {
          worker = new Worker(url);
          worker.postMessage({
            "path": '',
            "type": "import"
          });
        }
        if (file.cancelled) {
          worker.terminate();
          return;
        }
        /*  */
        worker.input = new Uint8Array(e.target.result);
        /*  */
        worker.onerror = function () {
          config.item.add.failed(file.key, file.name, "engine error");
          config.app.finished(file, null);
          config.queue.release(file);
          finished();
        };
        /*  */
        worker.onmessage = function (e) {
          if (e.data.type === "ready") {
            let args = [];
            const level = config.storage.read("optipng.level");
            if (level !== undefined && level !== '') {
              args.push("-o" + level);
            }
            /*  */
            worker.postMessage({
              "arguments": args,
              "type": "command",
              "file": {
                "data": worker.input,
                "name": "input.png"
              }
            });
          } else if (e.data.type === "stdout") {
            config.item.add.text(file.key, ".progress", e.data.line);
            if (e.data.line) {
              config.log(file.name + " :: " + e.data.line);
            }
          } else if (e.data.type === "done") {
            if (e.data.data && e.data.data.data) {
              let blob = new Blob([e.data.data.data], {"type": "image/png"});
              /*  */
              config.item.add.done(file, blob).then(function (sizes) {
                config.app.finished(file, sizes);
                config.queue.release(file);
                finished();
              });
            } else {
              config.item.add.failed(file.key, file.name, "engine returned no output");
              config.app.finished(file, null);
              config.queue.release(file);
              finished();
            }
            if (e.target) {
              e.target.terminate();
            }
          }
          /*  */
          config.console.element.scrollTop = config.console.element.scrollHeight || 0;
        };
      }, false);
    },
    "best": function (file, finished) {
      config.item.add.template(file.key, file.name, file.size);
      config.item.add.text(file.key, ".name", file.name);
      config.item.add.text(file.key, ".original-size", config.size(file.size));
      config.item.add.text(file.key, ".progress", "testing all engines, please wait...");
      config.app.thumb(file);
      config.log(file.name + " :: " + "testing all engines, please wait...");
      /*  */
      const engines = ["compressor", "pngquant", "optipng"];
      const results = [];
      const realkey = file.key;
      let index = 0;
      let kept = false;
      /*  */
      config.queue.hold(file, function () {
        file.cancelled = true;
      });
      /*  */
      const finish = function () {
        if (results.length) {
          const winner = results.reduce(function (a, b) {
            return b.blob.size < a.blob.size ? b : a;
          });
          /*  */
          config.log("best :: " + winner.engine + " wins with " + config.size(winner.blob.size));
          config.item.add.done(file, winner.blob, winner.engine).then(function (sizes) {
            config.app.finished(file, sizes);
            config.queue.release(file);
            finished();
          });
        } else if (kept) {
          config.item.add.done(file, file).then(function (sizes) {
            config.app.finished(file, sizes);
            config.queue.release(file);
            finished();
          });
        } else {
          config.item.add.failed(file.key, file.name, "all engines failed or made no gain");
          config.app.finished(file, null);
          config.queue.release(file);
          finished();
        }
      };
      /*  */
      const step = function () {
        if (file.cancelled) return;
        if (index >= engines.length) {
          finish();
          return;
        }
        /*  */
        const engine = engines[index];
        index += 1;
        config.item.add.text(realkey, ".progress", "testing " + engine + " (" + index + "/" + engines.length + ")...");
        file.key = realkey + "::" + engine;
        /*  */
        optimizer.engines[engine](file, function () {
          const row = document.getElementById("png-optimizer-item-id-" + file.key);
          /*  */
          if (row) {
            const link = row.querySelector(".download a");
            const url = row.getAttribute("bloburl");
            /*  */
            if (link && url) {
              fetch(url).then(function (r) {
                return r.blob();
              }).then(function (blob) {
                results.push({"engine": engine, "blob": blob});
                config.log("best :: " + engine + " produced " + config.size(blob.size));
                config.blob.revoke(url);
                row.remove();
                file.key = realkey;
                step();
              });
              return;
            }
            /*  */
            config.blob.revoke(row.getAttribute("bloburl"));
            if (row.getAttribute("data-state") === "done") kept = true;
            row.remove();
          }
          /*  */
          config.log("best :: " + engine + " failed or made no gain");
          file.key = realkey;
          step();
        });
      };
      /*  */
      step();
    }
  }
};
// Preview only: pretends to be the iOS app so app-only screens show in a browser.
(() => {
  const P = (name, ...m) => ({ name, methods: [...m, "addListener", "removeListener", "removeAllListeners"].map(x => ({ name: x, rtype: x === "addListener" ? "callback" : "promise" })) });
  window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
  const answers = {
    "LocalNotifications.checkPermissions": { display: "granted" }, "LocalNotifications.requestPermissions": { display: "granted" },
    "LocalNotifications.getPending": { notifications: [] }, "App.getInfo": { version: "1.2", build: "0" }, "App.getState": { isActive: true },
  };
  window.Capacitor = {
    PluginHeaders: [P("ModaGirOrientation", "setMode"), P("Preferences", "get", "set", "remove"), P("KeepAwake", "keepAwake", "allowSleep"),
      P("FocusMode", "getStatus", "runShortcut"), P("ModaGirWidget", "update"), P("SystemBars", "setStyle", "show", "hide"),
      P("Haptics", "impact", "notification", "vibrate", "selectionStart", "selectionChanged", "selectionEnd"),
      P("Filesystem", "writeFile"), P("Share", "share"),
      P("App", "getInfo", "getState", "getLaunchUrl", "exitApp"),
      P("LocalNotifications", "checkPermissions", "requestPermissions", "schedule", "cancel", "getPending")],
    nativeCallback: (p, m, o, cb) => { if (p === "App" && m === "addListener" && o?.eventName === "appUrlOpen") window.__openUrl = url => cb({ url }); return "0"; },
    nativePromise: async (p, m, o) => {
      if (p === "Preferences") {
        const k = "onizleme." + o.key;
        if (m === "get") return { value: localStorage.getItem(k) };
        if (m === "set") localStorage.setItem(k, o.value); else localStorage.removeItem(k);
      }
      if (p === "Filesystem") { window.__png = o.data; return { uri: "file:///" + o.path }; }
      if (p === "Share" && window.__png) { const a = document.createElement("a"); a.href = "data:image/png;base64," + window.__png; a.download = "moda-gir-odak.png"; a.click(); }
      if (p === "ModaGirWidget") window.__widget = o;
      if (p === "ModaGirOrientation") parent.postMessage({ orientation: o.mode }, location.origin);
      return answers[`${p}.${m}`] ?? {};
    },
  };
})();

// Minimal headless Edge driver over the DevTools protocol (no extra packages).
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EDGE = process.env.EDGE ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
export const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Tries until it gets a value; a browser that has ended, or 20 seconds without an answer, is an error. */
async function until(what, ended, attempt) {
  for (let i = 0; i < 80; i++) {
    if (ended()) throw new Error(`Edge stopped before it was ready (${ended()}).`);
    const value = await attempt();
    if (value) return value;
    await sleep(250);
  }
  throw new Error(`Edge was not ready in 20 seconds: ${what}.`);
}

export async function launch() {
  const profile = mkdtempSync(join(tmpdir(), "modagir-shot-"));
  // Port 0: Edge picks a free one and writes it into its own profile, so this can only be the browser started here.
  const proc = spawn(EDGE, [
    "--headless=new", "--hide-scrollbars", "--force-color-profile=srgb",
    "--autoplay-policy=no-user-gesture-required", "--allow-file-access-from-files", "--mute-audio",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: "ignore" });
  let ended = "";
  const exited = new Promise(done => {
    proc.once("error", error => { ended = error.message; done(); });
    proc.once("exit", (code, signal) => { ended ||= `exit ${code ?? signal}`; done(); });
  });

  let ws;
  const pending = new Map();
  let id = 0;
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    if (ws?.readyState !== WebSocket.OPEN) return reject(new Error(`${method}: no connection to Edge.`));
    pending.set(++id, { method, resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const lost = () => {
    for (const { method, reject } of pending.values()) reject(new Error(`${method}: the connection to Edge was lost.`));
    pending.clear();
  };
  const close = async () => {
    await Promise.race([send("Browser.close").catch(() => {}), sleep(2000)]); // lets its helper processes end too
    await Promise.race([exited, sleep(3000)]);
    if (!ended) { proc.kill(); await Promise.race([exited, sleep(3000)]); }
    try { ws?.close(); } catch {}
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
    catch (error) { console.warn(`Could not delete the temporary profile ${profile}: ${error.message}`); }
  };

  try {
    const port = await until("no debugging port", () => ended, () => {
      try { return Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch { return 0; }
    });
    const page = await until("no page", () => ended, () => fetch(`http://127.0.0.1:${port}/json`)
      .then(r => r.json()).then(list => list.find(t => t.type === "page" && t.webSocketDebuggerUrl)).catch(() => null));
    ws = new WebSocket(page.webSocketDebuggerUrl);
    ws.addEventListener("message", e => {
      const msg = JSON.parse(e.data), call = pending.get(msg.id);
      if (!call) return;
      pending.delete(msg.id);
      if (msg.error) call.reject(new Error(`${call.method}: ${msg.error.message}`)); else call.resolve(msg);
    });
    ws.addEventListener("close", lost);
    ws.addEventListener("error", lost);
    await until("no connection", () => ended || (ws.readyState > WebSocket.OPEN && "connection refused"), () => ws.readyState === WebSocket.OPEN);
    await send("Page.enable");
  } catch (error) {
    await close();
    throw error;
  }

  const evaluate = async expression => {
    const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const viewport = (width, height, deviceScaleFactor, mobile = false) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile });
  const shot = async (out, params = {}) => {
    const { result } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, ...params });
    writeFileSync(out, Buffer.from(result.data, "base64"));
  };
  const goto = async (url, wait = 1200) => {
    const { result } = await send("Page.navigate", { url });
    if (result.errorText) throw new Error(`${url}: ${result.errorText}`);
    await sleep(wait);
  };
  return { send, evaluate, viewport, shot, goto, close };
}

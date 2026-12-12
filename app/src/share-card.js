// The picture shown after a session and shared from there (drawn by card-art.js, on the device;
// nothing is uploaded).
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { BRAND, LOCALE, lang, t } from "./i18n.js";
import { haptic, isNative } from "./device.js";
import { drawCard as draw } from "./card-art.js";

export const FONTS = { display: '"Bricolage Grotesque Variable", system-ui, sans-serif', sans: '"DM Sans Variable", system-ui, sans-serif' };

export const drawCard = (canvas, session) => draw(canvas, session, {
  brand: BRAND, line: t("boyunca odaktaydım."), locale: LOCALE, ...FONTS,
});

/** Wires a "Paylaş" button: enabled once the card is drawn (`ready`); a failure is told in `status`. */
export function connectShare({ button, status, canvas, ready, name }) {
  ready.then(() => { button.disabled = false; });
  button.addEventListener("click", async () => {
    button.disabled = true;
    status.textContent = "";
    haptic();
    try {
      await shareCard(canvas, name);
    } catch {
      status.textContent = t("Paylaşım ekranı açılamadı. Yeniden dene.");
    }
    button.disabled = false;
  });
}

/** Opens the share sheet with the card. Resolves to false when the user closed it. */
export async function shareCard(canvas, name = lang === "tr" ? "moda-gir-odak.png" : "taped-in-focus.png") {
  if (isNative) {
    const { uri } = await Filesystem.writeFile({
      path: name, data: canvas.toDataURL("image/png").split(",")[1], directory: Directory.Cache,
    });
    try {
      await Share.share({ files: [uri], dialogTitle: t("Paylaş") });
    } catch (error) {
      if (/cancel/i.test(error?.message ?? "")) return false;
      throw error;
    }
    return true;
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (error) {
      if (error.name === "AbortError") return false; // otherwise: fall through to a download
    }
  }
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

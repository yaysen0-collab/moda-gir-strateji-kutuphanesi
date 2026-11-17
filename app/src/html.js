// Tiny safe templating: every interpolated value is HTML-escaped unless it is
// itself the result of `html` (or wrapped with `raw`). Arrays are joined.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

class Raw {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

export const raw = value => new Raw(String(value));

function render(value) {
  if (value == null || value === false) return "";
  if (value instanceof Raw) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  return String(value).replace(/[&<>"']/g, char => ESCAPES[char]);
}

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((value, index) => { out += render(value) + strings[index + 1]; });
  return new Raw(out);
}

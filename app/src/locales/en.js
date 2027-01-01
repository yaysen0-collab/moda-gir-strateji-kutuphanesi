// English UI text. The keys used with t() are the English text itself (see i18n.js), so this file only
// holds what differs from its key: plurals, and keys that carry a context in brackets because Turkish or
// Spanish words them differently ("Home (tab)"). Brand: the English app is "Taped In" (shortcut
// "Taped In Focus"; see BRAND in i18n.js). iOS names follow Apple's English UI (Do Not Disturb, Focus,
// Control Center, Shortcuts). Keep button and pill text short: it must fit a 320 pt wide screen.

const plural = (n, one, many) => (Number(n) === 1 ? one : many);

export default {
  "Home (tab)": "Home",
  "Originals (title)": "Originals",
  "Adapt (step)": "Adapt",
  "Feedback (title)": "Feedback",
  "{n} strategies": ({ n }) => `${n} ${plural(n, "strategy", "strategies")}`,
  "{n} reads": ({ n }) => `${n} ${plural(n, "read", "reads")}`,
  "Magazine (tab)": "Magazine",
  "Taped In Magazine (masthead)": "Taped In Magazine",
};

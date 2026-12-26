/**
 * Helles und dunkles Farbschema. Das Skript wird im <head> jeder Seite geladen,
 * damit das Schema vor dem ersten Zeichnen feststeht. Alle Seiten und iframes
 * folgen der Einstellung im localStorage.
 */

const THEME_KEY = "theme";

/**
 * Liefert das eingestellte Farbschema.
 * @returns {string} "light" oder "dark".
 */
function getTheme() {
  return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
}

/**
 * Wendet das eingestellte Farbschema auf die Seite an.
 * @returns {void}
 */
function applyTheme() {
  const isDark = getTheme() === "dark";
  document.documentElement.dataset.bsTheme = getTheme();
  const button = document.getElementById("btnDarkmode");
  if (!button) return;
  button.textContent = isDark ? "☀️" : "🌙";
  button.title = isDark ? "Helles Design einschalten" : "Dunkles Design einschalten";
  button.setAttribute("aria-pressed", String(isDark));
}

/**
 * Wechselt zwischen hellem und dunklem Farbschema.
 * @returns {void}
 */
function toggleDarkmode() {
  localStorage.setItem(THEME_KEY, getTheme() === "dark" ? "light" : "dark");
  applyTheme();
}

applyTheme();
document.addEventListener("DOMContentLoaded", applyTheme);
window.addEventListener("storage", (event) => {
  if (event.key === null || event.key === THEME_KEY) applyTheme();
});

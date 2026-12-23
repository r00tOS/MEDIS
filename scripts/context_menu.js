/**
 * Kontextmenü der Trupp-, RTM- und Patiententabelle und der Karte.
 */

/**
 * @typedef {Object} ContextMenuItem
 * @property {string} icon - HTML des Symbols vor dem Text, z. B. ein Emoji.
 * @property {string} label - Text des Eintrags.
 * @property {Function} action - Wird beim Anklicken ausgeführt.
 * @property {string} [style] - Farbe: "primary", "success", "warning" oder "danger".
 */

/**
 * @typedef {Object} ContextMenuGroup
 * @property {string} title - Überschrift der Gruppe.
 * @property {ContextMenuItem[]} items - Einträge.
 * @property {string} [hint] - Hinweis unter der Überschrift.
 */

/** Mindestabstand des Menüs zum Fensterrand in Pixeln. */
const CONTEXT_MENU_MARGIN = 10;

/**
 * Öffnet ein Kontextmenü an der Mausposition. Ein bereits offenes Menü wird geschlossen.
 * @param {MouseEvent} event - Auslösender Rechtsklick.
 * @param {ContextMenuGroup[]} groups - Inhalt des Menüs.
 * @returns {void}
 */
function openContextMenu(event, groups) {
  event.preventDefault();
  event.stopPropagation();
  closeContextMenu();

  const menu = document.createElement("div");
  menu.id = "contextMenu";
  menu.className = "context-menu";
  groups.filter((group) => group.items.length > 0).forEach((group) => {
    menu.appendChild(createContextMenuGroup(group));
  });
  document.body.appendChild(menu);

  const { width, height } = menu.getBoundingClientRect();
  menu.style.left = `${fitMenuPosition(event.clientX, width, window.innerWidth)}px`;
  menu.style.top = `${fitMenuPosition(event.clientY, height, window.innerHeight)}px`;
}

/**
 * Erzeugt eine Gruppe von Einträgen.
 * @param {ContextMenuGroup} group - Inhalt der Gruppe.
 * @returns {HTMLElement} Element der Gruppe.
 */
function createContextMenuGroup(group) {
  const element = document.createElement("div");
  element.className = "menu-group";
  element.innerHTML = `<div class="menu-group-title">${escapeHtml(group.title)}</div>`;
  if (group.hint) {
    element.insertAdjacentHTML("beforeend", `<div class="menu-hint">${escapeHtml(group.hint)}</div>`);
  }
  group.items.forEach(({ icon, label, action, style }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `menu-item ${style || ""}`.trim();
    button.innerHTML = `<span class="icon">${icon}</span>${escapeHtml(label)}`;
    button.addEventListener("click", () => {
      closeContextMenu();
      action();
    });
    element.appendChild(button);
  });
  return element;
}

/**
 * Berechnet eine Position, bei der das Menü vollständig sichtbar bleibt.
 * @param {number} pointer - Mausposition auf der Achse.
 * @param {number} size - Größe des Menüs auf der Achse.
 * @param {number} viewportSize - Größe des Fensters auf der Achse.
 * @returns {number} Position in Pixeln.
 */
function fitMenuPosition(pointer, size, viewportSize) {
  const fitsBehind = pointer + size + CONTEXT_MENU_MARGIN <= viewportSize;
  return Math.max(CONTEXT_MENU_MARGIN, fitsBehind ? pointer : pointer - size);
}

/**
 * Schließt das Kontextmenü.
 * @returns {void}
 */
function closeContextMenu() {
  document.getElementById("contextMenu")?.remove();
}

/**
 * Schließt das Kontextmenü, wenn außerhalb geklickt wurde.
 * @param {MouseEvent} event - Klick oder Rechtsklick.
 * @returns {void}
 */
function closeContextMenuOnOutsideClick(event) {
  if (!event.target.closest("#contextMenu")) closeContextMenu();
}

document.addEventListener("click", closeContextMenuOnOutsideClick);
document.addEventListener("contextmenu", closeContextMenuOnOutsideClick);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeContextMenu();
});
// Klick in ein anderes iframe
window.addEventListener("blur", closeContextMenu);

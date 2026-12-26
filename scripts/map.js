/**
 * Lagekarte: Symbolbibliothek, Marker und ihre Kontextmenüs.
 *
 * symbolLibrary kommt aus map/svg/symbolLibrary.js und hat die Form
 * { Kategorie: { Unterkategorie: [{ name, url }] } }.
 */

/**
 * @typedef {Object} MapSymbol
 * @property {string} name - Bezeichnung.
 * @property {string} url - Pfad der SVG-Datei.
 * @property {boolean} [descVisible] - true, um die Beschreibung am Marker zu zeigen.
 */

/**
 * @typedef {Object} MarkerData
 * @property {number} lat - Breitengrad.
 * @property {number} lng - Längengrad.
 * @property {string} iconUrl - Pfad der SVG-Datei.
 * @property {string} name - Beschreibung.
 * @property {boolean} descVisible - false, wenn die Beschreibung ausgeblendet ist.
 */

const TRUPP_ICON = "../map/svg/Rettungswesen_Einheiten/Sanitätstrupp.svg";
const MARKER_SIZE = 100;

/** Auswahl für "Person erstellen" und "Personen-Typ ändern". */
const PERSON_TYPES = [
  { name: "Gerettete Person", url: "../map/svg/Personen/Gerettete_Person.svg" },
  { name: "Person", url: "../map/svg/Personen/Person.svg" },
  { name: "Tote Person", url: "../map/svg/Personen/Tote_Person.svg" },
  { name: "Transportierte Person", url: "../map/svg/Personen/Transportierte_Person.svg" },
  { name: "Verletzte Person", url: "../map/svg/Personen/Verletzte_Person.svg" },
  { name: "Vermisste Person", url: "../map/svg/Personen/Vermisste_Person.svg" },
  { name: "Verschüttete Person", url: "../map/svg/Personen/Verschüttete_Person.svg" },
  { name: "Zu Transportierende Person", url: "../map/svg/Personen/Zu_transportierende_Person.svg" },
];

/** Auswahl für "Gefahr erstellen". */
const HAZARD_TYPES = symbolLibrary["Gefahren"]["Gefahren"];

const subCategoryContainer = document.getElementById("sub-categories");
const iconsContainer = document.getElementById("icons");
const categoryDropdown = document.getElementById("main-categories-dropdown");
const descriptionToggle = document.getElementById("toggle-marker-desc");

/** Alle gesetzten Marker, jeweils mit ihrem Leaflet-Objekt. */
let placedMarkers = [];

// ---------------------------------------------------------------------------
// Karte
// ---------------------------------------------------------------------------

const map = L.map("map", { zoomControl: false }).setView([51.1657, 10.4515], 6);
L.control.zoom({ position: "bottomright" }).addTo(map);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
  maxZoom: 19,
}).addTo(map);

/**
 * Stellt den zuletzt gezeigten Kartenausschnitt wieder her.
 * @returns {void}
 */
function restoreMapView() {
  const zoom = localStorage.getItem("mapZoom");
  const center = localStorage.getItem("mapCenter");
  if (zoom && center) map.setView(JSON.parse(center), parseInt(zoom, 10));
}

/**
 * Speichert den aktuellen Kartenausschnitt.
 * @returns {void}
 */
function saveMapView() {
  const { lat, lng } = map.getCenter();
  localStorage.setItem("mapCenter", JSON.stringify([lat, lng]));
  localStorage.setItem("mapZoom", map.getZoom());
}

// ---------------------------------------------------------------------------
// Symbolbibliothek
// ---------------------------------------------------------------------------

/**
 * Füllt die Auswahl der Kategorien und zeigt die erste an.
 * @returns {void}
 */
function renderCategories() {
  Object.keys(symbolLibrary).forEach((category) => categoryDropdown.add(new Option(category, category)));
  renderSubCategories();
}

/**
 * Zeigt die Unterkategorien der gewählten Kategorie und wählt die erste aus.
 * @returns {void}
 */
function renderSubCategories() {
  const subCategories = symbolLibrary[categoryDropdown.value];
  subCategoryContainer.innerHTML = "";
  Object.entries(subCategories).forEach(([name, symbols]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "subcategory-item btn btn-sm";
    button.textContent = name;
    button.addEventListener("click", () => {
      subCategoryContainer.querySelector(".selected")?.classList.remove("selected");
      button.classList.add("selected");
      renderSymbols(symbols);
    });
    subCategoryContainer.appendChild(button);
  });
  subCategoryContainer.firstElementChild?.click();
}

/**
 * Zeigt Symbole an, die auf die Karte gezogen werden können.
 * @param {Array<MapSymbol & {details?: string}>} symbols - Symbole, optional mit einer Zusatzzeile.
 * @param {string} [emptyText] - Hinweis bei leerer Liste.
 * @returns {void}
 */
function renderSymbols(symbols, emptyText = "Keine Treffer") {
  iconsContainer.innerHTML = symbols.length === 0 ? `<p>${emptyText}</p>` : "";
  symbols.forEach(({ details = "", ...symbol }) => {
    const item = document.createElement("div");
    item.className = "icon-item";
    item.title = symbol.name;
    item.draggable = true;
    item.innerHTML = `
      <img src="${escapeHtml(symbol.url)}" alt="">
      <div>${escapeHtml(symbol.name)}</div>
      <small>${escapeHtml(details)}</small>`;
    item.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("application/json", JSON.stringify(symbol));
      event.dataTransfer.setDragImage(item.querySelector("img"), 20, 20);
    });
    iconsContainer.appendChild(item);
  });
}

/**
 * Durchsucht alle Kategorien nach der Eingabe im Suchfeld. Ohne Eingabe
 * erscheint wieder die gewählte Kategorie.
 * @returns {void}
 */
function searchSymbols() {
  const query = document.getElementById("symbol-search").value.trim().toLowerCase();
  if (!query) {
    renderSubCategories();
    return;
  }
  const results = Object.entries(symbolLibrary).flatMap(([category, subCategories]) =>
    Object.entries(subCategories).flatMap(([subCategory, symbols]) =>
      symbols
        .filter(({ name }) => name.toLowerCase().includes(query))
        .map((symbol) => ({ ...symbol, details: `${category} / ${subCategory}` }))
    )
  );
  subCategoryContainer.innerHTML = "";
  renderSymbols(results);
}

/**
 * Zeigt alle Trupps als Symbole an.
 * @returns {void}
 */
function showTrupps() {
  const symbols = readList("trupps").map(({ name }) => ({ name, url: TRUPP_ICON, descVisible: true }));
  subCategoryContainer.innerHTML = "";
  renderSymbols(symbols, "Keine aktiven Trupps gefunden");
}

// ---------------------------------------------------------------------------
// Marker
// ---------------------------------------------------------------------------

/**
 * Speichert alle Marker.
 * @returns {void}
 */
function saveMarkers() {
  localStorage.setItem("mapMarkers", JSON.stringify(placedMarkers.map(({ data }) => data)));
}

/**
 * Erzeugt das Symbol eines Markers. Die Beschreibung erscheint nur, wenn sie
 * am Marker und in der Seitenleiste eingeschaltet ist.
 * @param {MarkerData} data - Daten des Markers.
 * @returns {L.DivIcon} Symbol.
 */
function createMarkerIcon({ iconUrl, name, descVisible }) {
  const isDescriptionVisible = descVisible !== false && descriptionToggle.checked;
  return L.divIcon({
    className: "custom-marker",
    html: `
      <img src="${escapeHtml(iconUrl)}" alt="">
      ${isDescriptionVisible ? `<span>${escapeHtml(name)}</span>` : ""}`,
    iconSize: [MARKER_SIZE, MARKER_SIZE],
    iconAnchor: [MARKER_SIZE / 2, MARKER_SIZE / 2],
  });
}

/**
 * Setzt einen Marker auf die Karte.
 * @param {MarkerData} data - Daten des Markers.
 * @returns {void}
 */
function addMarker(data) {
  const marker = L.marker([data.lat, data.lng], { icon: createMarkerIcon(data), draggable: true }).addTo(map);
  const placedMarker = { data, marker };
  placedMarkers.push(placedMarker);
  marker.on("dragend", () => {
    const { lat, lng } = marker.getLatLng();
    Object.assign(data, { lat, lng });
    saveMarkers();
  });
  marker.on("contextmenu", ({ originalEvent }) => showMarkerMenu(originalEvent, placedMarker));
}

/**
 * Liest ein auf die Karte gezogenes Symbol. Auch andere Seiten und Programme
 * können Daten ablegen, deshalb gelten nur Symbole aus dem eigenen Bestand.
 * @param {string} json - Abgelegte Daten.
 * @returns {MapSymbol|null} Symbol oder null bei fremden Daten.
 */
function parseDroppedSymbol(json) {
  try {
    const { name, url, descVisible } = JSON.parse(json);
    const isKnown = Object.values(symbolLibrary)
      .flatMap(Object.values)
      .flat()
      .some((symbol) => symbol.url === url);
    return isKnown ? { name: String(name), url, descVisible: descVisible === true } : null;
  } catch {
    return null;
  }
}

/**
 * Setzt ein Symbol als neuen Marker auf die Karte und speichert ihn.
 * @param {MapSymbol} symbol - Symbol.
 * @param {{lat: number, lng: number}} position - Position auf der Karte.
 * @returns {void}
 */
function createMarker({ name, url, descVisible = false }, { lat, lng }) {
  addMarker({ lat, lng, iconUrl: url, name, descVisible });
  saveMarkers();
}

/**
 * Ändert einen Marker und speichert ihn.
 * @param {{data: MarkerData, marker: L.Marker}} placedMarker - Marker.
 * @param {Partial<MarkerData>} changes - Neue Werte.
 * @returns {void}
 */
function updateMarker({ data, marker }, changes) {
  Object.assign(data, changes);
  marker.setIcon(createMarkerIcon(data));
  saveMarkers();
}

/**
 * Entfernt einen Marker nach Rückfrage.
 * @param {{data: MarkerData, marker: L.Marker}} placedMarker - Marker.
 * @returns {void}
 */
function deleteMarker(placedMarker) {
  if (!confirm("Marker wirklich löschen?")) return;
  placedMarker.marker.remove();
  placedMarkers = placedMarkers.filter((other) => other !== placedMarker);
  saveMarkers();
}

/**
 * Entfernt alle Marker nach Rückfrage.
 * @returns {void}
 */
function deleteAllMarkers() {
  if (!confirm("Wirklich alle Marker von der Karte löschen?")) return;
  placedMarkers.forEach(({ marker }) => marker.remove());
  placedMarkers = [];
  saveMarkers();
}

// ---------------------------------------------------------------------------
// Kontextmenüs
// ---------------------------------------------------------------------------

/**
 * Zeigt eine Auswahl von Symbolen als Kontextmenü.
 * @param {MouseEvent} event - Ereignis, das die Position bestimmt.
 * @param {string} title - Überschrift.
 * @param {MapSymbol[]} symbols - Auswahl.
 * @param {function(MapSymbol): void} onSelect - Wird mit dem gewählten Symbol aufgerufen.
 * @returns {void}
 */
function showSymbolMenu(event, title, symbols, onSelect) {
  const items = symbols.map((symbol) => ({
    icon: `<img src="${escapeHtml(symbol.url)}" alt="">`,
    label: symbol.name,
    action: () => onSelect(symbol),
  }));
  openContextMenu(event, [{ title, items }]);
}

/**
 * Zeigt das Kontextmenü eines Markers.
 * @param {MouseEvent} event - Auslösender Rechtsklick.
 * @param {{data: MarkerData, marker: L.Marker}} placedMarker - Marker.
 * @returns {void}
 */
function showMarkerMenu(event, placedMarker) {
  const { data } = placedMarker;
  const items = [
    {
      icon: "✏️",
      label: "Name ändern",
      action: () => {
        const name = prompt("Neuer Name:", data.name)?.trim();
        if (name) updateMarker(placedMarker, { name, descVisible: true });
      },
    },
    {
      icon: "🏷️",
      label: "Beschreibung ein-/ausblenden",
      action: () => updateMarker(placedMarker, { descVisible: data.descVisible === false }),
    },
  ];
  if (PERSON_TYPES.some(({ url }) => url === data.iconUrl)) {
    items.push({
      icon: "🧍",
      label: "Personen-Typ ändern",
      action: () =>
        showSymbolMenu(event, "Personen-Typ", PERSON_TYPES, ({ name, url }) =>
          updateMarker(placedMarker, { name, iconUrl: url })
        ),
    });
  }
  items.push({ icon: "🗑️", label: "Löschen", style: "danger", action: () => deleteMarker(placedMarker) });
  openContextMenu(event, [{ title: data.name, items }]);
}

/**
 * Zeigt das Kontextmenü einer freien Stelle der Karte.
 * @param {{latlng: L.LatLng, originalEvent: MouseEvent}} event - Rechtsklick auf die Karte.
 * @returns {void}
 */
function showMapMenu({ latlng, originalEvent }) {
  const createItem = (icon, label, title, symbols) => ({
    icon,
    label,
    action: () => showSymbolMenu(originalEvent, title, symbols, (symbol) => createMarker(symbol, latlng)),
  });
  openContextMenu(originalEvent, [
    {
      title: "Karte",
      items: [
        createItem("🧍", "Person erstellen", "Person", PERSON_TYPES),
        createItem("⚠️", "Gefahr erstellen", "Gefahr", HAZARD_TYPES),
      ],
    },
  ]);
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

restoreMapView();
setInterval(saveMapView, 1000);
renderCategories();
readList("mapMarkers").forEach(addMarker);

categoryDropdown.addEventListener("change", renderSubCategories);
document.getElementById("symbol-search").addEventListener("input", searchSymbols);
document.getElementById("show-trupps").addEventListener("click", showTrupps);
document.getElementById("delete-all-markers").addEventListener("click", deleteAllMarkers);
descriptionToggle.addEventListener("change", () => {
  placedMarkers.forEach(({ data, marker }) => marker.setIcon(createMarkerIcon(data)));
});

map.on("contextmenu", showMapMenu);
map.getContainer().addEventListener("dragover", (event) => event.preventDefault());
map.getContainer().addEventListener("drop", (event) => {
  event.preventDefault();
  const symbol = parseDroppedSymbol(event.dataTransfer.getData("application/json"));
  if (symbol) createMarker(symbol, map.mouseEventToLatLng(event));
});

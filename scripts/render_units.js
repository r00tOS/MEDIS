/**
 * Gemeinsame Darstellung der Trupp- und RTM-Tabelle.
 */

/** Bezeichnungen und CSS-Klassen je Tabelle. */
const UNIT_TABLES = {
  trupp: { heading: "Trupp", prefix: "trupp" },
  rtm: { heading: "RTM", prefix: "rtm" },
};

/**
 * Abschnitte der Tabelle. statusGroups bestimmt die Reihenfolge innerhalb des
 * Abschnitts, bei gleicher Gruppe steht die längste Zeit oben. Unbekannte
 * Status landen im letzten Abschnitt.
 */
const UNIT_SECTIONS = [
  { title: "Im Einsatz", statusGroups: [[11], [0], [3, 4, 7, 8], [12]], getTime: getMissionTime },
  { title: "In Pause", statusGroups: [[2], [1], [61]], getTime: getBreakTime },
  { title: "Nicht Einsatzbereit", statusGroups: [[6]], getTime: getBreakTime },
];

/** ID der Einheit, deren Statusmenü gerade offen ist. */
let openStatusMenuId = null;

/** Einsatzzeit in Minuten, ab der eine Einheit als überzogen gilt. */
let maxMissionMinutes = 45;

/**
 * Lädt die maximale Einsatzzeit. Das Eingabefeld zeigt sie an, solange dort niemand tippt.
 * @returns {void}
 */
function loadMaxMissionMinutes() {
  maxMissionMinutes = parseInt(localStorage.getItem("nextMaxEinsatzTime"), 10) || 45;
  const input = document.getElementById("maxEinsatzTime");
  if (input && input !== document.activeElement) input.value = maxMissionMinutes;
}

/**
 * Speichert die maximale Einsatzzeit aus dem Eingabefeld. Werte unter 1 werden verworfen.
 * @returns {void}
 */
function updateMaxMissionMinutes() {
  const input = document.getElementById("maxEinsatzTime");
  const minutes = parseInt(input.value, 10);
  if (minutes >= 1) {
    maxMissionMinutes = minutes;
    localStorage.setItem("nextMaxEinsatzTime", minutes);
  }
  input.value = maxMissionMinutes;
}

/**
 * Formatiert eine Dauer in ganzen Minuten.
 * @param {number} ms - Dauer in Millisekunden.
 * @returns {string} z. B. "12 Min".
 */
function formatMinutes(ms) {
  return `${Math.floor(ms / 60000)} Min`;
}

/**
 * Liefert Text und Farbe eines Statuscodes.
 * @param {number} status - Statuscode.
 * @returns {{status: number, text: string, color: string}} Statusdefinition.
 */
function getStatusOption(status) {
  return window.statusOptions.find((o) => o.status === status) || window.statusOptions[0];
}

/**
 * Erzeugt das farbige Kästchen mit dem Statuscode.
 * @param {{status: number, text: string, color: string}} option - Statusdefinition.
 * @returns {string} HTML.
 */
function renderStatusCode(option) {
  return `<span class="status-code" style="color: ${option.textColor}; background: ${option.color}; border-color: ${option.color}" title="${escapeHtml(option.text)}">${option.status}</span>`;
}

/**
 * Zeichnet die Tabelle aller Trupps oder RTMs neu.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object[]} units - Anzuzeigende Einheiten.
 * @param {Object} [options] - Darstellung.
 * @param {Function} [options.isHighlighted] - Liefert true für Einheiten mit U18-Kennzeichnung.
 * @returns {void}
 */
function renderUnitTable(type, units, { isHighlighted = () => false } = {}) {
  const container = document.getElementById("einsatzContainer");
  if (!container || !Array.isArray(units)) return;

  const { heading, prefix } = UNIT_TABLES[type];
  const scrollY = window.scrollY;
  const previousRects = getRowRects(container);
  const restoreFocus = rememberFocus(container);
  const state = readState();

  container.innerHTML = `
    <table class="${prefix}s-table units-table table table-hover">
      <thead>
        <tr><th>${heading}</th><th>Status</th><th>Einsatzort/Patient</th><th>Zeit</th></tr>
      </thead>
      <tbody id="${prefix}s-table-body"></tbody>
    </table>`;
  const tableBody = container.querySelector("tbody");

  groupUnits(units).forEach(({ title, entries }) => {
    if (entries.length === 0) return;
    tableBody.appendChild(createSectionHeader(title, entries.length, 4));
    entries.forEach(({ unit, index }) => {
      tableBody.appendChild(createUnitRow(type, unit, index, state, isHighlighted(unit)));
    });
  });

  if (openStatusMenuId) openStatusMenu(openStatusMenuId);
  restoreFocus();
  window.scrollTo(0, scrollY);
  animateRowMoves(container, previousRects);
}

/**
 * Merkt sich das fokussierte Bedienelement einer Tabelle vor dem Neuzeichnen.
 * @param {HTMLElement} container - Element mit der Tabelle.
 * @returns {function(): void} Setzt den Fokus auf das entsprechende Element der neuen Tabelle.
 */
function rememberFocus(container) {
  const focused = container.contains(document.activeElement) ? document.activeElement : null;
  const row = focused?.closest("tr[id]");
  if (!row) return () => {};
  const getControls = (element) => [...element.querySelectorAll("button, select")];
  const position = getControls(row).indexOf(focused);
  return () => {
    const newRow = document.getElementById(row.id);
    if (newRow) getControls(newRow)[position]?.focus({ preventScroll: true });
  };
}

/**
 * Ordnet Einheiten den Abschnitten zu und sortiert sie.
 * @param {Object[]} units - Alle Einheiten.
 * @returns {Array<{title: string, entries: Array<{unit: Object, index: number}>}>} Abschnitte.
 */
function groupUnits(units) {
  const now = Date.now();
  const sections = UNIT_SECTIONS.map(({ title }) => ({ title, entries: [] }));

  units.forEach((unit, index) => {
    const found = UNIT_SECTIONS.findIndex(({ statusGroups }) =>
      statusGroups.some((group) => group.includes(unit.status))
    );
    const sectionIndex = found === -1 ? UNIT_SECTIONS.length - 1 : found;
    const { statusGroups, getTime } = UNIT_SECTIONS[sectionIndex];
    sections[sectionIndex].entries.push({
      unit,
      index,
      rank: statusGroups.findIndex((group) => group.includes(unit.status)),
      time: getTime(unit, now),
    });
  });
  sections.forEach(({ entries }) => entries.sort((a, b) => a.rank - b.rank || b.time - a.time));
  return sections;
}

/**
 * Erzeugt die Zwischenüberschrift eines Tabellenabschnitts.
 * @param {string} title - Titel.
 * @param {number} count - Anzahl der Einträge.
 * @param {number} columns - Anzahl der Spalten.
 * @returns {HTMLTableRowElement} Tabellenzeile.
 */
function createSectionHeader(title, count, columns) {
  const row = document.createElement("tr");
  row.className = "section-header-row";
  row.innerHTML = `<td colspan="${columns}" class="section-header"><h3>${title} (${count})</h3></td>`;
  return row;
}

/**
 * Ermittelt die CSS-Klassen einer Zeile aus dem Status der Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @param {number} missionTime - Aktuelle Einsatzzeit in Millisekunden.
 * @returns {string[]} CSS-Klassen.
 */
function getUnitRowClasses(unit, missionTime) {
  const classes = [];
  if (unit.currentMissionStart && missionTime > maxMissionMinutes * 60000) classes.push("ueberzogen");
  if (unit.status === 61) classes.push("rueckhaltung");
  if (unit.status === 12) classes.push("spielfeldrand");
  if (unit.status === 0) classes.push("einsatz-beendet");

  if (isOnPatientMission(unit)) classes.push("patient");
  else if (MISSION_STATUSES.includes(unit.status)) classes.push("einsatz");
  else if (BREAK_STATUSES.includes(unit.status)) classes.push("pause");
  else classes.push("nicht-einsatzbereit");
  return classes;
}

/**
 * Erzeugt die Tabellenzeile einer Einheit.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @param {number} index - Position in der Liste aller Einheiten.
 * @param {{patients: Object[], trupps: Object[], rtms: Object[]}} state - Aktueller Stand.
 * @param {boolean} isHighlighted - true für die U18-Kennzeichnung.
 * @returns {HTMLTableRowElement} Tabellenzeile.
 */
function createUnitRow(type, unit, index, state, isHighlighted) {
  const { prefix } = UNIT_TABLES[type];
  const missionTime = getMissionTime(unit);
  const row = document.createElement("tr");
  row.className = [`${prefix}-row`, "unit-row", ...getUnitRowClasses(unit, missionTime)].join(" ");
  row.id = `unit-${unit.id}`;
  row.dataset.key = unit.name;
  row.dataset.unitId = unit.id;
  row.innerHTML = `
    <td class="unit-name ${prefix}-name ${isHighlighted ? "u18" : ""}">
      <strong>${escapeHtml(unit.name)}</strong>
      ${isHighlighted ? '<span class="badge-u18">U18</span>' : ""}
    </td>
    <td class="status-cell">${renderStatusMenu(unit)}</td>
    <td class="location-patient-cell">${renderMissionInfo(unit, state)}</td>
    <td class="time-cell">${renderUnitTimes(unit, missionTime)}</td>`;

  row.querySelector(".status-toggle").addEventListener("click", () => toggleStatusMenu(unit.id));
  row.querySelectorAll(".status-menu button").forEach((item) => {
    item.addEventListener("click", () => {
      closeStatusMenu();
      const update = type === "trupp" ? updateTrupp : updateRTM;
      update(index, Number(item.dataset.status));
    });
  });
  row.querySelector(".edit-btn")?.addEventListener("click", () => openLocationModal(type, unit));
  row.addEventListener("contextmenu", (event) => {
    const patientId = event.target.closest(".patient-info")?.dataset.patientId;
    showUnitContextMenu(event, type, unit, patientId);
  });
  return row;
}

/**
 * Erzeugt die Statusanzeige mit dem Menü der erlaubten Wechsel.
 * @param {Object} unit - Trupp oder RTM.
 * @returns {string} HTML.
 */
function renderStatusMenu(unit) {
  const current = getStatusOption(unit.status);
  const transitions = window.getAvailableStatusTransitions(unit.status);
  const items = transitions.map(
    (option) =>
      `<li><button type="button" data-status="${option.status}">${renderStatusCode(option)}${escapeHtml(option.text)}</button></li>`
  );
  if (items.length === 0) {
    items.push('<li class="status-menu-hint">Endet mit Entlassung oder Transport des Patienten</li>');
  }
  return `
    <div class="status-dropdown">
      <button type="button" class="status-toggle btn btn-sm btn-outline-secondary">${renderStatusCode(current)}${escapeHtml(current.text)} ▾</button>
      <ul class="status-menu">${items.join("")}</ul>
    </div>`;
}

/**
 * Erzeugt die Angaben zu Einsatzort bzw. Patienten einer Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @param {{patients: Object[], trupps: Object[], rtms: Object[]}} state - Aktueller Stand.
 * @returns {string} HTML.
 */
function renderMissionInfo(unit, state) {
  if (unit.status === 11) {
    return `
      <div class="patrol-location">
        <strong>${escapeHtml(unit.currentLocation || "kein Einsatzort")}</strong>
        <button type="button" class="edit-btn btn btn-sm btn-outline-secondary" title="Einsatzort ändern">✎</button>
      </div>`;
  }
  if (!isOnPatientMission(unit)) return "–";
  return (
    getAssignedPatientIds(unit)
      .map((patientId) => renderPatientInfo(patientId, state))
      .join("") || "–"
  );
}

/**
 * Erzeugt die Kurzinfo zu einem Patienten der Einheit.
 * @param {number|string} patientId - ID des Patienten.
 * @param {{patients: Object[], trupps: Object[], rtms: Object[]}} state - Aktueller Stand.
 * @returns {string} HTML.
 */
function renderPatientInfo(patientId, state) {
  const patient = state.patients.find((p) => isSameId(p.id, patientId));
  if (!patient) return `<div class="patient-info">Patient ${escapeHtml(patientId)} nicht gefunden</div>`;

  refreshDispositionStatus(patient, state.trupps, state.rtms);
  const details = [patient.age, patient.gender, patient.diagnosis, patient.location];
  return `
    <div class="patient-info" data-patient-id="${escapeHtml(patient.id)}">
      <strong>Patient ${escapeHtml(patient.id)}</strong>
      <small>${details.map((value) => escapeHtml(value || "–")).join(" | ")}</small>
      ${patient.suggestedResources?.length ? renderDispositionSymbols(patient) : ""}
    </div>`;
}

/**
 * Erzeugt die Zeitangaben einer Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @param {number} missionTime - Aktuelle Einsatzzeit in Millisekunden.
 * @returns {string} HTML.
 */
function renderUnitTimes(unit, missionTime) {
  const isOnMission = Boolean(unit.currentMissionStart);
  const progress = Math.min(missionTime / (maxMissionMinutes * 60000), 1);
  const progressBar = `
    <div class="progress-bar">
      <div class="progress-fill" style="width: ${Math.floor(progress * 100)}%" data-progress="${Math.floor(progress * 10)}"></div>
    </div>`;
  return `
    <div class="time-display">${formatMinutes(isOnMission ? missionTime : getBreakTime(unit))}</div>
    ${isOnMission ? progressBar : ""}
    <small>Gesamt Pause: ${formatMinutes(getTotalBreakTime(unit))}</small>`;
}

// ---------------------------------------------------------------------------
// Statusmenü
// ---------------------------------------------------------------------------

/**
 * Öffnet das Statusmenü einer Einheit oder schließt es, wenn es bereits offen ist.
 * @param {string} unitId - ID der Einheit.
 * @returns {void}
 */
function toggleStatusMenu(unitId) {
  const isOpen = openStatusMenuId === unitId;
  closeStatusMenu();
  if (!isOpen) openStatusMenu(unitId);
}

/**
 * Öffnet das Statusmenü einer Einheit neben ihrem Statusknopf.
 * @param {string} unitId - ID der Einheit.
 * @returns {void}
 */
function openStatusMenu(unitId) {
  const rows = [...document.querySelectorAll(".unit-row")];
  const row = rows.find((element) => element.dataset.unitId === unitId);
  if (!row) {
    openStatusMenuId = null;
    return;
  }
  openStatusMenuId = unitId;

  const menu = row.querySelector(".status-menu");
  const button = row.querySelector(".status-toggle").getBoundingClientRect();
  menu.classList.add("open");
  menu.style.minWidth = `${button.width}px`;
  const { width, height } = menu.getBoundingClientRect();

  // Passt das Menü nicht unter den Knopf, erscheint es darüber
  const fitsBelow = button.bottom + height + 10 <= window.innerHeight;
  const top = fitsBelow ? button.bottom + 2 : button.top - height - 2;
  menu.style.top = `${Math.max(10, top)}px`;
  menu.style.left = `${Math.max(10, Math.min(button.left, window.innerWidth - width - 10))}px`;
}

/**
 * Schließt das offene Statusmenü.
 * @returns {void}
 */
function closeStatusMenu() {
  openStatusMenuId = null;
  document.querySelectorAll(".status-menu.open").forEach((menu) => menu.classList.remove("open"));
}

document.addEventListener("click", (event) => {
  if (!event.target.closest(".status-dropdown")) closeStatusMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeStatusMenu();
});
// Klick in ein anderes iframe
window.addEventListener("blur", closeStatusMenu);

// ---------------------------------------------------------------------------
// Kontextmenü
// ---------------------------------------------------------------------------

/**
 * Zeigt das Kontextmenü einer Einheit. Betreut sie mehrere Patienten, gelten die
 * Patienten-Aktionen für den Patienten, auf den geklickt wurde.
 * @param {MouseEvent} event - Auslösender Rechtsklick.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @param {string} [clickedPatientId] - ID des angeklickten Patienten.
 * @returns {void}
 */
function showUnitContextMenu(event, type, unit, clickedPatientId) {
  const patientIds = isOnPatientMission(unit) ? getAssignedPatientIds(unit) : [];
  const patientId =
    patientIds.find((id) => isSameId(id, clickedPatientId)) ??
    (patientIds.length === 1 ? patientIds[0] : undefined);

  const groups = [];
  if (patientId !== undefined) groups.push(...createPatientMenuGroups(type, unit, patientId));
  groups.push(createUnitMenuGroup(type, unit, patientIds, patientId));
  groups.push(createUnitSettingsGroup(type, unit));
  openContextMenu(event, groups);
}

/**
 * Erzeugt die Menügruppen zu einem Patienten der Einheit.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {ContextMenuGroup[]} Menügruppen.
 */
function createPatientMenuGroups(type, unit, patientId) {
  const release = type === "trupp" ? releaseTruppFromAssignment : releaseRtmFromAssignment;
  return [
    {
      title: `Patient ${patientId}`,
      items: [
        { icon: "🚑", label: "Transport in KH", style: "primary", action: () => transportPatient(patientId) },
        { icon: "✅", label: "Entlassen", style: "success", action: () => dischargePatient(patientId) },
        { icon: "✏️", label: "Patientendaten bearbeiten", action: () => openEditModal(patientId) },
        { icon: "📝", label: "Eintrag hinzufügen", action: () => promptAddEntry(patientId) },
      ],
    },
    {
      title: "Ressourcen",
      items: [
        { icon: "👥", label: "Trupp disponieren", action: () => openTruppAssignmentModal(patientId) },
        { icon: "🚗", label: "RTM disponieren", action: () => openRtmModal(patientId) },
        {
          icon: "⚠️",
          label: `Einheit von Patient ${patientId} lösen`,
          style: "warning",
          action: () => release(unit.name, patientId),
        },
      ],
    },
  ];
}

/**
 * Erzeugt die Menügruppe zur Einheit selbst.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @param {Array<number|string>} patientIds - IDs aller Patienten der Einheit.
 * @param {number|string} [patientId] - Patient, für den das Menü bereits Aktionen enthält.
 * @returns {ContextMenuGroup} Menügruppe.
 */
function createUnitMenuGroup(type, unit, patientIds, patientId) {
  const items = [];
  if (type === "trupp" && patientIds.length > 0) {
    items.push({
      icon: "➕",
      label: "Weiteren Patienten zuordnen",
      action: () => openPatientAssignmentModal(type, unit),
    });
  }
  if (patientIds.length > 1) {
    items.push({
      icon: "🏁",
      label: "Einheit komplett aus Einsatz entlassen",
      style: "warning",
      action: () => releaseUnitCompletely(type, unit),
    });
  }
  if (![61, 1].includes(unit.status)) {
    items.push({ icon: "📋", label: "Meldung kopieren", action: () => copyToClipboard(unit.name, type) });
  }
  items.push({ icon: "📊", label: "Historie anzeigen", action: () => showUnitHistory(type, unit) });

  const isPatientOpen = patientIds.length > 1 && patientId === undefined;
  return {
    title: unit.name,
    items,
    hint: isPatientOpen ? "Für Patienten-Aktionen direkt auf den Patienten klicken" : "",
  };
}

/**
 * Erzeugt die Menügruppe zum Umbenennen und Löschen.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @returns {ContextMenuGroup} Menügruppe.
 */
function createUnitSettingsGroup(type, unit) {
  const rename = type === "trupp" ? openTruppNameChangeModal : openRTMNameChangeModal;
  const remove = type === "trupp" ? deleteTrupp : deleteRTM;
  return {
    title: "Einstellungen",
    items: [
      { icon: "🔄", label: "Name ändern", action: () => rename(unit) },
      { icon: "🗑️", label: `${UNIT_TABLES[type].heading} löschen`, style: "danger", action: () => remove(unit) },
    ],
  };
}

/**
 * Löst eine Einheit nach Rückfrage von allen ihren Patienten.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @returns {void}
 */
function releaseUnitCompletely(type, unit) {
  const patientIds = getAssignedPatientIds(unit).join(", ");
  if (!confirm(`Soll ${unit.name} wirklich von allen Patienten (${patientIds}) gelöst werden?`)) return;
  changeUnitStatus(type, unit, 0);
}

/**
 * Öffnet die Historie einer Einheit.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @returns {void}
 */
function showUnitHistory(type, unit) {
  document.body.insertAdjacentHTML("beforeend", generateHistoryModalHTML(unit, type));
}

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------

/**
 * Merkt sich die Positionen aller Zeilen.
 * @param {HTMLElement} container - Element mit der Tabelle.
 * @returns {Map<string, DOMRect>} Positionen nach Name der Einheit.
 */
function getRowRects(container) {
  const rects = new Map();
  container.querySelectorAll(".unit-row").forEach((row) => {
    rects.set(row.dataset.key, row.getBoundingClientRect());
  });
  return rects;
}

/**
 * Lässt verschobene Zeilen von ihrer alten an die neue Position gleiten.
 * @param {HTMLElement} container - Element mit der neu gezeichneten Tabelle.
 * @param {Map<string, DOMRect>} previousRects - Positionen vor dem Neuzeichnen.
 * @returns {void}
 */
function animateRowMoves(container, previousRects) {
  container.querySelectorAll(".unit-row").forEach((row) => {
    const newRect = row.getBoundingClientRect();
    const oldRect = previousRects.get(row.dataset.key);
    if (!oldRect || oldRect.top === newRect.top) return;

    row.style.transition = "none";
    row.style.transform = `translateY(${oldRect.top - newRect.top}px)`;
    requestAnimationFrame(() => {
      row.style.transition = "transform 0.4s ease";
      row.style.transform = "";
      row.addEventListener("transitionend", () => (row.style.transition = ""), { once: true });
    });
  });
}

/**
 * Blendet die Zeile einer Einheit aus und führt danach eine Aktion aus.
 * @param {string} name - Name der Einheit.
 * @param {Function} onDone - Aktion nach der Animation.
 * @returns {void}
 */
function animateRowRemoval(name, onDone) {
  const rows = [...document.querySelectorAll(".unit-row")];
  rows.find((row) => row.dataset.key === name)?.classList.add("move-out");
  setTimeout(onDone, 300); // Dauer der CSS-Transition
}

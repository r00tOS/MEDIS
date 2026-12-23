/**
 * Darstellung der Patiententabelle und der Dispositionssymbole.
 */

/** Kürzel der vorgeschlagenen Ressourcen. */
const RESOURCE_ABBREVIATIONS = {
  Trupp: "T",
  RTW: "RTW",
  RTM: "RTM",
  "UHS-Notarzt oder NEF": "NA",
  NEF: "NEF",
  "First Responder": "FR",
  "Info an ASL": "ASL",
  "Ordnungsdienst hinzuziehen": "OD",
  "Polizei hinzuziehen": "POL",
};

/** Abschnitte der Patiententabelle in Anzeigereihenfolge. */
const PATIENT_SECTIONS = [
  { title: "Aktive Patienten", statuses: ["gemeldet", "disponiert", "in Behandlung"] },
  { title: "In UHS", statuses: ["verlegt in UHS", "Behandlung in UHS"] },
  { title: "Entlassen/Transport", statuses: ["Transport in KH", "Entlassen"], isDismissed: true },
];

/** Anzahl der Spalten der Patiententabelle. */
const PATIENT_COLUMN_COUNT = 8;

/** IDs der aufgeklappten Patienten. */
const expandedPatientIds = new Set();

// ---------------------------------------------------------------------------
// Disposition
// ---------------------------------------------------------------------------

/**
 * Liefert das Kürzel einer Ressource. "Ggf. ..." wird mit einem Fragezeichen gekennzeichnet.
 * @param {string} resource - Name der Ressource.
 * @returns {string} Kürzel, z. B. "RTW" oder "POL?".
 */
function getResourceAbbreviation(resource) {
  if (resource.startsWith("Ggf. ")) {
    return `${getResourceAbbreviation(resource.replace("Ggf. ", ""))}?`;
  }
  return RESOURCE_ABBREVIATIONS[resource] || resource.substring(0, 3).toUpperCase();
}

/**
 * Ermittelt den Fahrzeugtyp eines RTMs. Fehlt er, wird er aus dem Namen abgeleitet.
 * @param {Object} rtm - RTM.
 * @returns {number|string|null} Typ, z. B. 83 für einen RTW oder "RTH".
 */
function getRTMType(rtm) {
  if (rtm.rtmType) return Number(rtm.rtmType) || rtm.rtmType;
  const typesByName = [
    [/NEF|Notarzt/i, 82],
    [/NAW/i, 81],
    [/ITW/i, 80],
    [/RTW/i, 83],
    [/RTH|Christoph/i, "RTH"],
  ];
  const match = typesByName.find(([pattern]) => pattern.test(rtm.name));
  return match ? match[1] : null;
}

/**
 * Ermittelt, welche vorgeschlagenen Ressourcen ein RTM abdeckt.
 * @param {Object} rtm - Zugewiesenes RTM.
 * @param {string[]} suggestedResources - Vorgeschlagene Ressourcen des Patienten.
 * @returns {string[]} Abgedeckte Ressourcen.
 */
function getResourcesCoveredByRTM(rtm, suggestedResources) {
  switch (getRTMType(rtm)) {
    case 80: // ITW
    case 81: // NAW
      return ["RTW", "NEF", "UHS-Notarzt oder NEF", "Ggf. UHS-Notarzt oder NEF"];
    case 82: // NEF
    case "RTH":
      // Sind NEF und Notarzt gefordert, deckt ein Fahrzeug nur das NEF ab
      return suggestedResources.includes("NEF")
        ? ["NEF"]
        : ["UHS-Notarzt oder NEF", "Ggf. UHS-Notarzt oder NEF"];
    case 83: // RTW
    case 89:
      return ["RTW"];
    default:
      return [];
  }
}

/**
 * Kennzeichnet alle vorgeschlagenen Ressourcen, die einem Patienten bereits
 * zugewiesen sind. Von Hand gesetzte Kennzeichnungen bleiben erhalten.
 * @param {Object} patient - Patient, wird verändert.
 * @param {Object[]} trupps - Alle Trupps.
 * @param {Object[]} rtms - Alle RTMs.
 * @returns {void}
 */
function updatePatientDispositionStatus(patient, trupps, rtms) {
  const resources = patient.suggestedResources;
  if (!Array.isArray(resources)) return;
  if (!patient.dispositionStatus) patient.dispositionStatus = {};

  const isAssigned = (unit) => isOnPatientMission(unit) && isAssignedToPatient(unit, patient.id);
  const assignedRTMs = rtms.filter(isAssigned);
  const covered = assignedRTMs.flatMap((rtm) => getResourcesCoveredByRTM(rtm, resources));
  if (assignedRTMs.length > 0) covered.push("RTM");
  const truppCount = trupps.filter(isAssigned).length;
  if (truppCount > 0) covered.push("Trupp");
  if (truppCount > 1) covered.push("First Responder");

  resources
    .filter((resource) => covered.includes(resource))
    .forEach((resource) => (patient.dispositionStatus[resource] = "dispatched"));
}

/**
 * Erzeugt die Symbole der vorgeschlagenen Ressourcen eines Patienten.
 * Linksklick kennzeichnet eine Ressource als disponiert, Rechtsklick als nicht benötigt.
 * @param {Object} patient - Patient.
 * @returns {string} HTML.
 */
function renderDispositionSymbols(patient) {
  const status = patient.dispositionStatus || {};
  const symbols = (patient.suggestedResources || []).map((resource) => {
    let state = "required";
    if (status[resource] === "dispatched") state = "dispatched";
    else if (status[`${resource}_ignored`]) state = "ignored";
    return `<span class="disposition-symbol ${state}" data-action="toggleDispositionStatus"
      data-patient-id="${Number(patient.id)}" data-resource="${escapeHtml(resource)}" title="${escapeHtml(resource)}">${escapeHtml(getResourceAbbreviation(resource))}</span>`;
  });
  return `<div class="disposition-symbols">${symbols.join("")}</div>`;
}

/**
 * Wechselt eine Ressource zwischen "disponiert" und "benötigt".
 * @param {number} patientId - ID des Patienten.
 * @param {string} resource - Name der Ressource.
 * @returns {void}
 */
function toggleDispositionStatus(patientId, resource) {
  const patients = readList("patients");
  const patient = patients.find((p) => isSameId(p.id, patientId));
  if (!patient) return;

  const status = patient.dispositionStatus || {};
  if (status[resource] === "dispatched") delete status[resource];
  else status[resource] = "dispatched";
  patient.dispositionStatus = status;
  writeLists({ patients });
}

/**
 * Kennzeichnet eine Ressource als nicht benötigt oder hebt das wieder auf.
 * @param {MouseEvent} event - Rechtsklick, das Kontextmenü wird unterdrückt.
 * @param {number} patientId - ID des Patienten.
 * @param {string} resource - Name der Ressource.
 * @returns {void}
 */
function toggleDispositionIgnore(event, patientId, resource) {
  event.preventDefault();
  event.stopPropagation();

  const patients = readList("patients");
  const patient = patients.find((p) => isSameId(p.id, patientId));
  if (!patient) return;

  const ignoredKey = `${resource}_ignored`;
  patient.dispositionStatus = patient.dispositionStatus || {};
  patient.dispositionStatus[ignoredKey] = !patient.dispositionStatus[ignoredKey];
  writeLists({ patients });
}

// ---------------------------------------------------------------------------
// Patiententabelle
// ---------------------------------------------------------------------------

/**
 * Zeichnet die Patiententabelle neu. Aufgeklappte Zeilen bleiben aufgeklappt.
 * Die Funktion speichert nichts, damit sie nie einen veralteten Stand zurückschreibt.
 * @param {number|string} [highlightId] - Patient, der eingeblendet und hervorgehoben wird.
 * @returns {void}
 */
function loadPatients(highlightId) {
  const container = document.getElementById("activePatients");
  if (!container) return; // Seite ohne Patiententabelle

  const state = readState();
  const scrollY = window.scrollY;
  const inputs = readDetailInputs(container);
  const restoreFocus = rememberFocus(container);

  container.innerHTML = `
    <table class="patients-table table table-hover">
      <thead>
        <tr>
          <th></th><th>ID</th><th>Status</th><th>Verdachtsdiagnose</th><th>Alter/Geschlecht</th>
          <th>Standort</th><th>Disposition</th><th>Ressourcen</th>
        </tr>
      </thead>
      <tbody id="patients-table-body"></tbody>
    </table>`;
  const tableBody = document.getElementById("patients-table-body");
  const showDismissed = localStorage.getItem("showDismissedPatients") !== "false";

  PATIENT_SECTIONS.forEach(({ title, statuses, isDismissed }) => {
    if (isDismissed && !showDismissed) return;
    const patients = state.patients
      .filter((patient) => statuses.includes(patient.status))
      .sort((a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status));
    if (patients.length === 0) return;

    tableBody.appendChild(createSectionHeader(title, patients.length, PATIENT_COLUMN_COUNT));
    patients.forEach((patient) => {
      updatePatientDispositionStatus(patient, state.trupps, state.rtms);
      tableBody.appendChild(createPatientRow(patient, state, isSameId(patient.id, highlightId)));
      tableBody.appendChild(createPatientDetailsRow(patient, state));
    });
  });

  restoreDetailInputs(inputs);
  restoreFocus();
  window.scrollTo(0, scrollY);
  if (highlightId !== undefined) {
    container.querySelector("tr.slide-in")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

/**
 * Merkt sich Eingaben und Scrollpositionen der aufgeklappten Zeilen.
 * @param {HTMLElement} container - Element mit der Tabelle.
 * @returns {Array<{id: string, trupp: string, historyScroll: number}>} Gemerkter Stand.
 */
function readDetailInputs(container) {
  return [...container.querySelectorAll(".expandable-row.open")].map((row) => ({
    id: row.id,
    trupp: row.querySelector("select").value,
    historyScroll: row.querySelector(".history-container").scrollTop,
  }));
}

/**
 * Stellt Eingaben und Scrollpositionen nach dem Neuzeichnen wieder her.
 * @param {Array<{id: string, trupp: string, historyScroll: number}>} inputs - Gemerkter Stand.
 * @returns {void}
 */
function restoreDetailInputs(inputs) {
  inputs.forEach(({ id, trupp, historyScroll }) => {
    const row = document.getElementById(id);
    if (!row) return;
    const select = row.querySelector("select");
    if ([...select.options].some((option) => option.value === trupp)) select.value = trupp;
    row.querySelector(".history-container").scrollTop = historyScroll;
  });
}

/**
 * Klappt die Details eines Patienten auf oder zu.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function toggleExpandRow(patientId) {
  const id = String(patientId);
  const isExpanded = !expandedPatientIds.has(id);
  if (isExpanded) expandedPatientIds.add(id);
  else expandedPatientIds.delete(id);

  const detailsRow = document.getElementById(`details-${id}`);
  detailsRow.classList.toggle("open", isExpanded);
  detailsRow.previousElementSibling.classList.toggle("expanded", isExpanded);

  // Der neueste Eintrag steht unten
  const history = detailsRow.querySelector(".history-container");
  if (isExpanded) history.scrollTop = history.scrollHeight;
}

/**
 * Erzeugt die Hauptzeile eines Patienten.
 * @param {Object} patient - Patient.
 * @param {{patients: Object[], trupps: Object[], rtms: Object[]}} state - Aktueller Stand.
 * @param {boolean} isHighlighted - true, um die Zeile kurz hervorzuheben.
 * @returns {HTMLTableRowElement} Tabellenzeile.
 */
function createPatientRow(patient, state, isHighlighted) {
  const row = document.createElement("tr");
  row.className = "patient-row";
  row.classList.toggle("expanded", expandedPatientIds.has(String(patient.id)));
  row.classList.toggle("slide-in", isHighlighted);
  row.dataset.id = patient.id;
  row.dataset.status = patient.status;

  const resources =
    renderResourceTags("trupp", patient.team, state.trupps) + renderResourceTags("rtm", patient.rtm, state.rtms);
  row.innerHTML = `
    <td><span class="expand-btn">▼</span></td>
    <td><strong>P${escapeHtml(patient.id)}</strong></td>
    <td><span class="status-indicator"></span>${escapeHtml(patient.status || "–")}</td>
    <td>${escapeHtml(patient.diagnosis || "–")}</td>
    <td>${escapeHtml(patient.age || "–")} / ${escapeHtml(patient.gender || "–")}</td>
    <td><span class="patient-location" title="${escapeHtml(patient.location || "")}">${escapeHtml(patient.location || "–")}</span></td>
    <td>${patient.suggestedResources?.length ? renderDispositionSymbols(patient) : "–"}</td>
    <td>${resources || "–"}</td>`;

  row.addEventListener("click", (event) => {
    if (!event.target.closest("button, a, select, .disposition-symbol")) toggleExpandRow(patient.id);
  });
  row.addEventListener("contextmenu", (event) => showPatientContextMenu(event, patient));
  return row;
}

/**
 * Erzeugt die Kennzeichnungen der zugewiesenen Trupps oder RTMs mit ihrem Status.
 * @param {string} type - "trupp" oder "rtm".
 * @param {string[]} [names] - Namen der zugewiesenen Einheiten.
 * @param {Object[]} units - Alle Einheiten dieses Typs.
 * @returns {string} HTML.
 */
function renderResourceTags(type, names, units) {
  if (!Array.isArray(names) || names.length === 0) return "";
  const tags = names.map((name) => {
    const unit = units.find((u) => u.name === name);
    const status = unit ? renderStatusCode(getStatusOption(unit.status)) : "";
    return `<span class="resource-tag ${type}-tag badge bg-body-secondary text-body">${type === "trupp" ? "T" : "R"}: ${escapeHtml(name)} ${status}</span>`;
  });
  return `<div class="resources-list">${tags.join("")}</div>`;
}

/**
 * Erzeugt die aufklappbare Zeile mit Zuweisungen, Patientendaten und Historie.
 * @param {Object} patient - Patient.
 * @param {{patients: Object[], trupps: Object[], rtms: Object[]}} state - Aktueller Stand.
 * @returns {HTMLTableRowElement} Tabellenzeile.
 */
function createPatientDetailsRow(patient, state) {
  const row = document.createElement("tr");
  row.id = `details-${patient.id}`;
  row.className = "expandable-row";
  row.classList.toggle("open", expandedPatientIds.has(String(patient.id)));
  row.innerHTML = `
    <td colspan="${PATIENT_COLUMN_COUNT}" class="expandable-content">
      <div class="patient-details">
        <div>${renderAssignmentDetails(patient, state.trupps)}</div>
        <div>${renderPatientData(patient)}</div>
        <div>${renderPatientHistory(patient)}</div>
      </div>
    </td>`;
  return row;
}

/**
 * Erzeugt den Bereich zum Zuweisen und Entfernen von Trupps und RTMs.
 * @param {Object} patient - Patient.
 * @param {Object[]} trupps - Alle Trupps.
 * @returns {string} HTML.
 */
function renderAssignmentDetails(patient, trupps) {
  const id = Number(patient.id);
  const disabled = isFinalPatient(patient) ? "disabled" : "";
  const renderAssigned = (names, removeAction, emptyText) => {
    if (!Array.isArray(names) || names.length === 0) return `<p>${emptyText}</p>`;
    return names
      .map(
        (name, index) => `
          <div class="assigned-resource">
            <span>${escapeHtml(name)}</span>
            ${disabled ? "" : `<button class="btn btn-sm btn-outline-danger" data-action="${removeAction}" data-patient-id="${id}" data-index="${index}">Entfernen</button>`}
          </div>`
      )
      .join("");
  };

  return `
    <h4>Ressourcen zuweisen</h4>
    <div class="assignment-section">
      <select class="form-select" id="teamSelect-${id}" aria-label="Trupp" ${disabled}>${renderTruppOptions(trupps, id)}</select>
      <button class="btn btn-sm btn-outline-primary" data-action="assignSelectedTrupp" data-patient-id="${id}" ${disabled}>Trupp disponieren</button>
      <button class="btn btn-sm btn-outline-primary" data-action="openRtmModal" data-patient-id="${id}" ${disabled}>RTM disponieren</button>
    </div>
    <h5>Zugewiesene Trupps</h5>
    ${renderAssigned(patient.team, "removeTrupp", "Keine Trupps zugewiesen")}
    <h5>Zugewiesene RTMs</h5>
    ${renderAssigned(patient.rtm, "removeRtm", "Keine RTMs zugewiesen")}`;
}

/**
 * Erzeugt die Tabelle mit den Patientendaten.
 * @param {Object} patient - Patient.
 * @returns {string} HTML.
 */
function renderPatientData(patient) {
  const rows = [
    ["Verdachtsdiagnose", patient.diagnosis],
    ["Alter", patient.age],
    ["Geschlecht", patient.gender],
    ["Standort", patient.location],
    ["Bemerkungen", patient.remarks],
  ];
  return `
    <h4>Patientendaten</h4>
    <table class="table table-sm">
      ${rows.map(([label, value]) => `<tr><th>${label}</th><td>${escapeHtml(value || "–")}</td></tr>`).join("")}
    </table>
    <button class="btn btn-sm btn-outline-primary" data-action="openEditModal" data-patient-id="${Number(patient.id)}">Patientendaten bearbeiten</button>`;
}

/**
 * Erzeugt die Historie eines Patienten.
 * @param {Object} patient - Patient.
 * @returns {string} HTML.
 */
function renderPatientHistory(patient) {
  const entries = getEntityHistoryHHMM(patient).map((entry) => `<li>${escapeHtml(entry)}</li>`);
  return `
    <h4>Patientenhistorie</h4>
    <div class="history-container"><ul>${entries.join("")}</ul></div>
    <button class="btn btn-sm btn-outline-primary" data-action="promptAddEntry" data-patient-id="${Number(patient.id)}">Eintrag hinzufügen</button>`;
}

/**
 * Zeigt das Kontextmenü eines Patienten.
 * @param {MouseEvent} event - Auslösender Rechtsklick.
 * @param {Object} patient - Patient.
 * @returns {void}
 */
function showPatientContextMenu(event, patient) {
  const { id } = patient;
  const isFinal = isFinalPatient(patient);
  openContextMenu(event, [
    {
      title: `Patient P${id}`,
      items: [
        ...(isFinal
          ? []
          : [
              { icon: "🚑", label: "Transport in KH", style: "primary", action: () => transportPatient(id) },
              { icon: "✅", label: "Entlassen", style: "success", action: () => dischargePatient(id) },
            ]),
        { icon: "📋", label: "Meldung kopieren", action: () => copyPatientData(id) },
        { icon: "🗑️", label: "Löschen", style: "danger", action: () => deletePatient(id) },
      ],
    },
    {
      title: "Dokumentation",
      items: [
        { icon: "✏️", label: "Patientendaten bearbeiten", action: () => openEditModal(id) },
        { icon: "📝", label: "Eintrag hinzufügen", action: () => promptAddEntry(id) },
      ],
    },
    {
      title: "Ressourcen",
      items: isFinal
        ? []
        : [
            { icon: "👥", label: "Trupp disponieren", action: () => openTruppAssignmentModal(id) },
            { icon: "🚗", label: "RTM disponieren", action: () => openRtmModal(id) },
          ],
    },
  ]);
}

// ---------------------------------------------------------------------------
// Bedienelemente
// ---------------------------------------------------------------------------

if (typeof registerClickActions === "function") {
  registerClickActions({
    toggleDispositionStatus: ({ dataset }) => toggleDispositionStatus(Number(dataset.patientId), dataset.resource),
    removeTrupp: ({ dataset }) => removeTrupp(Number(dataset.patientId), Number(dataset.index)),
    removeRtm: ({ dataset }) => removeRtm(Number(dataset.patientId), Number(dataset.index)),
    assignSelectedTrupp: ({ dataset }) =>
      assignSelectedTrupp(`teamSelect-${dataset.patientId}`, Number(dataset.patientId)),
    openRtmModal: ({ dataset }) => openRtmModal(Number(dataset.patientId)),
    openEditModal: ({ dataset }) => openEditModal(Number(dataset.patientId)),
    promptAddEntry: ({ dataset }) => promptAddEntry(Number(dataset.patientId)),
  });
}

// In der Capture-Phase, damit das Kontextmenü der Zeile nicht zusätzlich aufgeht
document.addEventListener(
  "contextmenu",
  (event) => {
    const symbol = event.target.closest(".disposition-symbol");
    if (symbol) toggleDispositionIgnore(event, Number(symbol.dataset.patientId), symbol.dataset.resource);
  },
  true
);

// Export für die Tests (Node.js)
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    getResourceAbbreviation,
    getResourcesCoveredByRTM,
    updatePatientDispositionStatus,
    toggleDispositionStatus,
    toggleDispositionIgnore,
    loadPatients,
  };
}

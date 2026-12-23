/**
 * Zentrale Verwaltung der Historie von Patienten, Trupps und RTMs.
 *
 * Jeder Eintrag wird als Objekt gespeichert. Zeitpunkt und Ereignis sind
 * getrennt, die Uhrzeit (HH:MM) entsteht erst bei der Anzeige:
 *
 *   {
 *     timestamp: 1748243069642,
 *     type: "patientDataChange",
 *     payload: { field: "age", oldValue: "81", newValue: "18" }
 *   }
 *
 * Event-Typen:
 * - "statusChange":      Status eines Patienten, Trupps oder RTMs geändert
 * - "unitStatusChange":  Status eines zugewiesenen Trupps/RTMs geändert (Eintrag beim Patienten)
 * - "patientDataChange": Patientendaten geändert
 * - "assignmentChange":  Trupp, RTM oder Patient zugewiesen bzw. entzogen
 * - "locationChange":    Einsatzort einer Streife gesetzt oder beendet
 * - "rename":            Trupp oder RTM umbenannt
 * - "remark":            freier Eintrag
 */

/** Ordnet jedem Attribut den Event-Typ zu. Unbekannte Attribute gelten als "remark". */
const attributeTypeMap = {
  status: "statusChange",
  unitStatus: "unitStatusChange",
  remark: "remark",
  age: "patientDataChange",
  gender: "patientDataChange",
  diagnosis: "patientDataChange",
  location: "patientDataChange",
  remarks: "patientDataChange",
  discharge: "patientDataChange",
  transport: "patientDataChange",
  assignedTeam: "assignmentChange",
  unassignedTeam: "assignmentChange",
  assignedRTM: "assignmentChange",
  unassignedRTM: "assignmentChange",
  assignedPatient: "assignmentChange",
  unassignedPatient: "assignmentChange",
  patrolStart: "locationChange",
  patrolEnd: "locationChange",
  rename: "rename",
};

/** Anzeigenamen der Patientenfelder. */
const historyFieldLabels = {
  age: "Alter",
  gender: "Geschlecht",
  diagnosis: "Verdachtsdiagnose",
  location: "Standort",
  remarks: "Bemerkungen",
  discharge: "Entlassen",
  transport: "Transport in KH",
};

/** Anzeigenamen der Zuweisungen. */
const historyAssignmentLabels = {
  assignedTeam: "Trupp",
  unassignedTeam: "Trupp",
  assignedRTM: "RTM",
  unassignedRTM: "RTM",
  assignedPatient: "Patient",
  unassignedPatient: "Patient",
};

/** Anzeigenamen der Einheiten. */
const historyUnitLabels = { trupp: "Trupp", rtm: "RTM" };

/**
 * Prüft, ob ein Wert als "nicht gesetzt" gilt. Die 0 ist ein gültiger Status.
 * @param {*} value - Zu prüfender Wert.
 * @returns {boolean} true bei undefined, null und leerem Text.
 */
function isEmptyHistoryValue(value) {
  return value === undefined || value === null || value === "";
}

/**
 * Fügt einem Patienten, Trupp oder RTM einen Historien-Eintrag hinzu.
 * Das Objekt wird nur verändert, gespeichert wird es vom Aufrufer.
 * @param {Object} entity - Patient, Trupp oder RTM.
 * @param {string} attribute - Geändertes Attribut, siehe attributeTypeMap.
 * @param {*} message - Neuer Wert des Attributs bzw. Text des Eintrags.
 * @param {*} [oldValue] - Bisheriger Wert. Fehlt er, wird der aktuelle Wert des
 *   Attributs verwendet, sofern er sich vom neuen unterscheidet.
 * @param {Object} [details] - Weitere Angaben, z. B. { unit: { type: "trupp", name: "Alpha" } }.
 * @returns {void}
 */
function addHistoryEvent(entity, attribute, message, oldValue, details = {}) {
  if (!entity) return;

  const type = attributeTypeMap[attribute] || "remark";
  const payload = { field: attribute, newValue: message };

  const previous = oldValue !== undefined ? oldValue : entity[attribute];
  if (!isEmptyHistoryValue(previous) && previous !== message && type !== "remark") {
    payload.oldValue = previous;
  }

  // Leere Werte nur festhalten, wenn damit etwas gelöscht wurde
  if (isEmptyHistoryValue(message) && payload.oldValue === undefined) return;

  Object.assign(payload, details);

  if (!Array.isArray(entity.history)) entity.history = [];
  entity.history.push({ timestamp: Date.now(), type, payload });
}

/**
 * Gibt einen Status lesbar aus. Zahlencodes werden um den Statustext ergänzt.
 * @param {number|string} status - Statuscode einer Einheit oder Status eines Patienten.
 * @returns {string} Zum Beispiel "8 – Transportziel erreicht" oder "in Behandlung".
 */
function formatStatus(status) {
  if (isEmptyHistoryValue(status)) return "unbekannt";
  const options = typeof window !== "undefined" ? window.statusOptions || [] : [];
  const option = options.find((o) => String(o.status) === String(status));
  return option ? `${option.status} – ${option.text}` : String(status);
}

/**
 * Benennt eine Einheit, z. B. "Trupp Alpha".
 * @param {{type: string, name: string}} unit - Einheit aus der Payload eines Eintrags.
 * @returns {string} Bezeichnung der Einheit.
 */
function formatHistoryUnit(unit) {
  return `${historyUnitLabels[unit.type] || ""} ${unit.name}`.trim();
}

/**
 * Wandelt einen Historien-Eintrag in lesbaren Text um (ohne Uhrzeit).
 * @param {Object|string} historyEvent - Historien-Eintrag. Alte Text-Einträge werden unverändert ausgegeben.
 * @returns {string} Beschreibung des Ereignisses.
 */
function formatHistoryEvent(historyEvent) {
  if (typeof historyEvent === "string") return historyEvent;

  const payload = historyEvent?.payload || {};
  const { field, newValue, oldValue, unit } = payload;

  switch (historyEvent?.type) {
    case "statusChange": {
      const source = unit ? ` (${formatHistoryUnit(unit)})` : "";
      return `Status geändert auf: ${formatStatus(newValue)}${source}`;
    }
    case "unitStatusChange":
      return `${unit ? formatHistoryUnit(unit) : "Einheit"}: Status ${formatStatus(newValue)}`;
    case "patientDataChange": {
      const label = historyFieldLabels[field] || field || "Feld";
      if (isEmptyHistoryValue(newValue)) return `${label} entfernt (vorher: ${oldValue})`;
      if (isEmptyHistoryValue(oldValue)) return `${label}: ${newValue}`;
      return `${label} geändert von ${oldValue} zu ${newValue}`;
    }
    case "assignmentChange": {
      const actions = { unassignedPatient: "abgegeben", unassignedTeam: "entzogen", unassignedRTM: "entzogen" };
      return `${historyAssignmentLabels[field] || ""} ${newValue} ${actions[field] || "zugewiesen"}`.trim();
    }
    case "locationChange":
      return field === "patrolEnd"
        ? `Streife beendet am Ort: ${newValue}`
        : `Einsatzort gesetzt: ${newValue}`;
    case "rename": {
      const label = unit ? `${formatHistoryUnit({ ...unit, name: "" })} umbenannt` : "Umbenannt";
      return `${label}: ${oldValue ?? "unbekannt"} → ${newValue}`;
    }
    default:
      return isEmptyHistoryValue(newValue) ? "Unbekanntes Ereignis" : String(newValue);
  }
}

/**
 * Liefert die Historie eines Patienten, Trupps oder RTMs als Textzeilen mit Uhrzeit.
 * @param {Object} entity - Patient, Trupp oder RTM.
 * @returns {string[]} Zeilen im Format "[HH:MM] Ereignis".
 */
function getEntityHistoryHHMM(entity) {
  return getStructuredHistory(entity).map(
    (historyEvent) => `[${formatTime(historyEvent.timestamp)}] ${formatHistoryEvent(historyEvent)}`
  );
}

/**
 * Liefert alle Statuswechsel eines Patienten für Auswertungen.
 * @param {Object} entity - Patient, Trupp oder RTM.
 * @returns {Array<{timestamp: number, status: (string|number)}>} Statuswechsel, zeitlich sortiert.
 */
function getStatusEvents(entity) {
  return getStructuredHistory(entity)
    .filter((historyEvent) => historyEvent.type === "statusChange")
    .map(({ timestamp, payload }) => ({ timestamp, status: payload.newValue }))
    .sort((a, b) => a.timestamp - b.timestamp);
}

// ---------------------------------------------------------------------------
// Einträge aus älteren Versionen
// ---------------------------------------------------------------------------

/** Textmuster alter Einträge ("HH:MM Text") und das zugehörige Attribut. */
const legacyHistoryPatterns = [
  { pattern: /^(Trupp|RTM) umbenannt: (.*) → (.*)$/, build: (m) => ({
    attribute: "rename", newValue: m[3], oldValue: m[2], unit: { type: m[1].toLowerCase() },
  }) },
  { pattern: /^Status: (.*) \(via (Trupp|RTM) (.*)\)$/, build: (m) => ({
    attribute: "status", newValue: m[1], unit: { type: m[2].toLowerCase(), name: m[3] },
  }) },
  { pattern: /^Status: (.*)$/, build: (m) => ({ attribute: "status", newValue: m[1] }) },
  { pattern: /^Alter: (.*)$/, build: (m) => ({ attribute: "age", newValue: m[1] }) },
  { pattern: /^Geschlecht: (.*)$/, build: (m) => ({ attribute: "gender", newValue: m[1] }) },
  { pattern: /^Standort: (.*)$/, build: (m) => ({ attribute: "location", newValue: m[1] }) },
  { pattern: /^Bemerkungen: (.*)$/, build: (m) => ({ attribute: "remarks", newValue: m[1] }) },
  { pattern: /^Verdachtsdiagnose: (.*)$/, build: (m) => ({ attribute: "diagnosis", newValue: m[1] }) },
  { pattern: /^Entlassen: (.*)$/, build: (m) => ({ attribute: "discharge", newValue: m[1] }) },
  { pattern: /^Transport in KH: (.*)$/, build: (m) => ({ attribute: "transport", newValue: m[1] }) },
  { pattern: /^Streife beendet am Ort: (.*)$/, build: (m) => ({ attribute: "patrolEnd", newValue: m[1] }) },
  { pattern: /^Einsatzort gesetzt: (.*)$/, build: (m) => ({ attribute: "patrolStart", newValue: m[1] }) },
  { pattern: /^(Trupp|RTM) (.*) entfernt(?: \(via .*\))?$/, build: (m) => ({
    attribute: m[1] === "RTM" ? "unassignedRTM" : "unassignedTeam", newValue: m[2],
  }) },
  { pattern: /^(Trupp|RTM) (.*) (?:disponiert|zugeordnet)$/, build: (m) => ({
    attribute: m[1] === "RTM" ? "assignedRTM" : "assignedTeam", newValue: m[2],
  }) },
];

/**
 * Prüft, ob ein Eintrag bereits das aktuelle Format hat.
 * @param {*} entry - Historien-Eintrag.
 * @returns {boolean} true, wenn Zeitstempel, Typ und Payload vorhanden sind.
 */
function isStructuredHistoryEvent(entry) {
  return Boolean(entry && typeof entry === "object" && entry.timestamp && entry.type && entry.payload);
}

/**
 * Zerlegt den Text eines alten Eintrags in Attribut und Wert.
 * @param {string} text - Text ohne Uhrzeit, z. B. "Alter: 42".
 * @returns {{type: string, payload: Object}} Typ und Payload des neuen Eintrags.
 */
function parseLegacyHistoryText(text) {
  for (const { pattern, build } of legacyHistoryPatterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const { attribute, newValue, oldValue, unit } = build(match);
    const isUnitStatus = attribute === "status" && /^\d+$/.test(newValue);
    const payload = { field: attribute, newValue: isUnitStatus ? Number(newValue) : newValue };
    if (oldValue !== undefined) payload.oldValue = oldValue;
    if (unit) payload.unit = unit;
    return { type: attributeTypeMap[attribute], payload };
  }
  return { type: "remark", payload: { field: "remark", newValue: text } };
}

/**
 * Ergänzt eine Uhrzeit "HH:MM" um das Datum eines Bezugszeitpunkts.
 * Alte Einträge enthalten kein Datum. Patienten haben mit createdAt einen
 * Startpunkt, ab dem vorwärts gezählt wird. Bei Trupps und RTMs wird vom
 * neuesten Eintrag aus rückwärts gezählt.
 * @param {number} hours - Stunde.
 * @param {number} minutes - Minute.
 * @param {number} reference - Bezugszeitpunkt in Millisekunden.
 * @param {boolean} forward - true: frühestens am Bezugszeitpunkt, false: spätestens.
 * @returns {number} Zeitstempel in Millisekunden.
 */
function resolveLegacyTime(hours, minutes, reference, forward) {
  const date = new Date(reference);
  date.setHours(hours, minutes, 0, 0);
  // Alte Einträge sind auf die Minute gerundet
  if (forward && date.getTime() < reference - 60000) date.setDate(date.getDate() + 1);
  if (!forward && date.getTime() > reference) date.setDate(date.getDate() - 1);
  return date.getTime();
}

/**
 * Liefert die Historie im aktuellen Format. Alte Einträge ("HH:MM Text" und
 * { when, event }) werden umgewandelt, das Objekt selbst bleibt unverändert.
 * @param {Object} entity - Patient, Trupp oder RTM.
 * @returns {Object[]} Einträge mit timestamp, type und payload.
 */
function getStructuredHistory(entity) {
  const history = Array.isArray(entity?.history) ? entity.history : [];
  if (history.every(isStructuredHistoryEvent)) return history;

  const forward = Boolean(entity.createdAt);
  // Der neueste Eintrag einer Einheit kann jünger sein als ihr letzter Statuswechsel,
  // z. B. nach einer Umbenennung. Gesucht wird er in den 24 Stunden danach.
  const latest = (Number(entity.lastStatusChange) || Date.now()) + 24 * 60 * 60000 - 60000;
  let reference = Number(entity.createdAt) || Math.min(latest, Date.now());

  const convert = (entry) => {
    if (isStructuredHistoryEvent(entry)) {
      reference = entry.timestamp;
      return entry;
    }
    if (entry && typeof entry === "object" && entry.when) {
      reference = entry.when;
      return {
        timestamp: entry.when,
        type: "statusChange",
        payload: { field: "status", newValue: entry.event },
      };
    }
    const text = typeof entry === "string" ? entry : JSON.stringify(entry);
    const match = text.match(/^(\d{1,2}):(\d{2})(?:\s?(AM|PM))?\s+([\s\S]*)$/i);
    if (!match) return { timestamp: reference, ...parseLegacyHistoryText(text) };

    let hours = Number(match[1]) % 24;
    if (match[3]) hours = (hours % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
    reference = resolveLegacyTime(hours, Number(match[2]), reference, forward);
    return { timestamp: reference, ...parseLegacyHistoryText(match[4]) };
  };

  if (forward) return history.map(convert);
  return history.slice().reverse().map(convert).reverse();
}

/**
 * Wandelt alte Einträge dauerhaft in das aktuelle Format um.
 * @param {Object} entity - Patient, Trupp oder RTM.
 * @returns {boolean} true, wenn etwas umgewandelt wurde.
 */
function migrateHistory(entity) {
  const history = getStructuredHistory(entity);
  if (history === entity.history || history.length === 0) return false;
  entity.history = history;
  return true;
}

// ---------------------------------------------------------------------------
// Anzeige
// ---------------------------------------------------------------------------

/**
 * Erzeugt eine Liste für das Historien-Modal.
 * @param {string[]} items - Fertige HTML-Einträge.
 * @param {string} emptyText - Hinweis, wenn keine Einträge vorhanden sind.
 * @returns {string} HTML der Liste.
 */
function renderHistoryList(items, emptyText) {
  return `<div class="history-list">${
    items.length ? items.join("") : `<em>${emptyText}</em>`
  }</div>`;
}

/**
 * Erzeugt das HTML des Historien-Modals eines Trupps oder RTMs.
 * @param {Object} entity - Trupp oder RTM.
 * @param {string} entityType - "trupp" oder "rtm".
 * @returns {string} HTML des Modals.
 */
function generateHistoryModalHTML(entity, entityType) {
  const locations = (entity.locationHistory || []).map(
    (h) => `<div class="history-item history-item-location">
        <strong>${escapeHtml(h.location)}</strong><br>
        <small>${formatTime(h.start)} - ${formatTime(h.end)}</small>
      </div>`
  );
  const patients = (entity.patientHistory || []).map(
    (h) => `<div class="history-item history-item-patient">
        <strong>Patient ${escapeHtml(h.patientId)}</strong><br>
        <small>${formatTime(h.start)} - ${formatTime(h.end)}</small>
      </div>`
  );
  const events = getEntityHistoryHHMM(entity).map(
    (entry) => `<div class="history-item">${escapeHtml(entry)}</div>`
  );

  return `
    <div id="${entityType}HistoryModal" class="modal" style="display: flex">
      <div class="modal-content history-modal">
        <button type="button" class="btn-close" aria-label="Schließen" data-action="closeHistoryModal"></button>
        <h2>Historie: ${escapeHtml(entity.name)}</h2>
        <h3>Einsatzorte:</h3>
        ${renderHistoryList(locations, "Keine Einsatzorte erfasst")}
        <h3>Patientennummern:</h3>
        ${renderHistoryList(patients, "Keine Patienten erfasst")}
        <h3>Status-Historie:</h3>
        ${renderHistoryList(events, "Keine Status-Änderungen erfasst")}
        <div class="modal-actions">
          <button type="button" class="btn btn-outline-secondary" data-action="closeHistoryModal">Schließen</button>
        </div>
      </div>
    </div>
  `;
}

if (typeof registerClickActions === "function") {
  registerClickActions({ closeHistoryModal: (button) => button.closest(".modal").remove() });
}

// Export für die Tests (Node.js)
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    addHistoryEvent,
    formatHistoryEvent,
    formatStatus,
    getEntityHistoryHHMM,
    getStatusEvents,
    getStructuredHistory,
    migrateHistory,
    generateHistoryModalHTML,
  };
}

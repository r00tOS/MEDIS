/**
 * Übersichts-Dashboard: Zähler, Trupps, RTMs und aktuelle Patienten.
 */

/** Patientenstatus, in denen der Standort noch von Bedeutung ist. */
const LOCATION_RELEVANT_STATUSES = ["gemeldet", "disponiert", "in Behandlung"];

/**
 * Schreibt Tabellenzeilen oder den Hinweis "Keine Daten".
 * @param {string} bodyId - ID des tbody-Elements.
 * @param {string[]} rows - HTML der Zeilen.
 * @param {number} columns - Anzahl der Spalten.
 * @returns {void}
 */
function renderTableRows(bodyId, rows, columns) {
  document.getElementById(bodyId).innerHTML =
    rows.join("") || `<tr><td colspan="${columns}">Keine Daten</td></tr>`;
}

/**
 * Erzeugt die Statuszelle einer Einheit in der Farbe des Status.
 * @param {number} status - Statuscode.
 * @returns {string} HTML.
 */
function renderStatusCell(status) {
  const option = window.statusOptions.find((o) => o.status === status);
  const text = option ? `${status} - ${option.text}` : `Status ${status}`;
  const style = option ? `--bs-table-color: ${option.textColor}; background-color: ${option.color}` : "";
  return `<td class="status-cell" style="${style}">${escapeHtml(text)}</td>`;
}

/**
 * Erzeugt die Angabe zu Patienten oder Einsatzort einer Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @returns {string} HTML.
 */
function renderAssignment(unit) {
  if (unit.status === 11 && unit.currentLocation) {
    return `<span title="Einsatzort">🚩 ${escapeHtml(unit.currentLocation)}</span>`;
  }
  const patientIds = isOnPatientMission(unit) ? getAssignedPatientIds(unit) : [];
  return patientIds.map((id) => `P${escapeHtml(id)}`).join(", ") || "–";
}

/**
 * Formatiert eine Dauer in Minuten und Sekunden.
 * @param {number} ms - Dauer in Millisekunden.
 * @returns {string} z. B. "3:05 Min".
 */
function formatDuration(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} Min`;
}

/**
 * Erzeugt die Ausrückezeit eines Trupps. Unterwegs läuft sie mit, danach steht
 * dort die Zeit der letzten Anfahrt.
 * @param {Object} trupp - Trupp.
 * @param {number} now - Aktueller Zeitpunkt.
 * @returns {string} HTML.
 */
function renderDispatchTime(trupp, now) {
  const dispatch = getDispatches(trupp).at(-1);
  if (!dispatch) return "–";
  const { start, end } = dispatch;
  const period = end === null ? `seit ${formatTime(start)}` : `${formatTime(start)} – ${formatTime(end)}`;
  return `
    <span class="${end === null ? "dispatch-running" : ""}">${formatDuration((end ?? now) - start)}</span>
    <small>(${period})</small>`;
}

/**
 * Berechnet die mittlere Ausrückezeit aller abgeschlossenen Anfahrten.
 * @param {Object[]} trupps - Alle Trupps.
 * @returns {string} Formatierte Dauer oder "–".
 */
function getAverageDispatchTime(trupps) {
  const durations = trupps
    .flatMap(getDispatches)
    .filter(({ end }) => end !== null)
    .map(({ start, end }) => end - start);
  if (durations.length === 0) return "–";
  return formatDuration(durations.reduce((sum, ms) => sum + ms, 0) / durations.length);
}

/**
 * Zeichnet Trupp- und RTM-Übersicht.
 * @param {Object[]} trupps - Alle Trupps.
 * @param {Object[]} rtms - Alle RTMs.
 * @returns {void}
 */
function renderUnitOverviews(trupps, rtms) {
  const now = Date.now();
  const u18Names = readList("u18Trupps");
  const byName = (a, b) => a.name.localeCompare(b.name, "de", { numeric: true });

  const truppRows = [...trupps].sort(byName).map(
    (trupp) => `
      <tr>
        <td class="trupp-name">
          ${escapeHtml(trupp.name)}
          ${u18Names.includes(trupp.name) ? '<span class="badge-u18">U18</span>' : ""}
        </td>
        ${renderStatusCell(trupp.status)}
        <td>${renderAssignment(trupp)}</td>
        <td class="dispatch-time">${renderDispatchTime(trupp, now)}</td>
      </tr>`
  );
  renderTableRows("trupp-overview", truppRows, 4);

  const rtmRows = [...rtms].sort(byName).map(
    (rtm) => `
      <tr>
        <td>${escapeHtml(rtm.name)}</td>
        ${renderStatusCell(rtm.status)}
        <td>${renderAssignment(rtm)}</td>
      </tr>`
  );
  renderTableRows("rtm-overview", rtmRows, 3);
}

/**
 * Zeichnet die Zähler.
 * @param {Object[]} patients - Alle Patienten.
 * @param {Object[]} trupps - Alle Trupps.
 * @returns {void}
 */
function renderCounters(patients, trupps) {
  const countStatus = (status) => patients.filter((p) => p.status === status).length;
  document.getElementById("count-patients").textContent = patients.filter((p) => !isFinalPatient(p)).length;
  document.getElementById("count-inUHS").textContent = countStatus("Behandlung in UHS");
  document.getElementById("count-discharged").textContent = countStatus("Entlassen");
  document.getElementById("count-transport").textContent = countStatus("Transport in KH");
  document.getElementById("average-dispatch-time").textContent = getAverageDispatchTime(trupps);
}

/**
 * Zeichnet die Tabelle der aktuellen Patienten.
 * @param {Object[]} patients - Alle Patienten.
 * @returns {void}
 */
function renderPatientOverview(patients) {
  const renderNames = (names) => (Array.isArray(names) && names.map(escapeHtml).join("<br>")) || "–";
  const rows = patients
    .filter((patient) => !isFinalPatient(patient))
    .sort((a, b) => a.id - b.id)
    .map((patient) => {
      const showLocation = LOCATION_RELEVANT_STATUSES.includes(patient.status);
      return `
        <tr class="patient-row" data-status="${escapeHtml(patient.status)}">
          <td>${escapeHtml(patient.id)}</td>
          <td>${escapeHtml(patient.status)}</td>
          <td>${renderNames(patient.team)}</td>
          <td>${renderNames(patient.rtm)}</td>
          <td>${escapeHtml(patient.age || "–")}</td>
          <td>${escapeHtml(patient.gender || "–")}</td>
          <td>${escapeHtml(patient.diagnosis || "–")}</td>
          <td>${showLocation ? escapeHtml(patient.location || "–") : ""}</td>
        </tr>`;
    });
  renderTableRows("patient-list", rows, 8);
}

/**
 * Zeichnet das gesamte Dashboard mit dem gespeicherten Stand.
 * @returns {void}
 */
function renderDashboard() {
  const { patients, trupps, rtms } = readState();
  renderCounters(patients, trupps);
  renderUnitOverviews(trupps, rtms);
  renderPatientOverview(patients);
}

document.addEventListener("DOMContentLoaded", renderDashboard);
window.addEventListener("storage", renderDashboard);
setInterval(renderDashboard, 10000); // Laufende Ausrückezeiten aktualisieren

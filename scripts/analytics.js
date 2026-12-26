/**
 * Auswertung: Zeitstrahl der Patientenstatus und Verteilung nach Ort und Diagnose.
 */

/** Farben der Patientenstatus aus main.css. */
const PATIENT_STATUS_COLORS = {
  gemeldet: "var(--patient-reported)",
  disponiert: "var(--patient-dispatched)",
  "in Behandlung": "var(--patient-treatment)",
  "verlegt in UHS": "var(--patient-uhs)",
  "Behandlung in UHS": "var(--patient-uhs)",
  Entlassen: "var(--patient-finished)",
  "Transport in KH": "var(--patient-finished)",
};

const MINUTE = 60000;
/** Abstand der Zeitmarken in Minuten. */
const TIME_MARKER_STEP = 5;
/** Der Zeitstrahl zeigt höchstens die letzten 24 Stunden. */
const MAX_TIMELINE_DURATION = 24 * 60 * MINUTE;
/** Breite der Spalte mit den Patientennummern in Pixeln. */
const TIMELINE_LABEL_WIDTH = 140;
const DEFAULT_ZOOM = 30;

/** Maßstab in Pixeln pro Minute. */
let currentZoom = DEFAULT_ZOOM;

/**
 * Erzeugt ein Element mit CSS-Klasse, optionalem Text und Stilen.
 * @param {string} className - CSS-Klasse.
 * @param {string} [text] - Textinhalt.
 * @param {Object<string, string>} [styles] - Inline-Stile.
 * @returns {HTMLElement} Neues div-Element.
 */
function createElement(className, text = "", styles = {}) {
  const element = document.createElement("div");
  element.className = className;
  element.textContent = text;
  Object.assign(element.style, styles);
  return element;
}

/**
 * Ermittelt den angezeigten Zeitraum und die Statuswechsel aller Patienten.
 * @param {Object[]} patients - Alle Patienten.
 * @param {number} now - Aktueller Zeitpunkt.
 * @returns {{start: number, end: number, rows: Array<{patient: Object, events: Object[]}>}} Daten des Zeitstrahls.
 */
function buildTimelineData(patients, now) {
  const earliest = now - MAX_TIMELINE_DURATION;
  const rows = patients
    .map((patient) => ({ patient, events: getStatusEvents(patient) }))
    .filter(({ events }) => events.length > 0)
    // Vor Beginn des Zeitraums abgeschlossene Patienten ausblenden
    .filter(({ events }) => {
      const last = events.at(-1);
      return last.timestamp >= earliest || !FINAL_PATIENT_STATUSES.includes(last.status);
    });
  const first = Math.min(now, ...rows.map(({ events }) => events[0].timestamp));
  return { start: Math.max(first, earliest), end: now, rows };
}

/**
 * Zeichnet den Zeitstrahl aller Patienten.
 * @param {Object[]} patients - Alle Patienten.
 * @returns {void}
 */
function createComparativeTimeline(patients) {
  const container = document.getElementById("comparativeTimeline");
  const previousTimeline = container.querySelector(".comparative-timeline");
  const previousLeft = previousTimeline?.scrollLeft;
  const previousTop = previousTimeline?.scrollTop;
  const previousZoom = Number(previousTimeline?.dataset.zoom);
  container.innerHTML = "";

  const { start, end, rows } = buildTimelineData(patients, Date.now());
  if (rows.length === 0) {
    container.appendChild(createElement("no-data", "Keine Patientendaten vorhanden."));
    return;
  }

  const toPixels = (timestamp) => (Math.max(0, timestamp - start) / MINUTE) * currentZoom;
  const width = toPixels(end);
  const timeline = createElement("comparative-timeline");
  const content = createElement("timeline-content", "", { width: `${width + TIMELINE_LABEL_WIDTH}px` });
  content.appendChild(createTimeAxis(start, end, toPixels));
  rows.forEach(({ patient, events }) => {
    content.appendChild(createTimelineRow(patient, events, end, toPixels));
  });
  timeline.appendChild(content);
  container.appendChild(timeline);

  // Beim automatischen Aktualisieren die Position behalten, sonst zum aktuellen Zeitpunkt springen.
  // Im verborgenen Tab lässt sich noch keine Position setzen.
  if (timeline.clientWidth === 0) return;
  timeline.dataset.zoom = currentZoom;
  timeline.scrollLeft =
    previousZoom === currentZoom ? previousLeft : Math.max(0, width - timeline.clientWidth / 2);
  timeline.scrollTop = previousTop ?? 0;
}

/**
 * Erzeugt die Zeitachse mit Marken und dem aktuellen Zeitpunkt.
 * @param {number} start - Beginn des Zeitraums.
 * @param {number} end - Aktueller Zeitpunkt.
 * @param {Function} toPixels - Rechnet einen Zeitstempel in eine Position um.
 * @returns {HTMLElement} Element der Zeitachse.
 */
function createTimeAxis(start, end, toPixels) {
  const axis = createElement("time-axis", "", {
    marginLeft: `${TIMELINE_LABEL_WIDTH}px`,
    width: `${toPixels(end)}px`,
  });
  const step = TIME_MARKER_STEP * MINUTE;
  for (let time = Math.ceil(start / step) * step; time <= end; time += step) {
    const left = `${toPixels(time)}px`;
    axis.appendChild(createElement("time-marker", formatTime(time), { left }));
    axis.appendChild(createElement("time-grid-line", "", { left }));
  }
  const left = `${toPixels(end)}px`;
  axis.appendChild(createElement("time-marker now", `${formatTime(end)} (Jetzt)`, { left }));
  axis.appendChild(createElement("time-grid-line now", "", { left }));
  return axis;
}

/**
 * Erzeugt die Zeile eines Patienten mit seinen Statuswechseln.
 * @param {Object} patient - Patient.
 * @param {Array<{timestamp: number, status: string}>} events - Statuswechsel.
 * @param {number} end - Aktueller Zeitpunkt.
 * @param {Function} toPixels - Rechnet einen Zeitstempel in eine Position um.
 * @returns {HTMLElement} Element der Zeile.
 */
function createTimelineRow(patient, events, end, toPixels) {
  const row = createElement("timeline-row");
  row.appendChild(createElement("patient-label", `Patient ${patient.id}`));
  const track = createElement("patient-timeline", "", { width: `${toPixels(end)}px` });

  events.forEach((event, index) => {
    const color = PATIENT_STATUS_COLORS[event.status] || "var(--state-inactive)";
    const left = toPixels(event.timestamp);
    const point = createElement("status-point", "", { left: `${left}px`, backgroundColor: color });
    point.appendChild(createElement("status-tooltip", `${formatTime(event.timestamp)}: ${event.status}`));
    track.appendChild(point);

    // Der letzte Status läuft bis jetzt, außer der Patient ist abgeschlossen
    const isLast = index === events.length - 1;
    if (isLast && FINAL_PATIENT_STATUSES.includes(event.status)) return;
    const next = toPixels(isLast ? end : events[index + 1].timestamp);
    track.appendChild(
      createElement(`status-line${isLast ? " running" : ""}`, "", {
        left: `${left}px`,
        width: `${next - left}px`,
        backgroundColor: color,
      })
    );
  });

  row.appendChild(track);
  return row;
}

/**
 * Zeichnet die Legende der Statusfarben.
 * @returns {void}
 */
function createLegend() {
  const legend = document.getElementById("legend");
  legend.innerHTML = "";
  Object.entries(PATIENT_STATUS_COLORS).forEach(([status, color]) => {
    const item = createElement("legend-item");
    item.appendChild(createElement("legend-dot", "", { backgroundColor: color }));
    item.appendChild(createElement("", status));
    legend.appendChild(item);
  });
}

/**
 * Zeichnet die Verteilung der Patienten nach einem Merkmal.
 * @param {string} containerId - ID des Zielelements.
 * @param {string[]} values - Wert des Merkmals je Patient.
 * @returns {void}
 */
function createDistribution(containerId, values) {
  const container = document.getElementById(containerId);
  const counts = {};
  values.forEach((value) => (counts[value] = (counts[value] || 0) + 1));

  const items = Object.entries(counts)
    .sort(([, a], [, b]) => b - a)
    .map(
      ([label, count]) => `
        <div class="stat-item">
          <span class="stat-label">${escapeHtml(label)}</span>
          <span class="stat-value">${count}</span>
          <div class="stat-bar">
            <div class="stat-bar-fill" style="width: ${((count / values.length) * 100).toFixed(1)}%"></div>
          </div>
        </div>`
    );
  container.innerHTML = items.join("") || '<div class="no-data">Keine Daten verfügbar</div>';
}

/**
 * Zeichnet die gesamte Auswertung neu.
 * @returns {void}
 */
function renderTimelines() {
  const patients = readList("patients");
  createLegend();
  createComparativeTimeline(patients);
  createDistribution("locationStats", patients.map((p) => p.location || "Unbekannt"));
  createDistribution("diagnosisStats", patients.map((p) => p.diagnosis || "Keine Diagnose"));
}

/**
 * Ändert den Maßstab des Zeitstrahls.
 * @param {number} zoom - Pixel pro Minute.
 * @returns {void}
 */
function setZoom(zoom) {
  currentZoom = zoom;
  document.getElementById("zoomSlider").value = zoom;
  renderTimelines();
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("zoomSlider").addEventListener("input", (event) => {
    setZoom(Number(event.target.value));
  });
  document.getElementById("resetZoom").addEventListener("click", () => setZoom(DEFAULT_ZOOM));
  renderTimelines();
});

window.addEventListener("storage", (event) => {
  if (event.key === null || event.key === "patients") renderTimelines();
});
window.addEventListener("resize", renderTimelines); // Auch beim ersten Anzeigen des Tabs
setInterval(renderTimelines, 30000);

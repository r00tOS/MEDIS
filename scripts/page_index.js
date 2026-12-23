/**
 * Hauptseite: Kopfzeile, Tabs und Einstellungen.
 */

const settingsModal = document.getElementById("settingsModal");

/**
 * Zeigt je Trupp eine Checkbox für die U18-Hervorhebung. Änderungen gelten sofort.
 * @returns {void}
 */
function renderU18List() {
  const container = document.getElementById("settingsU18List");
  const readNames = () => JSON.parse(localStorage.getItem("u18Trupps") || "[]");
  const trupps = JSON.parse(localStorage.getItem("trupps") || "[]");
  container.innerHTML = trupps.length === 0 ? "<em>Keine Trupps vorhanden</em>" : "";

  trupps.forEach(({ name }) => {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "form-check-input";
    checkbox.checked = readNames().includes(name);
    checkbox.addEventListener("change", () => {
      const others = readNames().filter((other) => other !== name);
      localStorage.setItem("u18Trupps", JSON.stringify(checkbox.checked ? [...others, name] : others));
    });
    label.append(checkbox, ` ${name}`);
    container.appendChild(label);
  });
}

/**
 * Füllt die Einstellungen mit den gespeicherten Werten und zeigt sie an.
 * @returns {void}
 */
function openSettings() {
  document.getElementById("settingsNextPatient").value =
    parseInt(localStorage.getItem("nextPatientNumber"), 10) || 1;
  document.getElementById("settingsMaxTime").value =
    parseInt(localStorage.getItem("nextMaxEinsatzTime"), 10) || 45;
  document.getElementById("settingsPreset").value =
    localStorage.getItem("selectedPresetFile") || window.presetFiles[0];
  renderU18List();
  settingsModal.style.display = "flex";
}

/**
 * Schließt die Einstellungen ohne zu speichern.
 * @returns {void}
 */
function closeSettings() {
  settingsModal.style.display = "none";
}

/**
 * Speichert eine positive ganze Zahl und meldet die Änderung an das eigene Fenster.
 * @param {string} key - Schlüssel im localStorage.
 * @param {string} value - Eingabe. Ungültige Werte werden ignoriert.
 * @returns {void}
 */
function saveNumberSetting(key, value) {
  const number = parseInt(value, 10);
  if (!(number > 0)) return;
  localStorage.setItem(key, number);
  window.dispatchEvent(new StorageEvent("storage", { key, newValue: String(number) }));
}

/**
 * Speichert die Einstellungen und lädt die Seite neu, damit alle Tracker das Preset übernehmen.
 * @returns {void}
 */
function saveSettings() {
  saveNumberSetting("nextPatientNumber", document.getElementById("settingsNextPatient").value);
  saveNumberSetting("nextMaxEinsatzTime", document.getElementById("settingsMaxTime").value);
  localStorage.setItem("selectedPresetFile", document.getElementById("settingsPreset").value);
  closeSettings();
  location.reload();
}

/**
 * Löscht nach Rückfrage alle Einsatzdaten.
 * @returns {void}
 */
function clearAllData() {
  if (!confirm("Soll wirklich ALLES gelöscht werden?")) return;
  ["patients", "trupps", "rtms", "nextPatientNumber", "u18Trupps", "mapMarkers", "weather"].forEach(
    (key) => localStorage.removeItem(key)
  );
  localStorage.setItem("nextMaxEinsatzTime", 45);
  location.reload();
}

/**
 * Zeigt einen Tab an und blendet die anderen aus.
 * @param {HTMLElement} activeTab - Angeklickter Tab.
 * @returns {void}
 */
function showTab(activeTab) {
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab === activeTab));
  document.querySelectorAll(".tab-content").forEach((content) => {
    content.classList.toggle("active", content.id === activeTab.dataset.tab);
  });
}

/**
 * Zeigt einen Hinweis, wenn der Browser nicht unterstützt wird.
 * @returns {void}
 */
function checkBrowser() {
  const ua = navigator.userAgent;
  const isSupported = ua.includes("Edg/") || (ua.includes("Chrome") && !ua.includes("OPR"));
  if (isSupported) return;
  const warning = document.createElement("div");
  warning.className = "alert alert-warning m-2 text-center";
  warning.textContent =
    "⚠️ Dein Browser wird leider nicht offiziell unterstützt. Für volle Funktionalität bitte Chrome oder Edge verwenden.";
  document.body.prepend(warning);
}

/** Zeit ohne neue Einträge, nach der ein Einsatz als beendet gilt. */
const OLD_DATA_AGE = 24 * 60 * 60000;

/**
 * Erinnert daran, Patientendaten eines beendeten Einsatzes zu löschen. Gelöscht wird nichts von selbst.
 * @returns {void}
 */
function remindOfOldPatientData() {
  const timestamps = readList("patients").map(
    (patient) => getStructuredHistory(patient).at(-1)?.timestamp || patient.createdAt || 0
  );
  const latest = Math.max(0, ...timestamps);
  if (latest === 0 || Date.now() - latest < OLD_DATA_AGE) return;

  const reminder = document.createElement("div");
  reminder.id = "oldDataReminder";
  reminder.className = "alert alert-info alert-dismissible m-2";
  reminder.textContent =
    `Hier sind noch Patientendaten gespeichert, der letzte Eintrag ist vom ${new Date(latest).toLocaleDateString("de-DE")}. ` +
    "Ist der Einsatz beendet, bitte als PDF exportieren (📄) und danach löschen (🗑️).";
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "btn-close";
  closeButton.setAttribute("aria-label", "Schließen");
  closeButton.addEventListener("click", () => reminder.remove());
  reminder.append(closeButton);
  document.body.prepend(reminder);
}

/**
 * Aktualisiert Datum und Uhrzeit in der Kopfzeile.
 * @returns {void}
 */
function updateDateTime() {
  const now = new Date();
  const pad = (number) => String(number).padStart(2, "0");
  const weekday = now.toLocaleDateString("de-DE", { weekday: "long" });
  const date = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`;
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join(":");
  document.getElementById("currentDate").textContent = `${date}, ${weekday}`;
  document.getElementById("currentTime").textContent = time;
}

document.addEventListener("DOMContentLoaded", () => {
  window.presetFiles.forEach((file) => {
    document.getElementById("settingsPreset").add(new Option(file.replace(/\.js$/, ""), file));
  });
  document.getElementById("btnDarkmode").addEventListener("click", toggleDarkmode);
  document.getElementById("btnSettings").addEventListener("click", openSettings);
  document.getElementById("closeSettings").addEventListener("click", closeSettings);
  document.getElementById("saveSettings").addEventListener("click", saveSettings);
  // Nicht "click": Beim Markieren von Text kann die Maus erst auf dem Hintergrund losgelassen werden
  settingsModal.addEventListener("mousedown", (event) => {
    if (event.target === settingsModal) closeSettings();
  });

  document.getElementById("btnOpenDashboard").addEventListener("click", () => {
    window.open("sites/dashboard.html", "_blank", "width=1200,height=800,scrollbars=yes,resizable=yes");
  });
  document.getElementById("btnClearAll").addEventListener("click", clearAllData);
  document.getElementById("btnExportPDF").addEventListener("click", async () => {
    await exportTruppPDF();
    await exportPatientPDF();
  });
  document.getElementById("refreshPatientTracker").addEventListener("click", () => {
    const frame = document.getElementById("patientTrackerFrame");
    frame.src = frame.src; // Erneutes Setzen lädt das iframe neu
  });
  document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => showTab(tab)));

  checkBrowser();
  remindOfOldPatientData();
  updateDateTime();
  setInterval(updateDateTime, 1000);
});

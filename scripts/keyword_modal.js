/**
 * Dialog für Patientendaten und Stichwort. Er wird beim Anlegen und beim
 * Bearbeiten eines Patienten verwendet.
 *
 * Laufen die Tracker als iframe in index.html, zeigt die Hauptseite den Dialog,
 * damit er das ganze Fenster überdeckt. Tracker und Hauptseite tauschen dafür
 * zwei Nachrichten aus: "openPatientEditor" und "patientEdited". Gespeichert wird
 * immer im Tracker, denn mit file:// sieht die Hauptseite Änderungen der iframes
 * im localStorage erst verzögert.
 */

// categories.js liefert window.alarmConfig = { categories: [ … ] }
const alarmConfig = window.alarmConfig.categories;

/** ID des Patienten, der gerade bearbeitet wird. */
let editPatientId = null;
/** Fenster des Trackers, für den die Hauptseite den Dialog zeigt. null beim Dialog der eigenen Seite. */
let editRequester = null;
/** ID des Patienten, dessen Bearbeitung dieser Tracker bei der Hauptseite angefragt hat. */
let requestedPatientId = null;
/** Empfänger von Nachrichten. Mit file:// gibt es keinen Ursprung, der sich einschränken lässt. */
const MESSAGE_ORIGIN = location.protocol === "file:" ? "*" : location.origin;
/** Werte der Eingabefelder beim Öffnen. Gespeichert wird nur, was davon abweicht. */
let initialEditFields = {};
/** Index der gewählten Kategorie. */
let selectedCategory = null;
/** Index des gewählten Stichworts in der Kategorie. */
let selectedKeyword = null;

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("keywordModal")) return;
  document.body.insertAdjacentHTML("beforeend", `
<div id="keywordModal" class="modal" style="display:none">
  <div class="modal-content">
    <button type="button" class="btn-close" aria-label="Schließen" data-action="closeEditModal"></button>
    <h2 id="editModalTitle">Patient</h2>

    <div class="batch-edit-fields">
      <label for="editAge">Alter
        <input class="form-control" type="number" id="editAge" min="0" max="130" />
      </label>
      <fieldset id="editGenderFields" title="Kürzel: M, W oder D drücken">
        <legend>Geschlecht</legend>
        <div class="gender-options">
          <label><input class="form-check-input" type="radio" name="editGender" value="M" /> M</label>
          <label><input class="form-check-input" type="radio" name="editGender" value="W" /> W</label>
          <label><input class="form-check-input" type="radio" name="editGender" value="D" /> D</label>
        </div>
      </fieldset>
      <label for="editLocation">Standort
        <input class="form-control" type="text" id="editLocation" />
      </label>
      <label for="editRemarks">Bemerkung
        <input class="form-control" type="text" id="editRemarks" />
      </label>
    </div>
    <small class="privacy-hint">Bitte keine Namen oder andere Angaben eintragen, die den Patienten erkennbar machen.</small>

    <input class="form-control" type="text" id="searchInput" placeholder="Stichwort suchen…" />
    <div class="picker-lists">
      <div id="categoryList" class="list"></div>
      <div id="keywordList" class="list"></div>
      <div id="searchResults" class="list" style="display:none"></div>
    </div>
    <label id="otherDetail" for="otherInput" style="display:none">Bitte genauer beschreiben
      <input class="form-control" type="text" id="otherInput" />
    </label>

    <div class="modal-actions">
      <button type="button" class="btn btn-outline-secondary" data-action="closeEditModal">Abbrechen</button>
      <button type="button" class="btn btn-primary" data-action="confirmEdit">Bestätigen</button>
    </div>
  </div>
</div>`);

  registerClickActions({ closeEditModal, confirmEdit });
  document.getElementById("searchInput").addEventListener("input", onSearchInput);

  // Kürzel M/W/D, solange der Fokus auf dem Geschlecht liegt
  document.getElementById("editGenderFields").addEventListener("keydown", (event) => {
    const radios = [...document.querySelectorAll('input[name="editGender"]')];
    const radio = radios.find(({ value }) => value === event.key.toUpperCase());
    if (!radio) return;
    radio.checked = true;
    radio.focus(); // Sonst hält die Tabulatortaste noch einmal beim Geschlecht
    event.preventDefault();
  });
});

// Enter bestätigt, Escape schließt den Dialog
document.addEventListener("keydown", (event) => {
  const modal = document.getElementById("keywordModal");
  if (!modal || modal.style.display !== "flex") return;
  if (event.key === "Escape") closeEditModal();
  if (event.key === "Enter" && event.target.tagName !== "BUTTON") {
    event.preventDefault();
    confirmEdit();
  }
});

// ---------------------------------------------------------------------------
// Stichwortauswahl
// ---------------------------------------------------------------------------

/**
 * Blendet das Feld zur genaueren Beschreibung ein, wenn das Stichwort mit "Sonstiger" beginnt.
 * @param {string} [word] - Gewähltes Stichwort.
 * @returns {void}
 */
function toggleOtherDetail(word = "") {
  const isOther = /^sonstiger/i.test(word);
  document.getElementById("otherDetail").style.display = isOther ? "block" : "none";
  if (isOther) document.getElementById("otherInput").value = "";
}

/**
 * Zeigt entweder die Suchergebnisse oder die Listen der Kategorien und Stichworte.
 * @param {boolean} isSearching - true, wenn ein Suchbegriff eingegeben wurde.
 * @returns {void}
 */
function toggleSearchResults(isSearching) {
  document.getElementById("searchResults").style.display = isSearching ? "block" : "none";
  document.getElementById("categoryList").style.display = isSearching ? "none" : "block";
  document.getElementById("keywordList").style.display = isSearching ? "none" : "block";
}

/**
 * Erzeugt einen anklickbaren Listeneintrag.
 * @param {string} text - Text des Eintrags.
 * @param {boolean} isSelected - true, wenn der Eintrag ausgewählt ist.
 * @param {Function} onClick - Aktion beim Anklicken.
 * @returns {HTMLElement} Element des Eintrags.
 */
function createListItem(text, isSelected, onClick) {
  const item = document.createElement("div");
  item.className = isSelected ? "item selected" : "item";
  item.textContent = text;
  item.onclick = onClick;
  return item;
}

/**
 * Durchsucht alle Stichworte nach der Eingabe im Suchfeld. Eine frühere Auswahl
 * verfällt, weil sie neben den Treffern nicht mehr zu sehen ist.
 * @returns {void}
 */
function onSearchInput() {
  const term = document.getElementById("searchInput").value.trim().toLowerCase();
  selectedCategory = null;
  selectedKeyword = null;
  renderCategoryList();
  renderKeywordList();
  toggleSearchResults(term !== "");
  if (term === "") return;

  const results = document.getElementById("searchResults");
  results.innerHTML = "";
  alarmConfig.forEach((category, categoryIndex) => {
    category.keywords.forEach(({ word }, keywordIndex) => {
      if (!word.toLowerCase().includes(term)) return;
      const item = createListItem(`${category.name} ➔ ${word}`, false, () => {
        selectedCategory = categoryIndex;
        selectedKeyword = keywordIndex;
        document.getElementById("searchInput").value = word;
        toggleOtherDetail(word);
      });
      results.appendChild(item);
    });
  });
}

/**
 * Zeichnet die Liste der Kategorien.
 * @returns {void}
 */
function renderCategoryList() {
  const list = document.getElementById("categoryList");
  list.innerHTML = "";
  alarmConfig.forEach((category, index) => {
    const item = createListItem(category.name, selectedCategory === index, () => {
      selectedCategory = index;
      selectedKeyword = null;
      renderCategoryList();
      renderKeywordList();
    });
    list.appendChild(item);
  });
}

/**
 * Zeichnet die Stichworte der gewählten Kategorie.
 * @returns {void}
 */
function renderKeywordList() {
  const list = document.getElementById("keywordList");
  list.innerHTML = "";
  toggleOtherDetail();
  if (selectedCategory === null) return;

  alarmConfig[selectedCategory].keywords.forEach(({ word }, index) => {
    const item = createListItem(word, selectedKeyword === index, () => {
      selectedKeyword = index;
      renderKeywordList();
      toggleOtherDetail(word);
    });
    list.appendChild(item);
  });
}

// ---------------------------------------------------------------------------
// Dialog
// ---------------------------------------------------------------------------

/**
 * Öffnet den Dialog für einen gespeicherten Patienten.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function openEditModal(patientId) {
  const patient = readList("patients").find((p) => isSameId(p.id, patientId));
  if (!patient) return;
  if (window.parent === window) {
    showEditModal(patient);
    return;
  }
  requestedPatientId = patient.id;
  window.parent.postMessage({ type: "openPatientEditor", patient }, MESSAGE_ORIGIN);
}

/**
 * Verarbeitet Nachrichten zwischen Hauptseite und Trackern. Fremde Fenster können
 * ebenfalls Nachrichten senden, deshalb zählen Ursprung und Absender. Ein Tracker
 * übernimmt außerdem nur Änderungen an dem Patienten, den er selbst angefragt hat.
 * @param {MessageEvent} event - Nachricht.
 * @returns {void}
 */
function handleEditorMessage({ data, source, origin }) {
  if (MESSAGE_ORIGIN !== "*" && origin !== MESSAGE_ORIGIN) return;

  if (data?.type === "openPatientEditor" && Number.isInteger(data.patient?.id)) {
    const isFromTracker = [...document.querySelectorAll("iframe")].some((f) => f.contentWindow === source);
    if (!isFromTracker) return;
    showEditModal(data.patient);
    editRequester = source;
  }
  if (data?.type === "patientEdited" && source === window.parent && source !== window) {
    if (requestedPatientId === null || data.patientId !== requestedPatientId) return;
    requestedPatientId = null;
    savePatientEdit(data.patientId, data.changes);
  }
}

window.addEventListener("message", handleEditorMessage);

/**
 * Füllt den Dialog mit den Daten eines Patienten und zeigt ihn an.
 * @param {Object} patient - Patient.
 * @returns {void}
 */
function showEditModal(patient) {
  editPatientId = patient.id;
  selectedCategory = null;
  selectedKeyword = null;

  document.getElementById("editModalTitle").textContent = `Patient ${patient.id}`;
  document.getElementById("editAge").value = patient.age || "";
  document.getElementById("editLocation").value = patient.location || "";
  document.getElementById("editRemarks").value = patient.remarks || "";
  document.getElementById("searchInput").value = "";
  document.querySelectorAll('input[name="editGender"]').forEach((radio) => {
    radio.checked = radio.value === patient.gender;
  });
  toggleSearchResults(false);
  renderCategoryList();
  renderKeywordList();
  initialEditFields = readEditFields();

  document.getElementById("keywordModal").style.display = "flex";
  const ageInput = document.getElementById("editAge");
  ageInput.focus();
  ageInput.select();
}

/**
 * Schließt den Dialog ohne zu speichern.
 * @returns {void}
 */
function closeEditModal() {
  document.getElementById("keywordModal").style.display = "none";
  editPatientId = null;
  editRequester = null;
}

/**
 * Liest die Eingabefelder des Dialogs.
 * @returns {{gender: string, age: string, location: string, remarks: string}} Eingaben.
 */
function readEditFields() {
  return {
    gender: document.querySelector('input[name="editGender"]:checked')?.value || "",
    age: document.getElementById("editAge").value.trim(),
    location: document.getElementById("editLocation").value.trim(),
    remarks: document.getElementById("editRemarks").value.trim(),
  };
}

/**
 * Prüft das Eingabefeld für das Alter. Ein leeres Feld ist erlaubt.
 * @returns {boolean} true, wenn das Feld leer ist oder eine ganze Zahl von 0 bis 130 enthält.
 */
function isAgeValid() {
  const input = document.getElementById("editAge");
  if (input.validity.badInput) return false; // Der Browser meldet hier einen leeren Wert
  const age = input.value.trim();
  return age === "" || (/^\d+$/.test(age) && Number(age) <= 130);
}

/**
 * Ermittelt die Änderungen gegenüber dem Stand beim Öffnen. Felder, die niemand
 * angefasst hat, fehlen darin, damit sie keine neueren Werte überschreiben.
 * @returns {Object|null} Neue Werte des Patienten oder null, wenn eine Angabe fehlt oder ungültig ist.
 */
function readEditModal() {
  if (!isAgeValid()) {
    alert("Bitte das Alter als ganze Zahl von 0 bis 130 eingeben.");
    return null;
  }
  const changes = Object.fromEntries(
    Object.entries(readEditFields()).filter(([field, value]) => value !== initialEditFields[field])
  );
  if (selectedCategory === null || selectedKeyword === null) return changes;

  const { word, resources } = alarmConfig[selectedCategory].keywords[selectedKeyword];
  const needsDetail = document.getElementById("otherDetail").style.display === "block";
  const detail = document.getElementById("otherInput").value.trim();
  if (needsDetail && !detail) {
    alert("Bitte die Art des Notfalls genauer beschreiben.");
    return null;
  }
  changes.diagnosis = needsDetail ? `${word} – ${detail}` : word;
  changes.suggestedResources = [...resources];
  return changes;
}

/**
 * Übernimmt die Eingaben und schließt den Dialog.
 * @returns {void}
 */
function confirmEdit() {
  const changes = readEditModal();
  if (!changes) return;
  const patientId = editPatientId;
  if (editRequester) {
    editRequester.postMessage({ type: "patientEdited", patientId, changes }, MESSAGE_ORIGIN);
  } else {
    savePatientEdit(patientId, changes);
  }
  closeEditModal();
}

/**
 * Speichert die Eingaben zu einem Patienten.
 * @param {number|string} patientId - ID des Patienten.
 * @param {Object} changes - Neue Werte.
 * @returns {void}
 */
function savePatientEdit(patientId, changes) {
  if (!applyPatientChanges(patientId, changes)) alert("Der Patient wurde inzwischen gelöscht.");
}

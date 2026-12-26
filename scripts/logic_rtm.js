/**
 * Aktionen im RTM-Tracker und Dialog zum Anlegen und Umbenennen von RTMs.
 * Die gemeinsame Logik mit den Trupps steht in logic_units.js.
 */

/** Angezeigte RTMs. Gespeichert wird immer auf Basis des aktuellen Stands im localStorage. */
let rtms = readList("rtms");

/** ID des RTMs, das gerade umbenannt wird. null beim Anlegen. */
let editedRtmId = null;

/** Funkrufnamen je Präfix. Christoph und SAR haben eine freie Kennung statt der Nummern. */
const RTM_PREFIXES = {
  florian: "Florian Kiel",
  sama: "Sama Kiel",
  johannes: "Johannes Kiel",
  akkon: "Akkon Kiel",
  rotkreuz: "Rotkreuz Kiel",
  pelikan: "Pelikan Kiel",
  christoph: "Christoph",
  sar: "SAR",
};

// ---------------------------------------------------------------------------
// Dialog
// ---------------------------------------------------------------------------

/**
 * Liefert die Eingabeart des gewählten Präfixes.
 * @returns {string} "numbers" (00-00-00), "special" (Christoph/SAR) oder "free" (Sonstiges).
 */
function getRTMInputMode() {
  const prefix = document.getElementById("rtmPrefix").value;
  if (prefix === "sonstiges") return "free";
  return ["christoph", "sar"].includes(prefix) ? "special" : "numbers";
}

/**
 * Setzt alle Eingabefelder des Dialogs zurück.
 * @returns {void}
 */
function resetRTMForm() {
  editedRtmId = null;
  document.getElementById("rtmPrefix").value = "florian";
  ["rtmPart1", "rtmPart2", "rtmPart3", "rtmSpecialPart", "rtmSonstigesPart"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  handlePrefixChange();
}

/**
 * Öffnet den Dialog zum Anlegen eines RTMs.
 * @returns {void}
 */
function openRTMCreationModal() {
  document.getElementById("rtmCreationModal").style.display = "flex";
  resetRTMForm();
}

/**
 * Schließt den Dialog.
 * @returns {void}
 */
function closeRTMCreationModal() {
  document.getElementById("rtmCreationModal").style.display = "none";
  resetRTMForm();
}

/**
 * Lässt in den Nummernfeldern nur Ziffern zu.
 * @param {KeyboardEvent} event - Tastendruck.
 * @returns {boolean} false, wenn das Zeichen verworfen werden soll.
 */
function isNumberKey(event) {
  return event.key.length > 1 || /\d/.test(event.key);
}

/**
 * Begrenzt ein Nummernfeld auf zwei Stellen.
 * @param {HTMLInputElement} input - Eingabefeld.
 * @returns {void}
 */
function formatTwoDigit(input) {
  if (input.value.length > 2) input.value = input.value.substring(0, 2);
  updateRTMPreview();
}

/**
 * Setzt den Fokus auf ein Eingabefeld und markiert den Inhalt.
 * @param {string} id - ID des Eingabefelds.
 * @returns {void}
 */
function focusRTMInput(id) {
  const input = document.getElementById(id);
  input.focus();
  input.select();
}

/**
 * Springt nach zwei Ziffern oder mit Enter in das nächste Nummernfeld.
 * Enter im letzten Feld bestätigt die Eingabe.
 * @param {KeyboardEvent} event - Tastendruck.
 * @param {number} currentField - Nummer des Felds (1 bis 3).
 * @returns {void}
 */
function handleRTMTabNavigation(event, currentField) {
  const nextField = `rtmPart${currentField + 1}`;
  if (event.key === "Enter" && currentField < 3) {
    event.preventDefault();
    focusRTMInput(nextField);
  } else if (/^\d$/.test(event.key) && currentField < 3) {
    // Der Wert steht erst nach dem Tastendruck im Feld
    setTimeout(() => {
      if (event.target.value.length >= 2) focusRTMInput(nextField);
    }, 50);
  }
}

/**
 * Zeigt die zum Präfix passenden Eingabefelder.
 * @returns {void}
 */
function handlePrefixChange() {
  const mode = getRTMInputMode();
  document.getElementById("rtmStandardInput").style.display = mode === "numbers" ? "flex" : "none";
  document.getElementById("rtmSpecialInput").style.display = mode === "special" ? "block" : "none";
  document.getElementById("rtmSonstigesInput").style.display = mode === "free" ? "block" : "none";
  updateRTMPreview();

  const firstInput = { numbers: "rtmPart1", special: "rtmSpecialPart", free: "rtmSonstigesPart" };
  setTimeout(() => focusRTMInput(firstInput[mode]), 50);
}

/**
 * Setzt den Namen des RTMs aus den Eingabefeldern zusammen.
 * @param {string} [placeholder] - Text für eine fehlende freie Kennung.
 * @returns {string} Name des RTMs oder leerer Text, wenn die Kennung fehlt oder unvollständig ist.
 */
function buildRTMName(placeholder = "") {
  const mode = getRTMInputMode();
  const prefix = RTM_PREFIXES[document.getElementById("rtmPrefix").value];
  if (mode === "free") {
    return document.getElementById("rtmSonstigesPart").value.trim() || placeholder;
  }
  if (mode === "special") {
    const part = document.getElementById("rtmSpecialPart").value.trim() || placeholder;
    return part && `${prefix} ${part}`;
  }
  const parts = [1, 2, 3].map((i) => document.getElementById(`rtmPart${i}`).value);
  if (!placeholder && parts.includes("")) return "";
  return `${prefix} ${parts.map((part) => part.padStart(2, "0")).join("-")}`;
}

/**
 * Zeigt den zusammengesetzten Namen als Vorschau.
 * @returns {void}
 */
function updateRTMPreview() {
  document.getElementById("rtmPreview").textContent = buildRTMName("...");
}

/**
 * Ermittelt den Fahrzeugtyp aus der Eingabe.
 * @returns {number|string|null} Mittlere Nummer (z. B. 83 für RTW), "RTH", "SAR" oder null.
 */
function readRTMType() {
  const mode = getRTMInputMode();
  if (mode === "free") return null;
  if (mode === "special") {
    return document.getElementById("rtmPrefix").value === "christoph" ? "RTH" : "SAR";
  }
  return parseInt(document.getElementById("rtmPart2").value, 10) || 0;
}

/**
 * Legt das RTM an oder benennt es um, wenn der Dialog dafür geöffnet wurde.
 * @returns {void}
 */
function confirmRTMCreation() {
  const name = buildRTMName();
  const rtmType = readRTMType();
  const editedRTM = editedRtmId && rtms.find((rtm) => rtm.id === editedRtmId);

  if (!name) {
    alert("Bitte die Kennung vollständig eingeben");
    return;
  }
  // Namen sind eindeutig, beim Umbenennen darf der eigene Name bleiben
  if (rtms.some((rtm) => rtm.name === name && rtm !== editedRTM)) {
    alert("RTM mit diesem Namen existiert bereits");
    return;
  }

  if (editedRTM) {
    // Ein freier Name sagt nichts über den Fahrzeugtyp, er bleibt dann erhalten
    renameUnit("rtm", editedRTM, name, rtmType === null ? {} : { rtmType });
  } else {
    addRTM(name, rtmType);
  }
  closeRTMCreationModal();
}

// Enter bestätigt die Eingabe, außer beim Sprung in das nächste Nummernfeld
document.addEventListener("keydown", (event) => {
  const modal = document.getElementById("rtmCreationModal");
  if (event.key !== "Enter" || event.defaultPrevented) return;
  if (!modal || modal.style.display !== "flex" || event.target.tagName === "BUTTON") return;
  event.preventDefault();
  confirmRTMCreation();
});

// ---------------------------------------------------------------------------
// Aktionen im RTM-Tracker
// ---------------------------------------------------------------------------

/**
 * Wird aufgerufen, wenn im RTM-Tracker ein neuer Status gewählt wurde.
 * Status 3 öffnet die Patienten-Zuordnung, Status 11 die Auswahl des Einsatzorts.
 * @param {number} index - Position des RTMs in der angezeigten Liste.
 * @param {number|string} status - Neuer Statuscode.
 * @returns {void}
 */
function updateRTM(index, status) {
  const rtm = rtms[index];
  if (!rtm) {
    console.error("RTM-Index nicht gefunden:", index);
    return;
  }

  const newStatus = Number(status);
  if (newStatus === 3 && rtm.status !== 3) {
    openPatientAssignmentModal("rtm", rtm);
    return; // Der Status wechselt erst mit der Zuordnung
  }
  if (newStatus === 11) {
    openLocationModal("rtm", rtm);
    return; // Der Status wechselt erst mit dem Einsatzort
  }
  changeUnitStatus("rtm", rtm, newStatus);
}

/**
 * Legt ein neues RTM an.
 * @param {string} name - Name des RTMs, z. B. "Florian Kiel 10-83-01".
 * @param {number|string|null} [rtmType] - Fahrzeugtyp. Ohne Angabe wird die mittlere Nummer des Namens verwendet.
 * @returns {void}
 */
function addRTM(name, rtmType = null) {
  const match = name.match(/(\d{2})-(\d{2})-(\d{2})/);
  createUnit("rtm", name, { rtmType: rtmType || (match ? parseInt(match[2], 10) : null) });
  renderRTMs();
}

/**
 * Löscht ein RTM nach Rückfrage.
 * @param {Object} rtm - RTM.
 * @returns {void}
 */
function deleteRTM(rtm) {
  if (!confirm(`Willst du das RTM "${rtm.name}" wirklich löschen?`)) return;
  animateRowRemoval(rtm.name, () => removeUnit("rtm", rtm));
}

/**
 * Dialoge für Trupp-, RTM- und Patienten-Tracker: Einsatzort, Entlassung,
 * Transport sowie die Zuordnung von Trupps, RTMs und Patienten.
 */

// ---------------------------------------------------------------------------
// Einsatzort
// ---------------------------------------------------------------------------

document.body.insertAdjacentHTML("beforeend", `
<div id="einsatzortModal" class="modal" style="display:none">
  <div class="modal-content">
    <button type="button" class="btn-close" aria-label="Schließen" data-action="closeLocationModal"></button>
    <h2>Einsatzgebiet wählen</h2>
    <ul id="presetList" class="list"></ul>
    <input class="form-control" type="text" id="customEinsatzort" placeholder="Eigenen Ort eingeben…" />
    <div class="modal-actions">
      <button type="button" class="btn btn-outline-secondary" data-action="closeLocationModal">Abbrechen</button>
      <button class="btn btn-primary" id="confirmEinsatzort" data-action="confirmLocation">OK</button>
    </div>
  </div>
</div>`);

/** Einheit, für die gerade ein Einsatzort gewählt wird. */
let pendingPatrolUnit = null;

/**
 * Öffnet die Auswahl des Einsatzorts. Eine Einheit, die noch nicht auf Streife
 * ist, wechselt erst mit der Bestätigung in Status 11.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @returns {void}
 */
function openLocationModal(type, unit) {
  pendingPatrolUnit = { type, id: unit.id, name: unit.name, start: unit.status !== 11 };
  const input = document.getElementById("customEinsatzort");
  const list = document.getElementById("presetList");
  list.innerHTML = "";
  // window.missionLocations kommt aus der gewählten Preset-Datei
  (window.missionLocations || []).forEach((location) => {
    const item = document.createElement("li");
    item.className = "item";
    item.textContent = location;
    item.addEventListener("click", () => {
      list.querySelector(".selected")?.classList.remove("selected");
      item.classList.add("selected");
      input.value = location;
    });
    list.appendChild(item);
  });
  input.value = "";
  document.getElementById("einsatzortModal").style.display = "flex";
}

/**
 * Schließt die Auswahl des Einsatzorts.
 * @returns {void}
 */
function closeLocationModal() {
  document.getElementById("einsatzortModal").style.display = "none";
  pendingPatrolUnit = null;
}

/**
 * Speichert den gewählten Einsatzort und schickt die Einheit damit auf Streife.
 * @returns {void}
 */
function confirmLocation() {
  const location = document.getElementById("customEinsatzort").value.trim();
  if (!pendingPatrolUnit) return;
  if (!location) {
    alert("Bitte einen Einsatzort auswählen oder eingeben.");
    return;
  }
  const { type, name, start } = pendingPatrolUnit;
  if (!setPatrolLocation(type, pendingPatrolUnit, location, { start })) {
    alert(`${name} ist inzwischen anderweitig eingesetzt, der Einsatzort wurde nicht gespeichert.`);
  }
  closeLocationModal();
}

// ---------------------------------------------------------------------------
// Entlassung und Transport
// ---------------------------------------------------------------------------

document.body.insertAdjacentHTML("beforeend", `
<div id="dischargeModal" class="modal" style="display:none">
  <div class="modal-content">
    <button type="button" class="btn-close" aria-label="Schließen" data-action="closeDischargeModal"></button>
    <h2>Patient entlassen</h2>
    <form id="dischargeForm">
      <label><input class="form-check-input" type="radio" name="dischargeType" value="in veranstaltung entlassen" checked> in Veranstaltung entlassen</label>
      <label><input class="form-check-input" type="radio" name="dischargeType" value="begibt sich eigenständig nach hause"> begibt sich eigenständig nach Hause</label>
      <label><input class="form-check-input" type="radio" name="dischargeType" value="begibt sich eigenständig in krankenhaus"> begibt sich eigenständig ins Krankenhaus</label>
      <label><input class="form-check-input" type="radio" name="dischargeType" value="in obhut der eltern entlassen"> in Obhut der Eltern entlassen</label>
      <label><input class="form-check-input" type="radio" name="dischargeType" value="in obhut von lebenspartner*in entlassen"> in Obhut von Lebenspartner*in entlassen</label>
      <label><input class="form-check-input" type="radio" name="dischargeType" value="sonstige"> sonstige:</label>
      <input class="form-control" type="text" id="dischargeOther" placeholder="Bitte Text eingeben…">
      <div class="modal-actions">
        <button type="button" class="btn btn-outline-secondary" data-action="closeDischargeModal">Abbrechen</button>
        <button type="submit" class="btn btn-primary">OK</button>
      </div>
    </form>
  </div>
</div>
<div id="transportModal" class="modal" style="display:none">
  <div class="modal-content">
    <button type="button" class="btn-close" aria-label="Schließen" data-action="closeTransportModal"></button>
    <h2>Patient transportieren</h2>
    <form id="transportForm">
      <label><input class="form-check-input" type="radio" name="transportType" value="uksh kiel" checked> UKSH Kiel</label>
      <label><input class="form-check-input" type="radio" name="transportType" value="städtisches krankenhaus kiel"> Städtisches Krankenhaus Kiel</label>
      <label><input class="form-check-input" type="radio" name="transportType" value="lubinus klinik"> Lubinus Klinik</label>
      <label><input class="form-check-input" type="radio" name="transportType" value="sonstige"> sonstige:</label>
      <input class="form-control" type="text" id="transportOther" placeholder="Bitte Text eingeben…">
      <div class="modal-actions">
        <button type="button" class="btn btn-outline-secondary" data-action="closeTransportModal">Abbrechen</button>
        <button type="submit" class="btn btn-primary">OK</button>
      </div>
    </form>
  </div>
</div>`);

/** ID des Patienten, der gerade entlassen wird. */
let pendingDischargeId = null;
/** ID des Patienten, der gerade transportiert wird. */
let pendingTransportId = null;

/**
 * Öffnet den Dialog zur Entlassung.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function dischargePatient(patientId) {
  pendingDischargeId = patientId;
  document.getElementById("dischargeForm").reset();
  document.getElementById("dischargeModal").style.display = "flex";
}

/**
 * Öffnet den Dialog zum Transport in ein Krankenhaus.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function transportPatient(patientId) {
  pendingTransportId = patientId;
  document.getElementById("transportForm").reset();
  document.getElementById("transportModal").style.display = "flex";
}

/**
 * Schließt den Dialog zur Entlassung.
 * @returns {void}
 */
function closeDischargeModal() {
  document.getElementById("dischargeModal").style.display = "none";
  pendingDischargeId = null;
}

/**
 * Schließt den Dialog zum Transport.
 * @returns {void}
 */
function closeTransportModal() {
  document.getElementById("transportModal").style.display = "none";
  pendingTransportId = null;
}

/**
 * Liest die gewählte Option eines Dialogs, bei "sonstige" den eingegebenen Text.
 * @param {string} radioName - Name der Radio-Buttons.
 * @param {string} otherInputId - ID des Textfelds für "sonstige".
 * @returns {string|null} Gewählter Text oder null, wenn die Eingabe fehlt.
 */
function readSelectedOption(radioName, otherInputId) {
  const selected = document.querySelector(`input[name="${radioName}"]:checked`).value;
  if (selected !== "sonstige") return selected;
  return document.getElementById(otherInputId).value.trim() || null;
}

/**
 * Schließt einen Patienten mit der gewählten Option ab und gibt seine Einheiten frei.
 * @param {number|string} patientId - ID des Patienten.
 * @param {string} status - "Entlassen" oder "Transport in KH".
 * @param {string|null} target - Entlassungsart bzw. Zielklinik.
 * @returns {boolean} false, wenn die Eingabe noch fehlt.
 */
function finishPatient(patientId, status, target) {
  if (!target) {
    alert("Bitte einen Text eingeben");
    return false;
  }
  if (!closePatient(patientId, status, target)) alert("Patient nicht gefunden!");
  if (typeof loadPatients === "function") loadPatients(patientId);
  return true;
}

/**
 * Bestätigt die Entlassung.
 * @returns {void}
 */
function confirmDischarge() {
  const target = readSelectedOption("dischargeType", "dischargeOther");
  if (finishPatient(pendingDischargeId, "Entlassen", target)) closeDischargeModal();
}

/**
 * Bestätigt den Transport in ein Krankenhaus.
 * @returns {void}
 */
function confirmTransport() {
  const target = readSelectedOption("transportType", "transportOther");
  if (finishPatient(pendingTransportId, "Transport in KH", target)) closeTransportModal();
}

// ---------------------------------------------------------------------------
// Patienten einer Einheit zuordnen
// ---------------------------------------------------------------------------

document.body.insertAdjacentHTML("beforeend", `
<div id="patientAssignmentModal" class="modal" style="display:none">
  <div class="modal-content">
    <button type="button" class="btn-close" aria-label="Schließen" data-action="closePatientAssignmentModal"></button>
    <h2>Patient-Zuordnung</h2>
    <p id="patientAssignmentText"></p>
    <label><input class="form-check-input" type="radio" name="assignmentType" value="new" checked> Neuen Patienten erstellen</label>
    <label><input class="form-check-input" type="radio" name="assignmentType" value="existing"> Bestehenden Patienten zuordnen</label>
    <div id="existingPatientSelection" style="display: none;">
      <p>Patienten auswählen:</p>
      <div id="existingPatientList" class="checkbox-list"></div>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn btn-outline-secondary" data-action="closePatientAssignmentModal">Abbrechen</button>
      <button class="btn btn-primary" data-action="confirmPatientAssignment">Bestätigen</button>
    </div>
  </div>
</div>`);

/** Einheit, der gerade Patienten zugeordnet werden. */
let pendingAssignmentUnit = null;

document.addEventListener("change", (e) => {
  if (e.target.name === "assignmentType") {
    showExistingPatients(e.target.value === "existing");
  }
  if (e.target.name === "rtmType") {
    showInternalRtms(e.target.value === "internal");
  }
});

/**
 * Öffnet die Zuordnung von Patienten zu einer Einheit.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @returns {void}
 */
function openPatientAssignmentModal(type, unit) {
  pendingAssignmentUnit = { type, id: unit.id, name: unit.name };
  const patientIds = isOnPatientMission(unit) ? getAssignedPatientIds(unit) : [];
  document.getElementById("patientAssignmentText").textContent = patientIds.length
    ? `${unit.name} betreut bereits Patient ${patientIds.join(", ")}. Welcher Patient soll zusätzlich zugeordnet werden?`
    : `Soll für ${unit.name} ein neuer Patient erstellt oder ein bestehender Patient zugeordnet werden?`;
  document.querySelector('input[name="assignmentType"][value="new"]').checked = true;
  showExistingPatients(false);
  document.getElementById("patientAssignmentModal").style.display = "flex";
}

/**
 * Schließt die Zuordnung von Patienten.
 * @returns {void}
 */
function closePatientAssignmentModal() {
  document.getElementById("patientAssignmentModal").style.display = "none";
  pendingAssignmentUnit = null;
}

/**
 * Blendet die Liste der bestehenden Patienten ein oder aus.
 * @param {boolean} isVisible - true zum Einblenden.
 * @returns {void}
 */
function showExistingPatients(isVisible) {
  document.getElementById("existingPatientSelection").style.display = isVisible ? "block" : "none";
  if (isVisible) populateExistingPatients();
}

/**
 * Füllt die Liste mit allen aktiven Patienten, die der Einheit noch nicht zugeordnet sind.
 * @returns {void}
 */
function populateExistingPatients() {
  const { type, name } = pendingAssignmentUnit;
  const { patientField } = UNIT_TYPES[type];
  const inputType = type === "trupp" ? "checkbox" : "radio"; // Nur Trupps betreuen mehrere Patienten
  const patients = readList("patients").filter(
    (p) => !isFinalPatient(p) && !(p[patientField] || []).includes(name)
  );

  document.getElementById("existingPatientList").innerHTML = patients.length
    ? patients
        .map((p) => {
          const units = [...(p.team || []), ...(p.rtm || [])].join(", ") || "–";
          const text = `Patient ${p.id} - ${units} - ${p.diagnosis || "–"} - ${p.location || "–"}`;
          return `<label><input class="form-check-input" type="${inputType}" name="existingPatient" value="${escapeHtml(p.id)}"> ${escapeHtml(text)}</label>`;
        })
        .join("")
    : "<em>Keine weiteren aktiven Patienten</em>";
}

/**
 * Ermittelt den Standort für einen neuen Patienten der Einheit: den aktuellen
 * Einsatzort, an einer Einsatzstelle den Standort des bereits betreuten
 * Patienten, sonst den letzten Einsatzort.
 * @param {Object} unit - Trupp oder RTM.
 * @returns {string} Standort oder leerer Text.
 */
function suggestPatientLocation(unit) {
  if (unit.currentLocation) return unit.currentLocation;
  if ([3, 4].includes(unit.status)) {
    const patientId = getAssignedPatientIds(unit).at(-1);
    const patient = readList("patients").find((p) => isSameId(p.id, patientId));
    if (patient?.location) return patient.location;
  }
  return unit.locationHistory?.at(-1)?.location || "";
}

/**
 * Weist einem Patienten Einheiten zu und meldet, welche nicht mehr verfügbar sind.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Array<{id?: string, name: string}>} units - Einheiten.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function assignUnits(type, units, patientId) {
  const failed = units.filter((unit) => !assignUnitToPatient(type, unit, patientId));
  if (failed.length === 0) return;
  const names = failed.map(({ name }) => name).join(", ");
  alert(`${names} konnte Patient ${patientId} nicht zugeordnet werden. Bitte die Tabelle prüfen.`);
}

/**
 * Bestätigt die Zuordnung. Neue Patienten werden angelegt und zur Bearbeitung geöffnet.
 * @returns {void}
 */
function confirmPatientAssignment() {
  const { type } = pendingAssignmentUnit;
  const unit = findUnit(readList(UNIT_TYPES[type].storageKey), pendingAssignmentUnit);
  const assignmentType = document.querySelector('input[name="assignmentType"]:checked').value;

  if (!unit) {
    alert("Die Einheit wurde inzwischen gelöscht.");
  } else if (assignmentType === "new") {
    const patientId = newPatient({ location: suggestPatientLocation(unit) });
    assignUnits(type, [unit], patientId);
    openEditModal(patientId);
  } else {
    const selected = [...document.querySelectorAll('input[name="existingPatient"]:checked')];
    if (selected.length === 0) {
      alert("Bitte mindestens einen Patienten auswählen.");
      return;
    }
    selected.forEach((checkbox) => assignUnits(type, [unit], checkbox.value));
  }
  closePatientAssignmentModal();
}

// ---------------------------------------------------------------------------
// RTM einem Patienten zuordnen
// ---------------------------------------------------------------------------

document.body.insertAdjacentHTML("beforeend", `
<div id="rtmModal" class="modal" style="display:none">
  <div class="modal-content">
    <button type="button" class="btn-close" aria-label="Schließen" data-action="closeRtmModal"></button>
    <h2>RTM disponieren</h2>
    <label><input class="form-check-input" type="radio" name="rtmType" value="internal" checked> Sanitätsdienst-RTM</label>
    <label><input class="form-check-input" type="radio" name="rtmType" value="external"> Externes RTM</label>
    <div id="internalRtmSelection">
      <p>Verfügbare RTMs auswählen:</p>
      <div id="internalRtmList" class="checkbox-list"></div>
    </div>
    <div id="externalRtmSelection" style="display: none;">
      <p>Externe RTMs auswählen:</p>
      <div class="checkbox-list">
        <label><input class="form-check-input" type="checkbox" name="externalRtm" value="RTW|83"> RTW</label>
        <label><input class="form-check-input" type="checkbox" name="externalRtm" value="KTW|85"> KTW</label>
        <label><input class="form-check-input" type="checkbox" name="externalRtm" value="NEF|82"> NEF</label>
        <label><input class="form-check-input" type="checkbox" name="externalRtm" value="NAW|81"> NAW</label>
        <label><input class="form-check-input" type="checkbox" name="externalRtm" value="ITW|80"> ITW</label>
        <label><input class="form-check-input" type="checkbox" name="externalRtm" value="RTH|RTH"> RTH</label>
      </div>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn btn-outline-secondary" data-action="closeRtmModal">Abbrechen</button>
      <button class="btn btn-primary" data-action="confirmRtmAssignment">Bestätigen</button>
    </div>
  </div>
</div>`);

/** ID des Patienten, dem gerade ein RTM zugeordnet wird. */
let pendingRtmPatientId = null;

/**
 * Öffnet die Zuordnung von RTMs zu einem Patienten.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function openRtmModal(patientId) {
  pendingRtmPatientId = patientId;
  document.querySelector('input[name="rtmType"][value="internal"]').checked = true;
  document.querySelectorAll('input[name="externalRtm"]').forEach((cb) => (cb.checked = false));
  showInternalRtms(true);
  document.getElementById("rtmModal").style.display = "flex";
}

/**
 * Schließt die Zuordnung von RTMs.
 * @returns {void}
 */
function closeRtmModal() {
  document.getElementById("rtmModal").style.display = "none";
  pendingRtmPatientId = null;
}

/**
 * Wechselt zwischen eigenen und externen RTMs.
 * @param {boolean} isInternal - true für RTMs des Sanitätsdienstes.
 * @returns {void}
 */
function showInternalRtms(isInternal) {
  document.getElementById("internalRtmSelection").style.display = isInternal ? "block" : "none";
  document.getElementById("externalRtmSelection").style.display = isInternal ? "none" : "block";
  if (isInternal) populateInternalRtms();
}

/**
 * Füllt die Liste der freien RTMs.
 * @returns {void}
 */
function populateInternalRtms() {
  const available = readList("rtms").filter((rtm) => !isOnPatientMission(rtm));
  document.getElementById("internalRtmList").innerHTML = available.length
    ? available
        .map((rtm) => `<label><input class="form-check-input" type="checkbox" name="internalRtm" value="${escapeHtml(rtm.name)}"> ${escapeHtml(rtm.name)}</label>`)
        .join("")
    : "<em>Keine verfügbaren RTMs</em>";
}

/**
 * Weist die gewählten RTMs dem Patienten zu. Externe RTMs werden dabei angelegt.
 * @returns {void}
 */
function confirmRtmAssignment() {
  const patientId = pendingRtmPatientId;
  const isInternal = document.querySelector('input[name="rtmType"]:checked').value === "internal";
  const selected = [
    ...document.querySelectorAll(`input[name="${isInternal ? "internalRtm" : "externalRtm"}"]:checked`),
  ];
  if (selected.length === 0) {
    alert("Bitte mindestens ein RTM auswählen.");
    return;
  }

  const patient = readList("patients").find((p) => isSameId(p.id, patientId));
  if (!patient || isFinalPatient(patient)) {
    alert(`Patient ${patientId} wurde inzwischen abgeschlossen.`);
    closeRtmModal();
    return;
  }

  const units = selected.map(({ value }) => {
    if (isInternal) return { name: value };
    const [name, rtmType] = value.split("|");
    const rtmName = createUniqueUnitName(readList("rtms"), `${name} Extern`);
    return createUnit("rtm", rtmName, { rtmType: Number(rtmType) || rtmType });
  });
  assignUnits("rtm", units, patientId);

  closeRtmModal();
  if (typeof loadPatients === "function") loadPatients(patientId);
}

// ---------------------------------------------------------------------------
// Trupp einem Patienten zuordnen
// ---------------------------------------------------------------------------

/**
 * Erzeugt die Auswahl der Trupps, die einem Patienten zugewiesen werden können.
 * Trupps, die bereits Patienten betreuen, stehen in einer eigenen Gruppe.
 * @param {Object[]} trupps - Alle Trupps.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {string} HTML der option-Elemente.
 */
function renderTruppOptions(trupps, patientId) {
  const { free, busy } = getAssignableTrupps(trupps, patientId);
  const renderOption = (trupp) => {
    const patientIds = isOnPatientMission(trupp) ? getAssignedPatientIds(trupp) : [];
    const details = [formatStatus(trupp.status)];
    if (patientIds.length) details.push(`Patient ${patientIds.join(", ")}`);
    return `<option value="${escapeHtml(trupp.name)}">${escapeHtml(`${trupp.name} (${details.join(", ")})`)}</option>`;
  };
  const renderGroup = (label, list) =>
    list.length ? `<optgroup label="${label}">${list.map(renderOption).join("")}</optgroup>` : "";

  return (
    `<option value="">Bitte Trupp auswählen...</option>` +
    renderGroup("Verfügbar", free) +
    renderGroup("Betreut bereits Patienten", busy)
  );
}

/**
 * Öffnet die Zuordnung eines Trupps zu einem Patienten.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function openTruppAssignmentModal(patientId) {
  closeTruppAssignmentModal();
  document.body.insertAdjacentHTML("beforeend", `
    <div id="truppAssignmentModal" class="modal" style="display: flex">
      <div class="modal-content">
        <button type="button" class="btn-close" aria-label="Schließen" data-action="closeTruppAssignmentModal"></button>
        <h2>Trupp disponieren</h2>
        <label for="truppSelect">Trupp für Patient ${escapeHtml(patientId)}:</label>
        <select class="form-select" id="truppSelect">${renderTruppOptions(readList("trupps"), patientId)}</select>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline-secondary" data-action="closeTruppAssignmentModal">Abbrechen</button>
          <button class="btn btn-primary" data-action="confirmTruppAssignment" data-patient-id="${Number(patientId)}">Bestätigen</button>
        </div>
      </div>
    </div>`);
}

/**
 * Schließt die Zuordnung eines Trupps.
 * @returns {void}
 */
function closeTruppAssignmentModal() {
  document.getElementById("truppAssignmentModal")?.remove();
}

/**
 * Weist den gewählten Trupp dem Patienten zu.
 * @param {number} patientId - ID des Patienten.
 * @returns {void}
 */
function confirmTruppAssignment(patientId) {
  if (assignSelectedTrupp("truppSelect", patientId)) closeTruppAssignmentModal();
}

/**
 * Weist den in einem Auswahlfeld gewählten Trupp einem Patienten zu.
 * @param {string} selectId - ID des Auswahlfelds.
 * @param {number} patientId - ID des Patienten.
 * @returns {boolean} true, wenn der Trupp zugewiesen wurde.
 */
function assignSelectedTrupp(selectId, patientId) {
  const name = document.getElementById(selectId)?.value;
  if (!name) {
    alert("Bitte einen Trupp auswählen.");
    return false;
  }
  if (!assignUnitToPatient("trupp", { name }, patientId)) {
    alert("Der Trupp konnte nicht zugewiesen werden.");
    return false;
  }
  if (typeof loadPatients === "function") loadPatients(patientId);
  return true;
}

// ---------------------------------------------------------------------------
// Schaltflächen
// ---------------------------------------------------------------------------

registerClickActions({
  closeLocationModal,
  confirmLocation,
  closeDischargeModal,
  closeTransportModal,
  closePatientAssignmentModal,
  confirmPatientAssignment,
  closeRtmModal,
  confirmRtmAssignment,
  closeTruppAssignmentModal,
  confirmTruppAssignment: ({ dataset }) => confirmTruppAssignment(Number(dataset.patientId)),
});

[
  ["dischargeForm", confirmDischarge],
  ["transportForm", confirmTransport],
].forEach(([id, confirmForm]) => {
  document.getElementById(id).addEventListener("submit", (event) => {
    event.preventDefault();
    confirmForm();
  });
});

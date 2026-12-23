/**
 * Aktionen im Trupp-Tracker. Die gemeinsame Logik mit den RTMs steht in logic_units.js.
 */

/**
 * Wird aufgerufen, wenn im Trupp-Tracker ein neuer Status gewählt wurde.
 * Status 3 öffnet die Patienten-Zuordnung, Status 11 die Auswahl des Einsatzorts.
 * @param {number} index - Position des Trupps in der angezeigten Liste.
 * @param {number|string} status - Neuer Statuscode.
 * @returns {void}
 */
function updateTrupp(index, status) {
  const trupp = (typeof trupps !== "undefined" ? trupps : readList("trupps"))[index];
  if (!trupp) {
    console.error("Trupp-Index nicht gefunden:", index);
    return;
  }

  const newStatus = Number(status);
  if (newStatus === 3 && trupp.status !== 3) {
    openPatientAssignmentModal("trupp", trupp);
    return; // Der Status wechselt erst mit der Zuordnung
  }
  if (newStatus === 11) {
    openLocationModal("trupp", trupp);
    return; // Der Status wechselt erst mit dem Einsatzort
  }
  changeUnitStatus("trupp", trupp, newStatus);
}

/**
 * Legt einen neuen Trupp an. Namen sind eindeutig, weil Patienten ihre Trupps über den Namen führen.
 * @param {string|null} [name] - Name des Trupps. Ohne Angabe wird das Eingabefeld verwendet.
 * @returns {void}
 */
function addTrupp(name = null) {
  const input = document.getElementById("newTruppName");
  const truppName = name || input.value.trim();
  if (!truppName) return;
  if (readList("trupps").some((trupp) => trupp.name === truppName)) {
    alert(`Der Trupp "${truppName}" existiert bereits.`);
    return;
  }
  createUnit("trupp", truppName);
  if (!name) input.value = "";
  renderTrupps();
}

/**
 * Legt mehrere nummerierte Trupps an, z. B. "Kiellinie 1" bis "Kiellinie 10".
 * Bereits vorhandene Trupps werden übersprungen.
 * @param {string} prefix - Namensbeginn.
 * @param {number} start - Erste Nummer.
 * @param {number} end - Letzte Nummer.
 * @param {number} [step] - Schrittweite.
 * @returns {void}
 */
function addTrupps(prefix, start, end, step = 1) {
  if (!confirm("Willst du wirklich neue Trupps hinzufügen?")) return;
  const existingNames = readList("trupps").map((trupp) => trupp.name);
  for (let i = start; i <= end; i += step) {
    const name = `${prefix} ${i}`;
    if (!existingNames.includes(name)) addTrupp(name);
  }
}

/**
 * Löscht einen Trupp nach Rückfrage.
 * @param {Object} trupp - Trupp.
 * @returns {void}
 */
function deleteTrupp(trupp) {
  if (!confirm(`Willst du den Trupp "${trupp.name}" wirklich löschen?`)) return;
  animateRowRemoval(trupp.name, () => removeUnit("trupp", trupp));
}

/**
 * Erstellt die Meldung zu einem Trupp ohne Patienten.
 * @param {Object} trupp - Trupp.
 * @param {Object[]} allTrupps - Alle Trupps.
 * @returns {string} Meldungstext.
 */
function buildTruppReport(trupp, allTrupps) {
  switch (trupp.status) {
    case 2:
      return `${trupp.name} einsatzbereit in UHS`;
    case 6:
      return `${trupp.name} nicht einsatzbereit`;
    case 11:
      return `${trupp.name} übernimmt Streifengebiet ${trupp.currentLocation || "[Ort]"}`;
    case 12: {
      const names = allTrupps.filter((t) => t.status === 12).map((t) => t.name);
      return `${names.join(", ")} Spielfeldrand erreicht`;
    }
    default:
      return `${trupp.name}: ${trupp.status}`;
  }
}

/**
 * Erstellt die Meldung zu einem Trupp oder RTM. Betreut die Einheit mehrere
 * Patienten, enthält sie einen Abschnitt je Patient.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @param {Object[]} units - Alle Einheiten dieses Typs.
 * @returns {string} Meldungstext.
 */
function buildUnitReport(type, unit, units) {
  const patientIds = isOnPatientMission(unit) ? getAssignedPatientIds(unit) : [];
  if (patientIds.length === 0) {
    return type === "trupp"
      ? buildTruppReport(unit, units)
      : `RTM: ${unit.name}, Status: ${unit.status}`;
  }
  const patients = readList("patients");
  return patientIds
    .map((id) => {
      const patient = patients.find((p) => isSameId(p.id, id));
      return patient
        ? buildPatientReport(patient)
        : `${unit.name} zugewiesen zu Patient ${id} (Patient nicht gefunden)`;
    })
    .join("\n\n--------------------\n\n");
}

/**
 * Kopiert die Meldung zu einem Patienten, Trupp oder RTM in die Zwischenablage.
 * @param {string} entityName - Name der Einheit bzw. ID des Patienten.
 * @param {string|null} [entityType] - "patient", "trupp" oder "rtm". Ohne Angabe wird nach dem Namen gesucht.
 * @returns {void}
 */
function copyToClipboard(entityName, entityType = null) {
  let text = null;

  if (entityType === "patient") {
    const patient = readList("patients").find((p) => isSameId(p.id, entityName));
    if (patient) text = buildPatientReport(patient);
  } else {
    const types = entityType ? [entityType] : Object.keys(UNIT_TYPES);
    for (const type of types) {
      const units = readList(UNIT_TYPES[type].storageKey);
      const unit = units.find((u) => u.name === entityName);
      if (unit) {
        text = buildUnitReport(type, unit, units);
        break;
      }
    }
  }

  if (!text) {
    console.error(`"${entityName}" nicht gefunden, nichts zu kopieren`);
    return;
  }
  navigator.clipboard.writeText(text).catch((err) => {
    console.error("Fehler beim Kopieren:", err);
  });
}

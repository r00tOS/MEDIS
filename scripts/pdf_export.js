/**
 * PDF-Export der Trupps, RTMs und Patienten.
 */

/** Seitenränder und Zeilenhöhe der Trupp- und RTM-Übersicht in Millimetern. */
const UNIT_PDF = { margin: 10, indent: 15, lineHeight: 6, maxTextWidth: 180, pageEnd: 280 };

/**
 * Erzeugt einen Dateinamen mit Datum und Uhrzeit.
 * @param {string} prefix - Anfang des Dateinamens.
 * @returns {string} z. B. "patienten_uebersicht_24_05_2025_12_34.pdf".
 */
function createPdfFilename(prefix) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const parts = [now.getDate(), now.getMonth() + 1, now.getFullYear(), now.getHours(), now.getMinutes()];
  return `${prefix}_${parts.map(pad).join("_")}.pdf`;
}

/**
 * Ersetzt Zeichen, die die Standardschriften von jsPDF nicht enthalten.
 * @param {string} text - Ausgabetext.
 * @returns {string} Druckbarer Text.
 */
function toPdfText(text) {
  return String(text).replace(/→/g, "->");
}

/**
 * Schreibt den Abschnitt aller Trupps oder RTMs.
 * @param {Object} doc - jsPDF-Dokument.
 * @param {string} title - Überschrift.
 * @param {string} label - Bezeichnung einer Einheit, z. B. "Trupp".
 * @param {Object[]} units - Trupps oder RTMs.
 * @returns {void}
 */
function writeUnitSection(doc, title, label, units) {
  const { margin, indent, lineHeight, maxTextWidth, pageEnd } = UNIT_PDF;
  let y = margin;

  const line = (text, x = margin) => {
    doc.splitTextToSize(toPdfText(text), maxTextWidth).forEach((part) => {
      if (y > pageEnd) {
        doc.addPage();
        y = margin;
      }
      doc.text(part, x, y);
      y += lineHeight;
    });
  };
  const list = (heading, entries) => {
    line(heading);
    (entries.length ? entries.map((entry) => `• ${entry}`) : ["–"]).forEach((entry) => line(entry, indent));
  };
  const period = ({ start, end }) => `(${formatTime(start)} - ${formatTime(end)})`;

  doc.setFontSize(14);
  line(title);
  y += 4;
  doc.setFontSize(12);

  units.forEach((unit) => {
    // Überschrift und erste Zeilen einer Einheit nicht trennen
    if (y > 240) {
      doc.addPage();
      y = margin;
    }
    line(`${label}: ${unit.name}`);
    line(`Gesamte Pausenzeit: ${Math.floor(getTotalBreakTime(unit) / 60000)} Min`);
    list("Einsatzorte:", (unit.locationHistory || []).map((e) => `${e.location} ${period(e)}`));
    list("Patientennummern:", (unit.patientHistory || []).map((p) => `${p.patientId} ${period(p)}`));
    list("Historie:", getEntityHistoryHHMM(unit));
    y += 8;
  });
}

/**
 * Exportiert die Übersicht der Trupps und RTMs als PDF.
 * @returns {Promise<void>}
 */
async function exportTruppPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const rtms = readList("rtms");

  writeUnitSection(doc, "Truppübersicht", "Trupp", readList("trupps"));
  if (rtms.length > 0) {
    doc.addPage();
    writeUnitSection(doc, "RTM-Übersicht", "RTM", rtms);
  }
  doc.save(createPdfFilename("trupp_rtm_uebersicht"));
}

/**
 * Exportiert alle Patienten als PDF, ein Patient je Seite.
 * @returns {Promise<void>}
 */
async function exportPatientPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const margin = 20;
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth() - margin * 2;
  const lineHeight = 14;
  const padding = 10;
  let y = margin;
  let frameStart = margin;

  const writeTitle = () => {
    doc.setFontSize(16);
    doc.text("Patientenübersicht", margin, y);
    y += lineHeight * 2;
    doc.setFontSize(12);
  };
  const drawFrame = () => {
    doc.setDrawColor(150);
    doc.rect(margin, frameStart - padding, pageWidth, y - frameStart + padding);
  };
  const line = (text, indent = 0) => {
    doc.splitTextToSize(toPdfText(text), pageWidth - indent - 10).forEach((part) => {
      if (y > pageHeight - margin - padding) {
        drawFrame();
        doc.addPage();
        y = margin;
        frameStart = y;
      }
      doc.text(part, margin + 5 + indent, y);
      y += lineHeight;
    });
  };
  const names = (list) => (Array.isArray(list) && list.length > 0 ? list.join(", ") : "–");

  writeTitle();
  readList("patients").forEach((patient, index) => {
    if (index > 0) {
      doc.addPage();
      y = margin;
      writeTitle();
    }
    frameStart = y;

    doc.setFont(undefined, "bold");
    line(`Patient Nr.:    ${patient.id}`);
    doc.setFont(undefined, "normal");
    line(`Status:         ${patient.status}`);
    line(`Standort:       ${patient.location || "–"}`);
    line(`Alter:          ${patient.age || "–"}`);
    line(`Geschlecht:     ${patient.gender || "–"}`);
    line(`Diagnose:       ${patient.diagnosis || "–"}`);
    line(`Trupp:          ${names(patient.team)}`);
    line(`RTM:            ${names(patient.rtm)}`);
    line(`Bemerkungen:    ${patient.remarks || "–"}`);
    line("Historie:");
    getEntityHistoryHHMM(patient).forEach((entry) => line(`• ${entry}`, 5));
    y += lineHeight;
    drawFrame();
  });

  doc.save(createPdfFilename("patienten_uebersicht"));
}

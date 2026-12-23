/**
 * @jest-environment jsdom
 */

const fs   = require('fs');
const path = require('path');
const { loadScripts } = require('../helpers/loadScripts');

describe('MEDIS Hauptinterface (unit tests)', () => {
  beforeAll(() => {
    // ────────────────────────────────────────
    // 0) Stub für scrollTo ganz vorne
    // ────────────────────────────────────────
    window.scrollTo = jest.fn();

    // ────────────────────────────────────────
    // 1) location.reload() kann in jsdom nicht mehr gemockt werden
    //    (nicht konfigurierbar) und ist dort ohnehin ein No-Op mit
    //    "Not implemented"-Meldung, die hier stummgeschaltet wird.
    // ────────────────────────────────────────
    const originalError = console.error;
    jest.spyOn(console, 'error').mockImplementation((...args) => {
      if (/Not implemented: navigation/.test(String(args[0]))) return;
      originalError(...args);
    });

    // ────────────────────────────────────────
    // 1.5) stub presetFiles & presetlist.js
    // ────────────────────────────────────────
    window.presetFiles = ['dummy.js'];
    const presetListCode = fs.readFileSync(
      path.resolve(__dirname, '../../presets/presetlist.js'),
      'utf8'
    );
    const presetListScript = document.createElement('script');
    presetListScript.textContent = presetListCode;
    document.head.appendChild(presetListScript);

    // ────────────────────────────────────────
    // 2) HTML laden
    // ────────────────────────────────────────
    const htmlPath = path.resolve(__dirname, '../../index.html');
    const html     = fs.readFileSync(htmlPath, 'utf8');
    document.documentElement.innerHTML = html;

    // ────────────────────────────────────────
    // 3) pdf_export.js injizieren
    // ────────────────────────────────────────
    const pdfCode = fs.readFileSync(
      path.resolve(__dirname, '../../scripts/pdf_export.js'),
      'utf8'
    );
    const pdfScript = document.createElement('script');
    pdfScript.textContent = pdfCode;
    document.head.appendChild(pdfScript);

    // ────────────────────────────────────────
    // 4) Skripte der Hauptseite laden
    // ────────────────────────────────────────
    loadScripts('theme.js', 'utils.js', 'history.js', 'page_index.js');

    // ────────────────────────────────────────
    // 5) DOMContentLoaded auslösen
    // ────────────────────────────────────────
    document.dispatchEvent(new Event('DOMContentLoaded'));
  });

  
  test('PDF-Export: ruft exportTruppPDF und exportPatientPDF auf', async () => {
    const trMock = jest.spyOn(window, 'exportTruppPDF').mockResolvedValue();
    const pMock  = jest.spyOn(window, 'exportPatientPDF').mockResolvedValue();

    // Act: dispatch click and allow microtasks to run
    document.getElementById('btnExportPDF')
      .dispatchEvent(new MouseEvent('click'));
    await Promise.resolve();

    // Assert
    expect(trMock).toHaveBeenCalled();
    expect(pMock).toHaveBeenCalled();
  });

  test('Settings-Modal öffnen, befüllen und speichern', () => {
    // Arrange
    localStorage.setItem('nextPatientNumber', '12');
    localStorage.setItem('nextMaxEinsatzTime', '99');

    const modal = document.getElementById('settingsModal');
    expect(modal.style.display).toBe('none');

    // Act: öffnen
    document.getElementById('btnSettings').click();

    // Assert: sichtbar und Inputs befüllt
    expect(modal.style.display).toBe('flex');
    const inpNP = document.getElementById('settingsNextPatient');
    const inpMT = document.getElementById('settingsMaxTime');
    expect(inpNP.value).toBe('12');
    expect(inpMT.value).toBe('99');

    // Arrange: neue Werte eingeben
    inpNP.value = '42';
    inpMT.value = '15';
    const storageSpy = jest.spyOn(window, 'dispatchEvent');

    // Act: speichern
    document.getElementById('saveSettings').click();

    // Assert: modal wieder versteckt, localStorage aktualisiert, Storage-Events gefeuert
    expect(modal.style.display).toBe('none');
    expect(localStorage.getItem('nextPatientNumber')).toBe('42');
    expect(localStorage.getItem('nextMaxEinsatzTime')).toBe('15');
    expect(storageSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'storage', key: 'nextPatientNumber' })
    );
    expect(storageSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'storage', key: 'nextMaxEinsatzTime' })
    );
  });

  test('Datum-/Uhrzeit-Update schreibt in #currentDate und #currentTime', () => {
    // Arrange: fixe Zeit
    jest.useFakeTimers('modern').setSystemTime(new Date('2025-05-24T09:07:05'));

    // Act
    window.updateDateTime();

    // Assert
    expect(document.getElementById('currentDate').textContent).toBe(
      '24.05.2025, Samstag'
    );
    expect(document.getElementById('currentTime').textContent).toBe('09:07:05');

    jest.useRealTimers();
  });
});

describe('Erinnerung an alte Patientendaten', () => {
  const HOUR = 60 * 60000;
  const storePatient = (age) =>
    localStorage.setItem('patients', JSON.stringify([{ id: 1, createdAt: Date.now() - age, history: [] }]));

  afterEach(() => {
    document.getElementById('oldDataReminder')?.remove();
    localStorage.clear();
  });

  test('erscheint 24 Stunden nach dem letzten Eintrag und löscht nichts', () => {
    storePatient(25 * HOUR);
    remindOfOldPatientData();
    expect(document.getElementById('oldDataReminder').textContent).toMatch(/exportieren.*löschen/);
    expect(JSON.parse(localStorage.getItem('patients'))).toHaveLength(1);
  });

  test('erscheint nicht während des Einsatzes und nicht ohne Patienten', () => {
    remindOfOldPatientData();
    storePatient(2 * HOUR);
    remindOfOldPatientData();
    expect(document.getElementById('oldDataReminder')).toBeNull();
  });
});

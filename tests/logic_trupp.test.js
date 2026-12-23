/**
 * @jest-environment jsdom
 */

const { SHARED_SCRIPTS, loadScripts } = require('./helpers/loadScripts');

describe('updateTrupp', () => {
  beforeAll(() => {
    loadScripts('status_options.js', ...SHARED_SCRIPTS, 'logic_trupp.js');
    window.openLocationModal = jest.fn();
    window.openPatientAssignmentModal = jest.fn();
    window.renderTrupps = jest.fn();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();

    // Initialisiere das globale trupps-Array wie dein App es erwartet
    window.trupps = [{
      name: 'T1',
      status: 6,                      // 6 = Nicht Einsatzbereit
      breakTime: 999,
      currentBreakStart: null,
      missionTime: 999,
      currentMissionStart: null,
      currentLocation: '',
      currentLocationStart: null,
      patientAssignments: [],
      locationHistory: [],
      patientHistory: [],
      history: []
    }];
    
    // Synchronisiere mit localStorage - das fehlte!
    localStorage.setItem("trupps", JSON.stringify(window.trupps));
  });

  test('wechsel in Pausen-Status setzt breakTime=0 und currentBreakStart', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1000);
    // Status-Code 2 = Einsatzbereit in UHS (Pause)
    updateTrupp(0, 2);
    // updateTrupp lädt aus localStorage, also müssen wir auch dort nachlesen
    const updatedTrupps = JSON.parse(localStorage.getItem("trupps"));
    const t = updatedTrupps[0];
    expect(t.breakTime).toBe(0);
    expect(t.currentBreakStart).toBe(1000);
  });

  test('wechsel weg von Pausen-Status löscht currentBreakStart', () => {
    // Ausgangszustand: Trupp ist in Pause
    window.trupps[0].status = 2;
    window.trupps[0].currentBreakStart = 500;
    localStorage.setItem("trupps", JSON.stringify(window.trupps));
    
    // zurück auf Nicht Einsatzbereit (6)
    updateTrupp(0, 6);
    const updatedTrupps = JSON.parse(localStorage.getItem("trupps"));
    const t = updatedTrupps[0];
    expect(t.currentBreakStart).toBeNull();
  });

  test('wechsel in Einsatz-Status setzt missionTime=0 und currentMissionStart', () => {
    jest.spyOn(Date, 'now').mockReturnValue(2000);
    // Status-Code 12 = Sonderfunktion (Einsatz)
    updateTrupp(0, 12);
    const updatedTrupps = JSON.parse(localStorage.getItem("trupps"));
    const t = updatedTrupps[0];
    expect(t.missionTime).toBe(0);
    expect(t.currentMissionStart).toBe(2000);
  });

  test('Streife ändert den Status erst mit dem gewählten Einsatzort', () => {
    updateTrupp(0, 11);
    expect(openLocationModal).toHaveBeenCalledWith('trupp', expect.objectContaining({ name: 'T1' }));
    expect(JSON.parse(localStorage.getItem('trupps'))[0].status).toBe(6);
  });

  test('wechsel weg von Patient fügt patientHistory-Entry hinzu und löst die Zuordnung', () => {
    // Setup: alter Status war Patient (3)
    window.trupps[0].status = 3;
    window.trupps[0].patientAssignments = [{ patientId: 'p1', since: 500 }];
    localStorage.setItem("trupps", JSON.stringify(window.trupps));

    jest.spyOn(Date, 'now').mockReturnValue(1500);

    // von Patient (3) → Nicht Einsatzbereit (6)
    updateTrupp(0, 6);

    const updatedTrupps = JSON.parse(localStorage.getItem("trupps"));
    const t = updatedTrupps[0];
    expect(t.patientHistory).toEqual([
      { patientId: 'p1', start: 500, end: 1500 }
    ]);
    expect(t.patientAssignments).toEqual([]);
  });

  test('Status 3 öffnet die Patienten-Zuordnung und ändert den Status noch nicht', () => {
    updateTrupp(0, 3);
    expect(window.openPatientAssignmentModal).toHaveBeenCalledWith('trupp', window.trupps[0]);
    expect(JSON.parse(localStorage.getItem("trupps"))[0].status).toBe(6);
  });

  test('ein veralteter Stand im Arbeitsspeicher überschreibt keine anderen Änderungen (#43)', () => {
    const saved = [{ ...window.trupps[0], id: 't1' }, { id: 't2', name: 'T2', status: 1 }];
    localStorage.setItem("trupps", JSON.stringify(saved));
    window.trupps = [{ ...saved[0] }, { ...saved[1], status: 8 }]; // T2 ist hier veraltet
    updateTrupp(0, 2);
    expect(JSON.parse(localStorage.getItem("trupps")).map((t) => t.status)).toEqual([2, 1]);
  });
});

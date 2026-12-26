/**
 * @jest-environment jsdom
 */

const { SHARED_SCRIPTS, loadScripts, store, stored } = require('./helpers/loadScripts');

const NOW = new Date(2025, 4, 24, 10, 0).getTime();

describe('Aktionen an Patienten', () => {
  beforeAll(() => {
    loadScripts('status_options.js', ...SHARED_SCRIPTS, 'categories.js', 'logic_patient.js', 'logic_trupp.js');
  });

  beforeEach(() => {
    localStorage.clear();
    window.loadPatients = jest.fn();
    window.confirm = jest.fn(() => true);
    window.prompt = jest.fn(() => 'Blutdruck gemessen');
    navigator.clipboard = { writeText: jest.fn().mockResolvedValue() };
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    store({
      patients: [{ id: 1, status: 'disponiert', team: ['T1', 'T2'], rtm: [], history: [] }],
      trupps: [
        { id: 't1', name: 'T1', status: 3, patientAssignments: [{ patientId: 1, since: 500 }], history: [] },
        { id: 't2', name: 'T2', status: 4, patientAssignments: [{ patientId: 1, since: 600 }], history: [] },
      ],
    });
  });

  test('removeTrupp entfernt den Trupp und schreibt die Historien', () => {
    removeTrupp(1, 0);
    const [patient] = stored('patients');
    expect(patient.team).toEqual(['T2']);
    expect(patient.status).toBe('disponiert');
    expect(getEntityHistoryHHMM(patient)).toEqual(['[10:00] Trupp T1 entzogen']);
    expect(stored('trupps')[0]).toMatchObject({
      status: 0,
      patientAssignments: [],
      patientHistory: [{ patientId: 1, start: 500, end: NOW }],
    });
    expect(window.loadPatients).toHaveBeenCalledWith(1);
  });

  test('removeTrupp ändert ohne Bestätigung nichts', () => {
    window.confirm.mockReturnValue(false);
    removeTrupp(1, 0);
    expect(stored('patients')[0].team).toEqual(['T1', 'T2']);
  });

  test('deletePatient gibt alle Trupps frei', () => {
    deletePatient(1);
    expect(stored('patients')).toEqual([]);
    expect(stored('trupps').map((t) => t.status)).toEqual([0, 0]);
  });

  test('promptAddEntry ergänzt einen freien Eintrag', () => {
    promptAddEntry(1);
    expect(getEntityHistoryHHMM(stored('patients')[0])).toEqual(['[10:00] Blutdruck gemessen']);
  });

  test('applyPatientChanges speichert nur echte Änderungen in der Historie', () => {
    const changes = { age: '30', gender: '', location: '', remarks: '', diagnosis: 'Sturz', suggestedResources: ['Trupp', 'RTW'] };
    expect(applyPatientChanges(1, changes)).toBe(true);
    applyPatientChanges(1, { ...changes, age: '31' });
    const [patient] = stored('patients');
    expect(patient).toMatchObject({ age: '31', diagnosis: 'Sturz', suggestedResources: ['Trupp', 'RTW'] });
    expect(getEntityHistoryHHMM(patient)).toEqual([
      '[10:00] Alter: 30',
      '[10:00] Verdachtsdiagnose: Sturz',
      '[10:00] Alter geändert von 30 zu 31',
    ]);
    expect(applyPatientChanges(99, changes)).toBe(false);
  });

  test('die kopierte Meldung enthält alle Patienten eines Trupps', () => {
    store({
      patients: [
        { id: 1, status: 'in Behandlung', team: ['T1'], history: [] },
        { id: 2, status: 'in Behandlung', team: ['T1'], history: [] },
      ],
      trupps: [{ name: 'T1', status: 4, patientAssignments: [{ patientId: 1 }, { patientId: 2 }], history: [] }],
    });
    copyToClipboard('T1', 'trupp');
    const text = navigator.clipboard.writeText.mock.calls[0][0];
    expect(text).toContain('Patient Nr.: 1');
    expect(text).toContain('Patient Nr.: 2');
  });
});

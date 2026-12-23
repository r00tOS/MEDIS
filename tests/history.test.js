/**
 * @jest-environment jsdom
 */

const { SHARED_SCRIPTS, loadScripts } = require('./helpers/loadScripts');

const at = (hours, minutes) => new Date(2025, 4, 24, hours, minutes).getTime();

describe('Historie', () => {
  beforeAll(() => {
    loadScripts('status_options.js', ...SHARED_SCRIPTS);
  });

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(at(14, 5));
  });

  test('speichert Zeitstempel und Ereignis getrennt', () => {
    const patient = { age: '81' };
    addHistoryEvent(patient, 'age', '18');
    expect(patient.history).toEqual([
      {
        timestamp: at(14, 5),
        type: 'patientDataChange',
        payload: { field: 'age', newValue: '18', oldValue: '81' },
      },
    ]);
    expect(getEntityHistoryHHMM(patient)).toEqual(['[14:05] Alter geändert von 81 zu 18']);
  });

  test('Status 0 nach Einsatzende steht als Text in der Historie (#34)', () => {
    const trupp = { status: 8 };
    addHistoryEvent(trupp, 'status', 0, 8);
    expect(getEntityHistoryHHMM(trupp)).toEqual(['[14:05] Status geändert auf: 0 – Einsatz beendet']);
  });

  test('nennt die Einheit, die einen Statuswechsel ausgelöst hat', () => {
    const patient = { status: 'disponiert' };
    addHistoryEvent(patient, 'status', 'in Behandlung', undefined, {
      unit: { type: 'trupp', name: 'Alpha' },
    });
    expect(getEntityHistoryHHMM(patient)).toEqual([
      '[14:05] Status geändert auf: in Behandlung (Trupp Alpha)',
    ]);
  });

  test('hält leere Werte nur fest, wenn etwas gelöscht wurde', () => {
    const patient = { remarks: 'Allergie' };
    addHistoryEvent(patient, 'location', '');
    addHistoryEvent(patient, 'remarks', '');
    expect(getEntityHistoryHHMM(patient)).toEqual(['[14:05] Bemerkungen entfernt (vorher: Allergie)']);
  });

  test('gibt nie "[object Object]" aus', () => {
    const trupp = { history: [{ when: at(13, 0), event: 0 }, { foo: 'bar' }] };
    const history = getEntityHistoryHHMM(trupp);
    expect(history[0]).toBe('[13:00] Status geändert auf: 0 – Einsatz beendet');
    expect(history.join()).not.toContain('[object Object]');
  });

  test('wandelt alte Texteinträge um und behält die Uhrzeit', () => {
    const patient = {
      createdAt: at(23, 58),
      history: ['23:58 Status: gemeldet', '23:59 Trupp Alpha disponiert', '00:03 Alter: 42'],
    };
    expect(migrateHistory(patient)).toBe(true);
    expect(patient.history.map((entry) => entry.type)).toEqual([
      'statusChange',
      'assignmentChange',
      'patientDataChange',
    ]);
    // Nach Mitternacht liegt der Eintrag am Folgetag
    expect(patient.history[2].timestamp).toBeGreaterThan(patient.history[1].timestamp);
    expect(getEntityHistoryHHMM(patient)).toEqual([
      '[23:58] Status geändert auf: gemeldet',
      '[23:59] Trupp Alpha zugewiesen',
      '[00:03] Alter: 42',
    ]);
    expect(migrateHistory(patient)).toBe(false);
  });

  test('datiert alte Einträge einer Einheit nach ihrem letzten Statuswechsel auf denselben Tag', () => {
    const rtm = {
      lastStatusChange: at(14, 0) + 30000,
      history: ['13:50 Status: 3', '14:00 Status: 4', '14:10 RTM umbenannt: RTW 1 → RTW 2'],
    };
    jest.spyOn(Date, 'now').mockReturnValue(at(14, 20));
    migrateHistory(rtm);
    Date.now.mockRestore();
    expect(rtm.history.map(({ timestamp }) => timestamp)).toEqual([at(13, 50), at(14, 0), at(14, 10)]);
  });

  test('liefert Statuswechsel zeitlich sortiert für die Auswertung', () => {
    const patient = {};
    addHistoryEvent(patient, 'status', 'gemeldet');
    addHistoryEvent(patient, 'age', '30');
    Date.now.mockReturnValue(at(14, 9));
    addHistoryEvent(patient, 'status', 'disponiert');
    expect(getStatusEvents(patient)).toEqual([
      { timestamp: at(14, 5), status: 'gemeldet' },
      { timestamp: at(14, 9), status: 'disponiert' },
    ]);
  });

  test('das Historien-Modal maskiert HTML in Namen', () => {
    const html = generateHistoryModalHTML({ name: '<img src=x>', history: [] }, 'trupp');
    expect(html).not.toContain('<img src=x>');
    expect(html).toContain('&lt;img src=x&gt;');
  });
});

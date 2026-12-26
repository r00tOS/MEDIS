/**
 * @jest-environment jsdom
 */

const { SHARED_SCRIPTS, loadScripts, store, stored } = require('./helpers/loadScripts');

const MINUTE = 60000;
const START = new Date(2025, 4, 24, 14, 0).getTime();

const createPatient = (id, changes = {}) => ({ id, status: 'gemeldet', team: [], history: [], ...changes });
const createTrupp = (name, changes = {}) => ({
  id: `id-${name}`,
  name,
  status: 1,
  patientAssignments: [],
  history: [],
  ...changes,
});
const alpha = { name: 'Alpha' };
const trupp = () => stored('trupps')[0];
const patient = (id) => stored('patients').find((p) => p.id === id);

describe('Zuordnung von Einheiten und Patienten', () => {
  beforeAll(() => {
    loadScripts('status_options.js', ...SHARED_SCRIPTS);
  });

  beforeEach(() => {
    localStorage.clear();
    jest.spyOn(Date, 'now').mockReturnValue(START);
    store({ patients: [createPatient(1), createPatient(2)], trupps: [createTrupp('Alpha')], rtms: [] });
  });

  const passMinutes = (minutes) => Date.now.mockReturnValue(Date.now() + minutes * MINUTE);

  describe('ein Trupp und ein Patient', () => {
    test('die Zuweisung setzt Status 3 und den Patienten auf disponiert', () => {
      expect(assignUnitToPatient('trupp', alpha, 1)).toBe(true);
      expect(trupp()).toMatchObject({ status: 3, patientAssignments: [{ patientId: 1, since: START }] });
      expect(patient(1)).toMatchObject({ status: 'disponiert', team: ['Alpha'] });
    });

    test('eine zweite Zuweisung zum selben Patienten ändert nichts', () => {
      assignUnitToPatient('trupp', alpha, 1);
      expect(assignUnitToPatient('trupp', alpha, 1)).toBe(false);
      expect(patient(1).team).toEqual(['Alpha']);
    });

    test('der Patientenstatus folgt dem Trupp und die Historie nennt ihn', () => {
      assignUnitToPatient('trupp', alpha, 1);
      changeUnitStatus('trupp', alpha, 4);
      expect(patient(1).status).toBe('in Behandlung');
      expect(getEntityHistoryHHMM(patient(1)).at(-1)).toContain('in Behandlung (Trupp Alpha)');
      changeUnitStatus('trupp', alpha, 7);
      expect(patient(1).status).toBe('verlegt in UHS');
      changeUnitStatus('trupp', alpha, 8);
      expect(patient(1).status).toBe('Behandlung in UHS');
    });

    test('ein zweiter Trupp setzt den Patientenstatus nicht zurück', () => {
      store({ trupps: [createTrupp('Alpha'), createTrupp('Bravo')] });
      assignUnitToPatient('trupp', alpha, 1);
      changeUnitStatus('trupp', alpha, 4);
      assignUnitToPatient('trupp', { name: 'Bravo' }, 1);
      expect(patient(1).status).toBe('in Behandlung');
      changeUnitStatus('trupp', { name: 'Bravo' }, 4);
      expect(getEntityHistoryHHMM(patient(1)).at(-1)).toContain('Trupp Bravo: Status 4');
    });

    test.each([
      ['Entlassen', 'discharge', 'nach Hause'],
      ['Transport in KH', 'transport', 'UKSH Kiel'],
    ])('%s gibt den Trupp frei', (status, field, target) => {
      assignUnitToPatient('trupp', alpha, 1);
      passMinutes(10);
      closePatient(1, status, target);
      expect(patient(1)).toMatchObject({ status, team: [], [field]: target });
      expect(trupp()).toMatchObject({
        status: 0,
        patientAssignments: [],
        patientHistory: [{ patientId: 1, start: START, end: START + 10 * MINUTE }],
      });
    });

    test('der Trupp kann danach wieder zugewiesen werden (#43)', () => {
      assignUnitToPatient('trupp', alpha, 1);
      changeUnitStatus('trupp', alpha, 4);
      changeUnitStatus('trupp', alpha, 7);
      changeUnitStatus('trupp', alpha, 8);
      closePatient(1, 'Entlassen', 'nach Hause');
      expect(assignUnitToPatient('trupp', alpha, 2)).toBe(true);
      expect(trupp()).toMatchObject({ status: 3, patientAssignments: [{ patientId: 2 }] });
    });

    test('Löschen des Patienten gibt den Trupp frei', () => {
      assignUnitToPatient('trupp', alpha, 1);
      removePatient(1);
      expect(patient(1)).toBeUndefined();
      expect(trupp()).toMatchObject({ status: 0, patientAssignments: [] });
    });

    test('Lösen setzt einen Patienten ohne Einheiten auf gemeldet zurück', () => {
      assignUnitToPatient('trupp', alpha, 1);
      changeUnitStatus('trupp', alpha, 4);
      releaseUnitFromPatient('trupp', alpha, 1);
      expect(patient(1)).toMatchObject({ status: 'gemeldet', team: [] });
    });

    test('ein Patient in der UHS behält seinen Status, wenn der Trupp geht', () => {
      assignUnitToPatient('trupp', alpha, 1);
      changeUnitStatus('trupp', alpha, 8);
      releaseUnitFromPatient('trupp', alpha, 1);
      expect(patient(1)).toMatchObject({ status: 'Behandlung in UHS', team: [] });
    });

    test('ein entlassener Patient kann nicht zugewiesen werden', () => {
      closePatient(1, 'Entlassen', 'nach Hause');
      expect(assignUnitToPatient('trupp', alpha, 1)).toBe(false);
      expect(trupp().status).toBe(1);
    });
  });

  describe('ein Trupp und mehrere Patienten (#41)', () => {
    beforeEach(() => {
      assignUnitToPatient('trupp', alpha, 1);
      changeUnitStatus('trupp', alpha, 4);
      passMinutes(5);
      assignUnitToPatient('trupp', alpha, 2);
    });

    test('behält Status und Einsatzzeit, der neue Patient übernimmt den Status', () => {
      expect(trupp().status).toBe(4);
      expect(getAssignedPatientIds(trupp())).toEqual([1, 2]);
      expect(getMissionTime(trupp())).toBe(5 * MINUTE);
      expect(patient(2)).toMatchObject({ status: 'in Behandlung', team: ['Alpha'] });
    });

    test('ein Statuswechsel gilt für alle Patienten', () => {
      changeUnitStatus('trupp', alpha, 7);
      expect(patient(1).status).toBe('verlegt in UHS');
      expect(patient(2).status).toBe('verlegt in UHS');
    });

    test('wird erst mit dem letzten Patienten frei', () => {
      closePatient(1, 'Entlassen', 'nach Hause');
      expect(trupp().status).toBe(4);
      expect(getAssignedPatientIds(trupp())).toEqual([2]);
      expect(patient(2).team).toEqual(['Alpha']);
      closePatient(2, 'Entlassen', 'nach Hause');
      expect(trupp().status).toBe(0);
    });

    test('Einsatzende löst alle Patienten', () => {
      changeUnitStatus('trupp', alpha, 0);
      expect(trupp()).toMatchObject({ status: 0, patientAssignments: [] });
      expect(patient(1)).toMatchObject({ team: [], status: 'gemeldet' });
      expect(patient(2)).toMatchObject({ team: [], status: 'gemeldet' });
    });

    test('die Auswahl bietet auch Trupps im Einsatz an', () => {
      store({
        trupps: [...stored('trupps'), createTrupp('Bravo'), createTrupp('Charlie', { status: 6 })],
        patients: [...stored('patients'), createPatient(3)],
      });
      const { free, busy } = getAssignableTrupps(stored('trupps'), 3);
      expect(free.map((t) => t.name)).toEqual(['Bravo']);
      expect(busy.map((t) => t.name)).toEqual(['Alpha']);
      expect(getAssignableTrupps(stored('trupps'), 1).busy).toEqual([]);
    });

    test('Umbenennen und Löschen gelten für alle Patienten', () => {
      renameUnit('trupp', alpha, 'Adler');
      expect(patient(1).team).toEqual(['Adler']);
      expect(patient(2).team).toEqual(['Adler']);
      removeUnit('trupp', { name: 'Adler' });
      expect(stored('trupps')).toEqual([]);
      expect(patient(1).team).toEqual([]);
      expect(patient(2).team).toEqual([]);
    });
  });

  test('ein RTM fährt nur einen Patienten', () => {
    store({ rtms: [createTrupp('RTW 1')] });
    expect(assignUnitToPatient('rtm', { name: 'RTW 1' }, 1)).toBe(true);
    expect(assignUnitToPatient('rtm', { name: 'RTW 1' }, 2)).toBe(false);
    expect(patient(2).status).toBe('gemeldet');
  });

  test('die U18-Kennzeichnung bleibt beim Umbenennen erhalten', () => {
    store({ u18Trupps: ['Alpha', 'Bravo'] });
    renameUnit('trupp', alpha, 'Adler');
    expect(stored('u18Trupps')).toEqual(['Adler', 'Bravo']);
  });

  describe('Streife', () => {
    test('ein neuer Einsatzort schließt den bisherigen ab', () => {
      changeUnitStatus('trupp', alpha, 11);
      setPatrolLocation('trupp', alpha, 'Block A');
      passMinutes(20);
      setPatrolLocation('trupp', alpha, 'Block B');
      expect(trupp()).toMatchObject({
        currentLocation: 'Block B',
        locationHistory: [{ location: 'Block A', start: START, end: START + 20 * MINUTE }],
      });
    });

    test('eine Einheit geht mit dem Einsatzort auf Streife', () => {
      expect(setPatrolLocation('trupp', alpha, 'Block A')).toBe(false);
      expect(setPatrolLocation('trupp', alpha, 'Block A', { start: true })).toBe(true);
      expect(trupp()).toMatchObject({ status: 11, currentLocation: 'Block A', currentLocationStart: START });
    });

    test('ein Trupp am Patienten geht nicht auf Streife', () => {
      assignUnitToPatient('trupp', alpha, 1);
      expect(setPatrolLocation('trupp', alpha, 'Block A', { start: true })).toBe(false);
      expect(trupp().status).toBe(3);
    });

    test('ein inzwischen zugewiesener Trupp erhält keinen Einsatzort', () => {
      changeUnitStatus('trupp', alpha, 11);
      assignUnitToPatient('trupp', alpha, 1);
      expect(setPatrolLocation('trupp', alpha, 'Block A')).toBe(false);
      expect(trupp().currentLocation).toBeFalsy();
    });
  });

  describe('Abgleich widersprüchlicher Daten', () => {
    test.each([
      ['entlassen', [createPatient(1, { status: 'Entlassen' })]],
      ['gelöscht', []],
    ])('befreit einen Trupp in Status 8, dessen Patient %s ist (#43)', (_, patients) => {
      store({
        patients,
        trupps: [createTrupp('Alpha', { status: 8, patientAssignments: [{ patientId: 1, since: START }] })],
      });
      expect(reconcileAssignments()).toBe(true);
      expect(trupp()).toMatchObject({ status: 0, patientAssignments: [] });
      expect(reconcileAssignments()).toBe(false);
    });

    test('entfernt Trupps von Patienten, wenn der Trupp nicht mehr im Einsatz ist', () => {
      store({ patients: [createPatient(1, { status: 'disponiert', team: ['Alpha'] })] });
      reconcileAssignments();
      expect(patient(1)).toMatchObject({ status: 'gemeldet', team: [] });
    });

    test('ergänzt eine Zuordnung, die nur beim Patienten steht', () => {
      store({
        patients: [createPatient(1, { status: 'disponiert', team: ['Alpha'] })],
        trupps: [createTrupp('Alpha', { status: 3 })],
      });
      reconcileAssignments();
      expect(getAssignedPatientIds(trupp())).toEqual([1]);
    });

    test('ergänzt eine Zuordnung, die nur beim Trupp steht', () => {
      store({
        patients: [createPatient(1)],
        trupps: [createTrupp('Alpha', { status: 3, patientAssignments: [{ patientId: 1, since: START }] })],
      });
      reconcileAssignments();
      expect(patient(1)).toMatchObject({ team: ['Alpha'], status: 'disponiert' });
      expect(reconcileAssignments()).toBe(false);
    });

    test('lässt stimmige Daten unverändert', () => {
      assignUnitToPatient('trupp', alpha, 1);
      const before = localStorage.getItem('trupps');
      expect(reconcileAssignments()).toBe(false);
      expect(localStorage.getItem('trupps')).toBe(before);
    });
  });

  describe('Zeiten', () => {
    test('eine Pause startet bei null, die Gesamtpause wird addiert', () => {
      changeUnitStatus('trupp', alpha, 2);
      passMinutes(10);
      expect(getBreakTime(trupp())).toBe(10 * MINUTE);
      changeUnitStatus('trupp', alpha, 11);
      passMinutes(3);
      expect(getMissionTime(trupp())).toBe(3 * MINUTE);
      changeUnitStatus('trupp', alpha, 2);
      passMinutes(4);
      expect(getBreakTime(trupp())).toBe(4 * MINUTE);
      expect(getTotalBreakTime(trupp())).toBe(14 * MINUTE);
    });

    test('Ausrückezeit läuft von Status 3 bis Status 4 (#42)', () => {
      assignUnitToPatient('trupp', alpha, 1);
      passMinutes(2);
      expect(getDispatches(trupp())).toEqual([{ start: START, end: null }]);
      changeUnitStatus('trupp', alpha, 4);
      passMinutes(20);
      closePatient(1, 'Entlassen', 'nach Hause');
      expect(getDispatches(trupp())).toEqual([{ start: START, end: START + 2 * MINUTE }]);
    });

    test('eine abgebrochene Anfahrt zählt nicht als Ausrückezeit', () => {
      assignUnitToPatient('trupp', alpha, 1);
      passMinutes(2);
      releaseUnitFromPatient('trupp', alpha, 1);
      expect(getDispatches(trupp())).toEqual([]);
    });
  });

  test('Daten älterer Versionen werden umgewandelt', () => {
    store({
      patients: [{ id: 7, status: 'in Behandlung', team: ['Alpha'], createdAt: START, history: ['14:00 Status: gemeldet'] }],
      trupps: [
        { name: 'Alpha', status: 4, patientInput: 7, patientStart: START, history: [{ when: START, event: 4 }] },
        { name: 'Bravo', status: 1, patientInput: null, patientStart: null },
      ],
    });
    expect(migrateStoredData()).toBe(true);
    const [first, second] = stored('trupps');
    expect(first.patientAssignments).toEqual([{ patientId: 7, since: START }]);
    expect(first).not.toHaveProperty('patientInput');
    expect(second.patientAssignments).toEqual([]);
    expect(patient(7).history[0]).toMatchObject({ timestamp: START, type: 'statusChange' });
    expect(migrateStoredData()).toBe(false);
  });

  test('deutsche Feldnamen älterer Versionen werden umbenannt (#14)', () => {
    store({
      trupps: [
        {
          name: 'Alpha',
          status: 11,
          currentEinsatzStart: START,
          einsatzzeit: 5,
          currentPauseStart: null,
          pausenzeit: 0,
          totalPauseTime: 60,
          currentOrt: 'Block C',
          einsatzStartOrt: START,
          einsatzHistorie: [{ ort: 'Block A', von: 1, bis: 2 }],
          patientHistorie: [{ nummer: 7, von: 3, bis: 4 }],
        },
      ],
    });
    migrateStoredData();
    const [trupp] = stored('trupps');
    expect(trupp).toEqual({
      id: expect.any(String),
      name: 'Alpha',
      status: 11,
      currentMissionStart: START,
      missionTime: 5,
      currentBreakStart: null,
      breakTime: 0,
      totalBreakTime: 60,
      currentLocation: 'Block C',
      currentLocationStart: START,
      locationHistory: [{ location: 'Block A', start: 1, end: 2 }],
      patientHistory: [{ patientId: 7, start: 3, end: 4 }],
      patientAssignments: [],
    });
    expect(migrateStoredData()).toBe(false);
  });

  test('gleichnamige RTMs älterer Versionen erhalten eigene Namen', () => {
    const createRtm = (id, patientInput) => ({ id, name: 'RTW Extern', status: 3, patientInput });
    store({
      patients: [
        createPatient(1, { status: 'disponiert', rtm: ['RTW Extern'] }),
        createPatient(2, { status: 'disponiert', rtm: ['RTW Extern', 'RTW Extern'] }),
      ],
      trupps: [],
      rtms: [createRtm('a', 1), createRtm('b', 2), createRtm('c', 2)],
    });
    migrateStoredData();
    expect(stored('rtms').map(({ name }) => name)).toEqual(['RTW Extern', 'RTW Extern 2', 'RTW Extern 3']);
    expect(patient(1).rtm).toEqual(['RTW Extern']);
    expect([...patient(2).rtm].sort()).toEqual(['RTW Extern 2', 'RTW Extern 3']);

    // Der Abgleich hat danach nichts mehr zu korrigieren
    expect(reconcileAssignments()).toBe(false);
    expect(migrateStoredData()).toBe(false);
  });

  test('freie Namen für gleichnamige externe RTMs', () => {
    expect(createUniqueUnitName([], 'RTW Extern')).toBe('RTW Extern');
    expect(createUniqueUnitName([{ name: 'RTW Extern' }, { name: 'RTW Extern 2' }], 'RTW Extern')).toBe('RTW Extern 3');
  });
});

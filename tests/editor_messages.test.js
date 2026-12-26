/**
 * @jest-environment jsdom
 */

const { SHARED_SCRIPTS, loadScripts } = require('./helpers/loadScripts');

describe('Nachrichten des Patientendialogs', () => {
  const patient = { id: 1, status: 'gemeldet', history: [] };
  const origin = window.location.origin;
  let tracker;

  beforeAll(() => {
    loadScripts(...SHARED_SCRIPTS, 'categories.js', 'keyword_modal.js');
    window.showEditModal = jest.fn();
    window.savePatientEdit = jest.fn();
    document.body.appendChild(document.createElement('iframe'));
    tracker = document.querySelector('iframe').contentWindow;
  });

  beforeEach(() => jest.clearAllMocks());

  describe('Hauptseite', () => {
    const open = (event) =>
      handleEditorMessage({ data: { type: 'openPatientEditor', patient }, source: tracker, origin, ...event });

    test('öffnet den Dialog für einen eigenen Tracker', () => {
      open({});
      expect(showEditModal).toHaveBeenCalledWith(patient);
    });

    test.each([
      ['einem fremden Fenster', { source: {} }],
      ['einem fremden Ursprung', { origin: 'https://example.com' }],
      ['einer ungültigen ID', { data: { type: 'openPatientEditor', patient: { id: '<b>1</b>' } } }],
      ['einer Nachricht ohne Inhalt', { data: null }],
    ])('ignoriert Nachrichten mit %s', (_, event) => {
      open(event);
      expect(showEditModal).not.toHaveBeenCalled();
    });
  });

  describe('Tracker', () => {
    const parent = { postMessage: jest.fn() };
    const save = (event) =>
      handleEditorMessage({
        data: { type: 'patientEdited', patientId: 1, changes: {} }, source: parent, origin, ...event,
      });

    beforeAll(() => Object.defineProperty(window, 'parent', { value: parent, configurable: true }));
    beforeEach(() => {
      localStorage.setItem('patients', JSON.stringify([patient]));
      openEditModal(1);
    });
    afterEach(() => save({})); // Anfrage verbrauchen

    test('speichert die Antwort auf die eigene Anfrage genau einmal', () => {
      expect(parent.postMessage).toHaveBeenCalledWith({ type: 'openPatientEditor', patient }, origin);
      save({});
      save({});
      expect(savePatientEdit).toHaveBeenCalledTimes(1);
    });

    test.each([
      ['einem fremden Fenster', { source: {} }],
      ['einem fremden Ursprung', { origin: 'https://example.com' }],
      ['einem nicht angefragten Patienten', { data: { type: 'patientEdited', patientId: 2, changes: {} } }],
    ])('ignoriert Nachrichten mit %s', (_, event) => {
      save(event);
      expect(savePatientEdit).not.toHaveBeenCalled();
    });
  });
});

/**
 * @jest-environment jsdom
 */

const { SHARED_SCRIPTS, loadScripts, store } = require('./helpers/loadScripts');

const patients = [
  { id: 1, status: 'Entlassen', discharge: 'nach Hause', team: [], history: [] },
  { id: 2, status: 'in Behandlung', team: ['Alpha'], suggestedResources: ['Trupp', 'RTW'], history: [] },
  { id: 3, status: 'gemeldet', diagnosis: '<b>Sturz</b>', team: [], history: [] },
  { id: 4, status: 'Behandlung in UHS', team: [], history: [] },
];

describe('Patiententabelle', () => {
  beforeAll(() => {
    window.scrollTo = jest.fn();
    window.HTMLElement.prototype.scrollIntoView = jest.fn();
    loadScripts(
      'status_options.js', ...SHARED_SCRIPTS, 'categories.js', 'logic_patient.js', 'logic_trupp.js',
      'context_menu.js', 'render_units.js', 'render_patients.js', 'modal.js'
    );
  });

  beforeEach(() => {
    localStorage.clear();
    store({
      patients,
      trupps: [
        { id: 'a', name: 'Alpha', status: 4, patientAssignments: [{ patientId: 2, since: 1 }] },
        { id: 'b', name: 'Bravo', status: 1, patientAssignments: [] },
      ],
      rtms: [],
    });
    document.body.innerHTML = '<div id="activePatients"></div>';
    expandedPatientIds.clear();
    loadPatients();
  });

  const row = (id) => document.querySelector(`tr[data-id="${id}"]`);
  const details = (id) => document.getElementById(`details-${id}`);

  test('sortiert die Patienten in Abschnitte', () => {
    const headers = [...document.querySelectorAll('.section-header h3')].map((h) => h.textContent);
    expect(headers).toEqual(['Aktive Patienten (2)', 'In UHS (1)', 'Entlassen/Transport (1)']);
    const ids = [...document.querySelectorAll('.patient-row')].map((r) => r.dataset.id);
    expect(ids).toEqual(['3', '2', '4', '1']);
  });

  test('blendet entlassene Patienten auf Wunsch aus', () => {
    localStorage.setItem('showDismissedPatients', 'false');
    loadPatients();
    expect(row(1)).toBeNull();
  });

  test('speichert beim Zeichnen nichts', () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    loadPatients(2);
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  test('der Pfeil klappt die Details auf, sie bleiben beim Neuzeichnen offen', () => {
    row(2).querySelector('.expand-btn').click();
    expect(details(2).classList).toContain('open');

    details(2).querySelector('select').value = '';
    store({ patients: patients.map((p) => (p.id === 2 ? { ...p, status: 'verlegt in UHS' } : p)) });
    loadPatients();
    expect(details(2).classList).toContain('open');
    expect(row(2).dataset.status).toBe('verlegt in UHS');

    row(2).querySelector('.expand-btn').click();
    expect(details(2).classList).not.toContain('open');
  });

  test('die Auswahl bietet auch Trupps an, die schon Patienten betreuen (#41)', () => {
    const groups = [...details(3).querySelectorAll('optgroup')].map((group) => [
      group.label,
      [...group.children].map((option) => option.value),
    ]);
    expect(groups).toEqual([
      ['Verfügbar', ['Bravo']],
      ['Betreut bereits Patienten', ['Alpha']],
    ]);
    details(3).querySelector('select').value = 'Alpha';
    details(3).querySelector('.assignment-section button').click();
    expect(row(3).dataset.status).toBe('in Behandlung');
  });

  test('zugewiesene Ressourcen sind als disponiert gekennzeichnet', () => {
    const symbols = [...row(2).querySelectorAll('.disposition-symbol')].map((s) => [s.textContent, s.classList[1]]);
    expect(symbols).toEqual([['T', 'dispatched'], ['RTW', 'required']]);
  });

  test('maskiert HTML in Patientendaten', () => {
    expect(row(3).querySelector('b')).toBeNull();
    expect(row(3).textContent).toContain('<b>Sturz</b>');
  });
});

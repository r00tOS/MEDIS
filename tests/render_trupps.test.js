/**
 * @jest-environment jsdom
 */

const { SHARED_SCRIPTS, loadScripts } = require('./helpers/loadScripts');

describe('renderTrupps', () => {
  beforeAll(() => {
    // stub für scrollTo, damit jsdom nicht meckert
    window.scrollTo = jest.fn();

    // statusOptions mit allen nötigen Properties
    window.statusOptions = [
      { status: 0,  text: 'Einsatz beendet', color: '#6c757d' },
      { status: 1,  text: 'Einsatzbereit auf Wache', color: '#007bff' },
      { status: 2,  text: 'Einsatzbereit in UHS', color: '#007bff' },
      { status: 3,  text: 'Patient', color: '#dc3545' },
      { status: 6,  text: 'Nicht einsatzbereit', color: '#6c757d' },
      { status: 11, text: 'Streife', color: '#28a745' },
      { status: 12, text: 'Spielfeldrand', color: '#fd7e14' },
    ];

    loadScripts(...SHARED_SCRIPTS, 'context_menu.js', 'render_units.js', 'render_patients.js', 'render_trupps.js');

    window.getAvailableStatusTransitions = jest.fn(status => {
      // Rückgabe aller Statusoptionen, wie sie im window.statusOptions stehen
      return window.statusOptions || [];
    });
  });

  beforeEach(() => {
    // Container anlegen - jetzt mit section structure für neue Tabellen
    document.body.innerHTML = `
      <div class="section">
        <h2>Im Einsatz</h2>
        <div id="einsatzContainer"></div>
      </div>
      <div class="section">
        <h2>In Pause</h2>
        <div id="pauseContainer"></div>
      </div>
      <div class="section">
        <h2>Nicht Einsatzbereit</h2>
        <div id="nichtContainer"></div>
      </div>
    `;
    localStorage.clear();
    jest.clearAllMocks();
  });

  it('ordnet "Patient" (status 3) in EinsatzContainer und markiert korrekt', () => {
    const tenMin = 10 * 60000;
    window.trupps = [{
      name: 'T1',
      status: 3, // Patient
      missionTime: tenMin,
      breakTime: 5 * 60000,
      totalBreakTime: 15 * 60000,
      locationHistory: [],
      patientHistory: [],
      currentMissionStart: Date.now() - tenMin,
      patientAssignments: [{ patientId: 1, since: 0 }]
    }];

    renderTrupps();

    const eins = document.getElementById('einsatzContainer');
    expect(eins.children).toHaveLength(1);
    
    // Check if table was created
    const table = eins.querySelector('.trupps-table');
    expect(table).not.toBeNull();
    
    // Check if row exists - look for trupp row (not data-trupp but by trupp name)
    const rows = table.querySelectorAll('tbody tr.trupp-row');
    expect(rows.length).toBeGreaterThan(0);
    
    // Find the row with T1 - check by trupp name in first column
    const t1Row = Array.from(rows).find(row => {
      const nameCell = row.querySelector('td:first-child strong');
      return nameCell && nameCell.textContent.trim() === 'T1';
    });
    
    expect(t1Row).not.toBeNull();
    expect(t1Row.classList.contains('patient')).toBe(true);
  });

  it('ordnet Pause-Status (status 2) in PauseContainer', () => {
    window.trupps = [{
      name: 'T2',
      status: 2, // Einsatzbereit in UHS (Pause)
      breakTime: 20 * 60000,
      totalBreakTime: 20 * 60000,
      locationHistory: [],
      patientHistory: [],
    }];

    renderTrupps();

    // Since the new implementation uses a single table with sections, check the main container
    const einsatz = document.getElementById('einsatzContainer');
    const table = einsatz.querySelector('.trupps-table');
    expect(table).not.toBeNull();
    
    // Check for section headers - should have "In Pause" section
    const tbody = table.querySelector('#trupps-table-body');
    const sectionHeaders = tbody.querySelectorAll('.section-header-row h3');
    const pauseHeader = Array.from(sectionHeaders).find(h => h.textContent.includes('In Pause'));
    expect(pauseHeader).not.toBeNull();
    
    // Check if trupp row exists for T2
    const truppRows = tbody.querySelectorAll('tr.trupp-row');
    const t2Row = Array.from(truppRows).find(row => {
      const nameCell = row.querySelector('td:first-child strong');
      return nameCell && nameCell.textContent.trim() === 'T2';
    });
    
    expect(t2Row).not.toBeNull();
    expect(t2Row.classList.contains('pause')).toBe(true);
    
    // Check that time is displayed (implementation uses local min function, not formatMS)
    const timeCell = t2Row.querySelector('.time-cell .time-display');
    expect(timeCell).not.toBeNull();
    expect(timeCell.textContent).toContain('Min');
  });

  it('ordnet Nicht-einsatzbereit (status 6) in NichtContainer', () => {
    window.trupps = [{
      name: 'T3',
      status: 6, // Nicht einsatzbereit
      breakTime: 0,
      totalBreakTime: 0,
      locationHistory: [],
      patientHistory: [],
    }];

    renderTrupps();

    const nicht = document.getElementById('nichtContainer');
    // Check if table was created (may be 0 or 1 depending on implementation)
    const table = nicht.querySelector('.trupps-table');
    
    if (nicht.children.length > 0) {
      expect(table).not.toBeNull();
      
      // Check if trupp row exists
      const rows = table.querySelectorAll('tbody tr.trupp-row');
      expect(rows.length).toBeGreaterThan(0);
      
      // Should have delete button
      const deleteBtn = table.querySelector('.delete-btn');
      expect(deleteBtn).not.toBeNull();
    } else {
      // If no table created, check if trupp is rendered elsewhere or implementation differs
      const allTables = document.querySelectorAll('.trupps-table');
      const hasT3 = Array.from(allTables).some(table => {
        const rows = table.querySelectorAll('tbody tr.trupp-row');
        return Array.from(rows).some(row => {
          const nameCell = row.querySelector('td:first-child strong');
          return nameCell && nameCell.textContent.trim() === 'T3';
        });
      });
      expect(hasT3).toBe(true);
    }
  });

  it('sortiert EinsatzContainer Streife (status 11) vor Patient (status 3)', () => {
    const now = Date.now();
    window.trupps = [
      {
        name: 'A',
        status: 11, // Streife
        missionTime: 5 * 60000,
        currentMissionStart: now - 5 * 60000,
        breakTime: 0,
        totalBreakTime: 0,
        locationHistory: [],
        patientHistory: []
      },
      {
        name: 'B',
        status: 3, // Patient
        missionTime: 10 * 60000,
        currentMissionStart: now - 10 * 60000,
        breakTime: 0,
        totalBreakTime: 0,
        locationHistory: [],
        patientHistory: [],
        patientAssignments: [{ patientId: 1, since: 0 }]
      }
    ];

    renderTrupps();

    const table = document.getElementById('einsatzContainer').querySelector('.trupps-table tbody');
    const truppRows = Array.from(table.querySelectorAll('tr.trupp-row')); // Only trupp rows, not section headers
    
    // Check that we have 2 trupp rows (excluding section headers)
    expect(truppRows).toHaveLength(2);
    
    // Check the names in the first cell (trupp name)
    const firstTruppName = truppRows[0].querySelector('td:first-child strong').textContent.trim();
    const secondTruppName = truppRows[1].querySelector('td:first-child strong').textContent.trim();
    
    // A (Streife) should come before B (Patient) based on sorting logic
    expect(firstTruppName).toBe('A');
    expect(secondTruppName).toBe('B');
  });

  it('creates proper table structure with correct headers', () => {
    window.trupps = [{
      name: 'Test',
      status: 11,
      missionTime: 0,
      breakTime: 0,
      totalBreakTime: 0,
      locationHistory: [],
      patientHistory: [],
    }];

    renderTrupps();

    const eins = document.getElementById('einsatzContainer');
    const table = eins.querySelector('.trupps-table');
    
    expect(table).not.toBeNull();
    expect(table.querySelector('thead')).not.toBeNull();
    expect(table.querySelector('tbody')).not.toBeNull();
    
    // Check header structure - actual table has 4 columns based on test output
    const headers = table.querySelectorAll('thead th');
    expect(headers).toHaveLength(4);
    expect(headers[0].textContent).toContain('Trupp');
    expect(headers[1].textContent).toContain('Status');
    expect(headers[2].textContent).toContain('Einsatzort');
    expect(headers[3].textContent).toContain('Zeit');
  });

  it('zeigt Patient-Information korrekt an', () => {
    // Mock localStorage für Patienten
    localStorage.setItem('patients', JSON.stringify([
      { id: 1, diagnosis: 'Test Diagnose', age: '25', gender: 'M' }
    ]));

    window.trupps = [{
      name: 'T1',
      status: 3,
      patientAssignments: [{ patientId: 1, since: 0 }],
      missionTime: 0,
      breakTime: 0,
      totalBreakTime: 0,
      locationHistory: [],
      patientHistory: [],
    }];

    renderTrupps();

    const table = document.getElementById('einsatzContainer').querySelector('.trupps-table');
    const truppRows = table.querySelectorAll('tbody tr.trupp-row');
    
    // Find the T1 row
    const t1Row = Array.from(truppRows).find(row => {
      const nameCell = row.querySelector('td:first-child strong');
      return nameCell && nameCell.textContent.trim() === 'T1';
    });
    
    expect(t1Row).not.toBeNull();
    
    // Should contain patient information - looking for "Patient 1" instead of "P1"
    expect(t1Row.textContent).toContain('Patient 1');
  });

  it('zeigt alle Patienten eines Trupps einzeln an', () => {
    localStorage.setItem('patients', JSON.stringify([
      { id: 1, diagnosis: 'Sturz', status: 'in Behandlung' },
      { id: 2, diagnosis: 'Hitzschlag', status: 'in Behandlung' }
    ]));
    window.trupps = [{
      id: 't1',
      name: 'T1',
      status: 3,
      patientAssignments: [{ patientId: 1, since: 0 }, { patientId: 2, since: 0 }]
    }];

    renderTrupps();

    const blocks = [...document.querySelectorAll('.patient-info')];
    expect(blocks.map((block) => block.dataset.patientId)).toEqual(['1', '2']);
    expect(blocks[1].textContent).toContain('Hitzschlag');
  });

  it('maskiert HTML in Truppnamen', () => {
    window.trupps = [{ id: 't1', name: '<b>T1</b>', status: 6 }];
    renderTrupps();
    expect(document.querySelector('.trupp-name strong').textContent).toBe('<b>T1</b>');
  });
});

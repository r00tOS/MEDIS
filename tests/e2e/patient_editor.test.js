/**
 * @jest-environment puppeteer
 */

describe('Patientendaten im Vollbild (#37)', () => {
  let tracker;

  beforeAll(async () => {
    // Die Karte lädt Leaflet aus dem Internet und wird hier nicht gebraucht
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      if (request.url().endsWith('/sites/map.html')) request.respond({ body: '' });
      else request.continue();
    });
  });

  beforeEach(async () => {
    await page.goto('http://localhost:3000/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    const frame = await page.waitForSelector('#patientTrackerFrame');
    tracker = await frame.contentFrame();
    await tracker.waitForSelector('#btnNewPatient');
    await tracker.click('#btnNewPatient');
    await page.waitForSelector('#keywordModal', { visible: true });
  });

  it('überdeckt die ganze Hauptseite', async () => {
    const { modal, viewport } = await page.evaluate(() => {
      const { width, height } = document.querySelector('#keywordModal .modal-content').getBoundingClientRect();
      return { modal: { width, height }, viewport: { width: innerWidth, height: innerHeight } };
    });
    expect(modal).toEqual(viewport);
    expect(await tracker.$eval('#keywordModal', (element) => element.style.display)).toBe('none');
  });

  it('speichert die Eingaben beim Patienten', async () => {
    await page.type('#editAge', '42');
    await page.click('#categoryList .item');
    await page.click('#keywordList .item');
    await page.click('#keywordModal .btn-primary');
    await tracker.waitForFunction(() => document.querySelector('.patient-row').textContent.includes('42'));

    const [patient] = await page.evaluate(() => JSON.parse(localStorage.getItem('patients')));
    expect(patient).toMatchObject({ id: 1, age: '42', diagnosis: 'Reanimation' });
    expect(await page.$eval('#keywordModal', (element) => element.style.display)).toBe('none');
  });

  it('lässt sich mit der Tastatur ausfüllen', async () => {
    await page.keyboard.type('42');
    await page.keyboard.press('Tab');
    await page.keyboard.press('w');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Innenstadt');
    await page.keyboard.press('Enter');
    await tracker.waitForFunction(() => document.querySelector('.patient-row').textContent.includes('Innenstadt'));

    const [patient] = await page.evaluate(() => JSON.parse(localStorage.getItem('patients')));
    expect(patient).toMatchObject({ age: '42', gender: 'W', location: 'Innenstadt' });
  });

  it('überschreibt keine Werte, die inzwischen woanders geändert wurden', async () => {
    await page.type('#editLocation', 'Bühne');
    await tracker.evaluate(() => applyPatientChanges(1, { age: '42', remarks: 'Allergie' }));
    await page.click('#keywordModal .btn-primary');
    await tracker.waitForFunction(() => document.querySelector('.patient-row').textContent.includes('Bühne'));

    const [patient] = await page.evaluate(() => JSON.parse(localStorage.getItem('patients')));
    expect(patient).toMatchObject({ age: '42', location: 'Bühne', remarks: 'Allergie' });
  });
});

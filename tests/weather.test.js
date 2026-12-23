/**
 * @jest-environment jsdom
 */

const { formatTime, escapeHtml } = require('../scripts/utils.js');
Object.assign(global, { formatTime, escapeHtml });

document.body.innerHTML = '<section id="weather"></section>';
const { getWeatherWarnings, getWeatherCondition, setWeatherLocation, updateWeather, renderWeather } =
  require('../scripts/weather.js');

const HOUR = 3600000;
const now = new Date(2026, 6, 1, 12, 20).getTime();
const fullHour = new Date(2026, 6, 1, 12, 0).getTime();

const CALM = {
  temperature_2m: 20,
  apparent_temperature: 20,
  precipitation: 0,
  snowfall: 0,
  wind_gusts_10m: 10,
  weather_code: 1,
};

/** Erzeugt eine Zeitreihe wie Open-Meteo. overrides: { Index: { Größe: Wert } } */
function createSeries(start, step, count, values, overrides = {}) {
  const rows = Array.from({ length: count }, (_, i) => ({
    time: (start + i * step) / 1000,
    ...values,
    ...overrides[i],
  }));
  return Object.fromEntries(Object.keys(rows[0]).map((key) => [key, rows.map((row) => row[key])]));
}

/** Erzeugt eine Antwort von Open-Meteo. Index 0 liegt jeweils schon in der Vergangenheit. */
function createForecast({ hourly = {}, quarters = {}, current = {} } = {}) {
  const hourlyValues = { ...CALM, precipitation_probability: 10, uv_index: 2, is_day: 1 };
  return {
    current: { ...CALM, is_day: 1, ...current },
    hourly: createSeries(fullHour, HOUR, 7, hourlyValues, hourly),
    minutely_15: createSeries(fullHour + HOUR / 4, HOUR / 4, 6, CALM, quarters),
  };
}

const summarize = (forecast) =>
  getWeatherWarnings(forecast, now).map(({ title, level, isAcute, text }) => ({ title, level, isAcute, text }));

describe('Wetterwarnungen (#40)', () => {
  test('ruhiges Wetter ergibt keine Warnung', () => {
    expect(getWeatherWarnings(createForecast(), now)).toEqual([]);
  });

  test('Starkregen in der Vorhersage nennt Menge und Beginn', () => {
    const forecast = createForecast({ hourly: { 3: { precipitation: 16 }, 4: { precipitation: 18.4 } } });
    expect(summarize(forecast)).toEqual([
      { title: 'Starkregen', level: 'warning', isAcute: false, text: 'bis 18,4 mm pro Stunde, ab ca. 14:00 Uhr' },
    ]);
  });

  test('die Summe der nächsten vier Viertelstunden löst eine akute Warnung aus', () => {
    const quarters = { 1: { precipitation: 7 }, 2: { precipitation: 7 }, 3: { precipitation: 7 }, 4: { precipitation: 7 } };
    expect(summarize(createForecast({ quarters }))).toEqual([
      { title: 'Starkregen', level: 'danger', isAcute: true, text: 'bis 28 mm pro Stunde, innerhalb der nächsten Stunde' },
    ]);
  });

  test('bereits gefallener Regen der laufenden Stunde löst keine Warnung aus', () => {
    expect(summarize(createForecast({ hourly: { 1: { precipitation: 18, uv_index: 7 } } }))).toEqual([
      { title: 'Hohe UV-Strahlung', level: 'warning', isAcute: false, text: 'UV-Index bis 7, ab ca. 12:20 Uhr' },
    ]);
  });

  test('stärkerer Schneefall verdeckt gefrierenden Regen nicht', () => {
    const quarters = { 1: { weather_code: 66 }, 2: { weather_code: 73 } };
    expect(summarize(createForecast({ quarters }))).toMatchObject([{ title: 'Glätte', level: 'danger', isAcute: true }]);
  });

  test('vergangene Werte und Werte nach mehr als fünf Stunden zählen nicht', () => {
    const storm = { wind_gusts_10m: 90 };
    expect(summarize(createForecast({ hourly: { 0: storm, 6: storm }, quarters: { 0: storm, 5: storm } }))).toEqual([]);
  });

  test.each([
    ['Hitze', { apparent_temperature: 32 }, 'warning'],
    ['Hitze', { apparent_temperature: 38 }, 'danger'],
    ['Hohe UV-Strahlung', { uv_index: 6 }, 'warning'],
    ['Hohe UV-Strahlung', { uv_index: 8 }, 'danger'],
    ['Schneefall', { snowfall: 0.3 }, 'warning'],
    ['Starker Wind', { wind_gusts_10m: 65 }, 'danger'],
    ['Strenger Frost', { temperature_2m: -10 }, 'warning'],
    ['Gewitter', { weather_code: 95 }, 'warning'],
    ['Gewitter', { weather_code: 99 }, 'danger'],
    ['Glätte', { weather_code: 66 }, 'danger'],
    ['Glätte', { temperature_2m: 0, precipitation: 0.4 }, 'warning'],
  ])('%s bei %o', (title, values, level) => {
    expect(summarize(createForecast({ hourly: { 2: values } }))).toEqual([expect.objectContaining({ title, level })]);
  });

  test('akute und schwere Warnungen stehen vorn', () => {
    const forecast = createForecast({
      hourly: { 2: { precipitation: 15, uv_index: 9 } },
      quarters: { 2: { wind_gusts_10m: 55 } },
    });
    expect(summarize(forecast).map(({ title }) => title)).toEqual(['Starker Wind', 'Hohe UV-Strahlung', 'Starkregen']);
  });

  test('fehlende Werte führen nicht zu Warnungen', () => {
    const empty = { uv_index: null, precipitation: null, wind_gusts_10m: null, temperature_2m: null };
    expect(getWeatherWarnings(createForecast({ hourly: { 1: empty }, quarters: { 1: empty } }), now)).toEqual([]);
  });
});

test('die Wetterlage unterscheidet Tag und Nacht', () => {
  expect(getWeatherCondition({ weather_code: 0, is_day: 1 })).toEqual({ icon: '☀️', text: 'klar' });
  expect(getWeatherCondition({ weather_code: 0, is_day: 0 })).toEqual({ icon: '🌙', text: 'klar' });
  expect(getWeatherCondition({ weather_code: 82, is_day: 0 })).toEqual({ icon: '🌦️', text: 'Regenschauer' });
});

describe('Wetterkarte (#40)', () => {
  const panel = () => document.getElementById('weather');
  const KIEL = { name: 'Kiel, Deutschland', latitude: 54.32133, longitude: 10.13489 };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now);
    localStorage.clear();
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => createForecast() });
  });
  afterEach(() => jest.useRealTimers());

  test('ohne Standort wird gefragt und nichts übertragen', async () => {
    await updateWeather();
    expect(fetch).not.toHaveBeenCalled();
    expect(panel().querySelector('#weatherLocationForm')).not.toBeNull();
  });

  test('überträgt den gerundeten Standort und zeigt fünf Stunden', async () => {
    await setWeatherLocation(KIEL);
    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(url.searchParams.get('latitude')).toBe('54.32');
    expect(url.searchParams.get('longitude')).toBe('10.13');
    expect(panel().querySelectorAll('.weather-hour')).toHaveLength(5);
    expect(panel().textContent).toContain('Wetter: Kiel, Deutschland');
    expect(panel().textContent).toContain('Keine Warnungen');
  });

  test('fragt erst nach 15 Minuten erneut ab', async () => {
    await setWeatherLocation(KIEL);
    jest.setSystemTime(now + 14 * 60000);
    await updateWeather();
    expect(fetch).toHaveBeenCalledTimes(1);
    jest.setSystemTime(now + 15 * 60000);
    await updateWeather();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('ohne Verbindung bleibt die letzte Vorhersage mit Hinweis stehen', async () => {
    await setWeatherLocation(KIEL);
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    jest.setSystemTime(now + 20 * 60000);
    await updateWeather();
    expect(panel().textContent).toContain('nicht erreichbar');
    expect(panel().querySelectorAll('.weather-hour')).toHaveLength(5);
  });

  test('eine veraltete Vorhersage gibt keine Entwarnung', async () => {
    await setWeatherLocation(KIEL);
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    jest.setSystemTime(now + 8 * HOUR);
    await updateWeather();
    expect(panel().textContent).toContain('Die Vorhersage ist veraltet');
    expect(panel().textContent).not.toContain('Keine Warnungen');
  });

  test('der Fehlerhinweis verschwindet, wenn eine andere Seite neue Daten geladen hat', async () => {
    await setWeatherLocation(KIEL);
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    jest.setSystemTime(now + 20 * 60000);
    await updateWeather();
    const weather = JSON.parse(localStorage.getItem('weather'));
    localStorage.setItem('weather', JSON.stringify({ ...weather, fetchedAt: Date.now() }));
    await updateWeather();
    expect(panel().textContent).not.toContain('nicht erreichbar');
  });

  test('Ortsnamen werden maskiert', async () => {
    await setWeatherLocation({ ...KIEL, name: '<img src=x>' });
    expect(panel().querySelector('img')).toBeNull();
  });

  test('die Suche bietet gefundene Orte zur Auswahl an', async () => {
    renderWeather();
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ results: [{ name: 'Kiel', admin1: 'Schleswig-Holstein', country: 'Deutschland', latitude: 54.3, longitude: 10.1 }] }),
    });
    panel().querySelector('#weatherLocationName').value = 'Kiel';
    panel().querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await jest.advanceTimersByTimeAsync(0);
    const button = panel().querySelector('#weatherLocationResults button');
    expect(button.textContent).toBe('Kiel, Schleswig-Holstein, Deutschland');
    button.click();
    await jest.advanceTimersByTimeAsync(0);
    expect(panel().querySelectorAll('.weather-hour')).toHaveLength(5);
  });
});

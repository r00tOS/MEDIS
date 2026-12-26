/**
 * Wetterkarte für Übersichts-Dashboard und Auswertung: aktuelles Wetter,
 * Vorhersage für fünf Stunden, Warnungen und Empfehlungen.
 *
 * Die Daten kommen von Open-Meteo (https://open-meteo.com/en/docs). Übertragen
 * wird nur der gewählte Standort, auf etwa einen Kilometer gerundet. Ohne
 * gewählten Standort findet keine Abfrage statt.
 */

const WEATHER_KEY = "weather";
const WEATHER_MAX_AGE = 15 * 60000;
const FORECAST_HOURS = 5;
const QUARTERS_PER_HOUR = 4;

/** Wetterlagen nach WMO-Code. Es gilt der letzte Eintrag, dessen Code nicht größer ist. */
const WEATHER_CONDITIONS = [
  { code: 0, icon: "☀️", nightIcon: "🌙", text: "klar" },
  { code: 1, icon: "🌤️", nightIcon: "🌙", text: "überwiegend klar" },
  { code: 2, icon: "⛅", text: "wolkig" },
  { code: 3, icon: "☁️", text: "bedeckt" },
  { code: 45, icon: "🌫️", text: "Nebel" },
  { code: 51, icon: "🌦️", text: "Nieselregen" },
  { code: 56, icon: "🧊", text: "gefrierender Nieselregen" },
  { code: 61, icon: "🌧️", text: "Regen" },
  { code: 66, icon: "🧊", text: "gefrierender Regen" },
  { code: 71, icon: "🌨️", text: "Schneefall" },
  { code: 80, icon: "🌦️", text: "Regenschauer" },
  { code: 85, icon: "🌨️", text: "Schneeschauer" },
  { code: 95, icon: "⛈️", text: "Gewitter" },
];

/** WMO-Codes für gefrierenden Regen und Nieselregen. */
const FREEZING_RAIN_CODES = [56, 57, 66, 67];

/**
 * Warnungen. getValue liefert die Größe einer Stunde, ab "warning" bzw. "danger"
 * wird gewarnt. Die Schwellen für Regen, Wind, Schnee und Frost folgen den
 * Warnkriterien des Deutschen Wetterdienstes (Schnee: 5 cm in 6 Stunden, hier
 * als etwa 1 cm pro Stunde), die für Hitze seinen Warnstufen bei gefühlten 32
 * und 38 °C. Der UV-Index folgt der Einstufung hoch (6) und sehr hoch (8) des
 * Bundesamts für Strahlenschutz.
 */
const WEATHER_WARNINGS = [
  {
    icon: "⛈️",
    title: "Gewitter",
    getValue: (hour) => hour.weather_code,
    warning: 95,
    danger: 96, // mit Hagel oder schwer
    advice: "Trupps im Freien in Gebäude oder Fahrzeuge holen.",
  },
  {
    icon: "🌧️",
    title: "Starkregen",
    getValue: (hour) => hour.precipitation,
    format: (value) => `bis ${formatNumber(value, 1)} mm pro Stunde`,
    warning: 15,
    danger: 25,
    advice: "Regenschutz bereithalten, Material trocken lagern und längere Anfahrten einplanen.",
  },
  {
    icon: "💨",
    title: "Starker Wind",
    getValue: (hour) => hour.wind_gusts_10m,
    format: (value) => `Böen bis ${formatNumber(value)} km/h`,
    warning: 50,
    danger: 65,
    advice: "Zelte und lose Gegenstände sichern, Abstand zu Bäumen und Aufbauten halten.",
  },
  {
    icon: "🌨️",
    title: "Schneefall",
    getValue: (hour) => hour.snowfall,
    format: (value) => `bis ${formatNumber(value, 1)} cm pro Stunde`,
    warning: 0.1,
    danger: 1,
    advice: "Längere Anfahrten und Transporte einplanen, Zugänge räumen.",
  },
  {
    icon: "🧊",
    title: "Glätte",
    getValue: (hour) => {
      if (hour.has_freezing_rain || FREEZING_RAIN_CODES.includes(hour.weather_code)) return 2;
      return hour.temperature_2m <= 0 && hour.precipitation > 0 ? 1 : 0;
    },
    warning: 1,
    danger: 2, // gefrierender Regen
    advice: "Wege streuen und mit mehr Stürzen rechnen.",
  },
  {
    icon: "🥵",
    title: "Hitze",
    getValue: (hour) => hour.apparent_temperature,
    format: (value) => `gefühlt bis ${formatNumber(value)} °C`,
    warning: 32,
    danger: 38,
    advice: "Einsatzzeit verkürzen, Getränke bereitstellen und Pausen in den Schatten legen.",
  },
  {
    icon: "🥶",
    title: "Strenger Frost",
    getValue: (hour) => -hour.temperature_2m,
    format: (value) => `bis ${formatNumber(-value)} °C`,
    warning: 10,
    danger: Infinity,
    advice: "Einsatzzeit verkürzen, Aufwärmpausen und Wärmeerhalt für Patienten einplanen.",
  },
  {
    icon: "🕶️",
    title: "Hohe UV-Strahlung",
    getValue: (hour) => hour.uv_index,
    format: (value) => `UV-Index bis ${formatNumber(value)}`,
    warning: 6,
    danger: 8,
    advice: "Sonnenschutz tragen und Standorte in den Schatten verlegen.",
  },
];

/** Fehlertext der letzten Abfrage oder leerer Text. */
let weatherError = "";
/** true, solange ein anderer Standort gewählt wird. */
let isChoosingLocation = false;

// ---------------------------------------------------------------------------
// Daten
// ---------------------------------------------------------------------------

/**
 * Formatiert eine Zahl in deutscher Schreibweise.
 * @param {number|null} value - Zahl. Open-Meteo liefert null für fehlende Werte.
 * @param {number} [digits] - Höchstzahl der Nachkommastellen.
 * @returns {string} Formatierte Zahl oder "–".
 */
function formatNumber(value, digits = 0) {
  if (typeof value !== "number") return "–";
  const text = value.toLocaleString("de-DE", { maximumFractionDigits: digits });
  return text === "-0" ? "0" : text;
}

/**
 * Liest Standort und letzte Vorhersage aus dem localStorage.
 * @returns {{location?: Object, fetchedAt?: number, forecast?: Object}} Gespeicherter Stand.
 */
function readWeather() {
  try {
    return JSON.parse(localStorage.getItem(WEATHER_KEY)) || {};
  } catch {
    return {};
  }
}

/**
 * Speichert Standort und Vorhersage.
 * @param {Object} weather - Neuer Stand.
 * @returns {void}
 */
function writeWeather(weather) {
  localStorage.setItem(WEATHER_KEY, JSON.stringify(weather));
}

/**
 * Ruft eine Adresse ab und liefert die JSON-Antwort.
 * @param {string} url - Adresse ohne Parameter.
 * @param {Object<string, string|number>} params - Parameter.
 * @returns {Promise<Object>} Antwort.
 */
async function fetchJson(url, params) {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/**
 * Ruft die Vorhersage für einen Standort ab.
 * @param {{latitude: number, longitude: number}} location - Standort.
 * @returns {Promise<Object>} Antwort von Open-Meteo.
 */
function fetchForecast({ latitude, longitude }) {
  const shared = "temperature_2m,apparent_temperature,precipitation,snowfall,wind_gusts_10m,weather_code";
  return fetchJson("https://api.open-meteo.com/v1/forecast", {
    latitude,
    longitude,
    current: `${shared},is_day`,
    minutely_15: shared,
    hourly: `${shared},precipitation_probability,uv_index,is_day`,
    timeformat: "unixtime",
    // Zwei Werte mehr: der erste ist schon vergangen, und die Daten gelten 15 Minuten lang
    forecast_hours: FORECAST_HOURS + 2,
    forecast_minutely_15: QUARTERS_PER_HOUR + 2,
  });
}

/**
 * Sucht Orte nach ihrem Namen.
 * @param {string} name - Ortsname oder Postleitzahl.
 * @returns {Promise<Array<{name: string, latitude: number, longitude: number}>>} Gefundene Orte.
 */
async function searchLocations(name) {
  const { results = [] } = await fetchJson("https://geocoding-api.open-meteo.com/v1/search", {
    name,
    count: 5,
    language: "de",
  });
  return results.map((place) => ({
    name: [place.name, place.admin1, place.country].filter(Boolean).join(", "),
    latitude: place.latitude,
    longitude: place.longitude,
  }));
}

/**
 * Wandelt eine Zeitreihe von Open-Meteo in eine Liste zukünftiger Werte um.
 * @param {Object<string, number[]>} series - Spalten mit den Werten je Größe.
 * @param {number} now - Aktueller Zeitpunkt.
 * @returns {Object[]} Ein Objekt je Zeitpunkt, time in Millisekunden.
 */
function getUpcomingRows(series, now) {
  return series.time
    .map((_, index) => {
      const row = Object.fromEntries(Object.entries(series).map(([key, values]) => [key, values[index]]));
      return { ...row, time: row.time * 1000 };
    })
    .filter(({ time }) => time > now);
}

/**
 * Fasst die nächsten vier Viertelstunden zu einer Stunde zusammen.
 * @param {Object[]} quarters - Kommende Viertelstunden.
 * @returns {Object|null} Werte der nächsten Stunde oder null ohne Daten.
 */
function summarizeNextHour(quarters) {
  const nextHour = quarters.slice(0, QUARTERS_PER_HOUR);
  if (nextHour.length === 0) return null;
  const sum = (key) => nextHour.reduce((total, quarter) => total + quarter[key], 0);
  const max = (key) => Math.max(...nextHour.map((quarter) => quarter[key]));
  return {
    precipitation: sum("precipitation"),
    snowfall: sum("snowfall"),
    wind_gusts_10m: max("wind_gusts_10m"),
    apparent_temperature: max("apparent_temperature"),
    temperature_2m: Math.min(...nextHour.map((quarter) => quarter.temperature_2m)),
    weather_code: max("weather_code"),
    // Der höchste Code kann gefrierenden Regen verdecken
    has_freezing_rain: nextHour.some((quarter) => FREEZING_RAIN_CODES.includes(quarter.weather_code)),
    time: nextHour.at(-1).time,
  };
}

/**
 * Ermittelt die Warnungen für die nächsten Stunden.
 * @param {Object} forecast - Antwort von Open-Meteo.
 * @param {number} now - Aktueller Zeitpunkt.
 * @returns {Array<{level: string, isAcute: boolean, icon: string, title: string, text: string, advice: string}>}
 *   Warnungen, akute und schwere zuerst.
 */
function getWeatherWarnings(forecast, now) {
  const hours = getUpcomingRows(forecast.hourly, now).slice(0, FORECAST_HOURS);
  const nextHour = summarizeNextHour(getUpcomingRows(forecast.minutely_15, now));
  // Die Mengen der laufenden Stunde enthalten bereits gefallenen Regen. Decken die
  // Viertelstunden ihren Rest ab, zählt von ihr nur der UV-Index, der dort fehlt.
  if (nextHour && hours.length > 0 && nextHour.time >= hours[0].time) {
    hours[0] = { time: hours[0].time, uv_index: hours[0].uv_index };
  }

  return WEATHER_WARNINGS.flatMap(({ icon, title, getValue, format, warning, danger, advice }) => {
    // Fehlende Werte, z. B. der UV-Index im 15-Minuten-Raster, ergeben keine Warnung
    const isReached = (hour) => hour !== null && getValue(hour) >= warning;
    const isAcute = isReached(nextHour);
    const affected = [nextHour, ...hours].filter(isReached);
    if (affected.length === 0) return [];

    const value = Math.max(...affected.map(getValue));
    const start = isAcute ? "innerhalb der nächsten Stunde" : `ab ca. ${formatTime(Math.max(now, getHourStart(hours.find(isReached))))} Uhr`;
    const text = [format?.(value), start].filter(Boolean).join(", ");
    return [{ level: value >= danger ? "danger" : "warning", isAcute, icon, title, text, advice }];
  }).sort((a, b) => b.isAcute - a.isAcute || (b.level === "danger") - (a.level === "danger"));
}

/**
 * Liefert den Beginn einer Vorhersagestunde. Open-Meteo gibt Mengen für die
 * Stunde vor dem Zeitpunkt an.
 * @param {{time: number}} hour - Stunde der Vorhersage.
 * @returns {number} Zeitstempel.
 */
function getHourStart(hour) {
  return hour.time - 60 * 60000;
}

/**
 * Liefert Symbol und Text der Wetterlage.
 * @param {{weather_code: number, is_day: number}} hour - Aktuelle Werte oder Stunde der Vorhersage.
 * @returns {{icon: string, text: string}} Wetterlage.
 */
function getWeatherCondition({ weather_code: code, is_day: isDay }) {
  const { icon, nightIcon, text } = WEATHER_CONDITIONS.findLast((c) => c.code <= code) || WEATHER_CONDITIONS[0];
  return { icon: (!isDay && nightIcon) || icon, text };
}

// ---------------------------------------------------------------------------
// Darstellung
// ---------------------------------------------------------------------------

/**
 * Zeichnet die Wetterkarte mit dem gespeicherten Stand.
 * @returns {void}
 */
function renderWeather() {
  const container = document.getElementById("weather");
  if (!container) return;
  const { location, fetchedAt, forecast } = readWeather();
  if (!location || isChoosingLocation) {
    // Eingaben im Formular nicht überschreiben
    if (!document.getElementById("weatherLocationForm")) renderLocationForm(container, Boolean(location));
    return;
  }

  container.innerHTML = `
    <h2 class="card-header">Wetter: ${escapeHtml(location.name)}</h2>
    <div class="card-body">
      ${weatherError ? `<div class="alert alert-secondary">${escapeHtml(weatherError)}</div>` : ""}
      ${forecast ? renderForecast(forecast, Date.now()) : weatherError ? "" : "Wetterdaten werden geladen…"}
      <footer class="weather-footer">
        ${fetchedAt ? `Stand ${formatTime(fetchedAt)} Uhr ·` : ""}
        <a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo.com</a> ·
        Aus der Vorhersage berechnet, keine amtlichen Warnungen ·
        <button type="button" id="changeWeatherLocation" class="btn btn-link btn-sm p-0">Standort ändern</button>
      </footer>
    </div>`;
  document.getElementById("changeWeatherLocation").addEventListener("click", () => {
    isChoosingLocation = true;
    renderWeather();
  });
}

/**
 * Erzeugt aktuelles Wetter, Warnungen und die Vorhersage der nächsten Stunden.
 * @param {Object} forecast - Antwort von Open-Meteo.
 * @param {number} now - Aktueller Zeitpunkt.
 * @returns {string} HTML.
 */
function renderForecast(forecast, now) {
  const { current } = forecast;
  const { icon, text } = getWeatherCondition(current);
  const hours = getUpcomingRows(forecast.hourly, now).slice(0, FORECAST_HOURS);
  const warnings = getWeatherWarnings(forecast, now).map(
    (warning) => `
      <div class="alert alert-${warning.level}">
        <strong>${warning.icon} ${warning.isAcute ? "Akut: " : ""}${warning.title}</strong> (${warning.text})<br>
        ${warning.advice}
      </div>`
  );

  const noWarnings =
    hours.length === FORECAST_HOURS
      ? `Keine Warnungen für die nächsten ${FORECAST_HOURS} Stunden.`
      : "Die Vorhersage ist veraltet. Ob Warnungen bestehen, ist nicht bekannt.";

  return `
    <div class="weather-now">
      <span class="weather-icon">${icon}</span>
      <strong>${formatNumber(current.temperature_2m)} °C</strong>
      <span>${text}, gefühlt ${formatNumber(current.apparent_temperature)} °C, Böen ${formatNumber(current.wind_gusts_10m)} km/h</span>
    </div>
    <div class="weather-hours">${hours.map(renderForecastHour).join("")}</div>
    <div class="weather-warnings">
      ${warnings.join("") || noWarnings}
    </div>`;
}

/**
 * Erzeugt eine Stunde der Vorhersage.
 * @param {Object} hour - Werte der Stunde.
 * @returns {string} HTML.
 */
function renderForecastHour(hour) {
  const { icon, text } = getWeatherCondition(hour);
  return `
    <div class="weather-hour">
      <small>${formatTime(getHourStart(hour))} – ${formatTime(hour.time)}</small>
      <span class="weather-icon" title="${text}">${icon}</span>
      <strong>${formatNumber(hour.temperature_2m)} °C</strong>
      <small title="Niederschlag">💧 ${formatNumber(hour.precipitation, 1)} mm (${formatNumber(hour.precipitation_probability)} %)</small>
      <small title="Windböen">💨 ${formatNumber(hour.wind_gusts_10m)} km/h</small>
      <small title="UV-Index">🕶️ UV ${formatNumber(hour.uv_index)}</small>
    </div>`;
}

/**
 * Zeigt das Formular zur Wahl des Standorts.
 * @param {HTMLElement} container - Element der Wetterkarte.
 * @param {boolean} canCancel - true, wenn bereits ein Standort gewählt ist.
 * @returns {void}
 */
function renderLocationForm(container, canCancel) {
  container.innerHTML = `
    <h2 class="card-header">Wetter</h2>
    <div class="card-body">
      <form id="weatherLocationForm" class="weather-location">
        <label for="weatherLocationName">Standort des Einsatzes</label>
        <input class="form-control form-control-sm" type="text" id="weatherLocationName" placeholder="Ort oder PLZ" required />
        <button type="submit" class="btn btn-sm btn-primary">Suchen</button>
        <button type="button" id="useDeviceLocation" class="btn btn-sm btn-outline-primary">📍 Aktuellen Standort verwenden</button>
        ${canCancel ? '<button type="button" id="cancelWeatherLocation" class="btn btn-sm btn-outline-secondary">Abbrechen</button>' : ""}
      </form>
      <div id="weatherLocationResults" class="weather-location"></div>
      <small>Der Standort wird für die Vorhersage an Open-Meteo übertragen, auf etwa einen Kilometer gerundet.</small>
    </div>`;

  document.getElementById("weatherLocationForm").addEventListener("submit", (event) => {
    event.preventDefault();
    showLocationResults(document.getElementById("weatherLocationName").value.trim());
  });
  document.getElementById("useDeviceLocation").addEventListener("click", useDeviceLocation);
  document.getElementById("cancelWeatherLocation")?.addEventListener("click", () => {
    isChoosingLocation = false;
    renderWeather();
  });
}

/**
 * Zeigt einen Hinweis unter dem Formular.
 * @param {string} message - Text.
 * @returns {void}
 */
function showLocationMessage(message) {
  const results = document.getElementById("weatherLocationResults");
  if (results) results.textContent = message;
}

/**
 * Sucht einen Ort und zeigt die Treffer zur Auswahl.
 * @param {string} name - Ortsname oder Postleitzahl.
 * @returns {Promise<void>}
 */
async function showLocationResults(name) {
  if (!name) return;
  showLocationMessage("Suche läuft…");
  try {
    const places = await searchLocations(name);
    showLocationMessage(places.length === 0 ? "Kein Ort gefunden." : "");
    places.forEach((place) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-sm btn-outline-primary";
      button.textContent = place.name;
      button.addEventListener("click", () => setWeatherLocation(place));
      document.getElementById("weatherLocationResults")?.append(button);
    });
  } catch {
    showLocationMessage("Die Ortssuche ist nicht erreichbar.");
  }
}

/**
 * Übernimmt den Standort des Geräts. Der Browser fragt dafür um Erlaubnis.
 * @returns {void}
 */
function useDeviceLocation() {
  if (!navigator.geolocation) {
    showLocationMessage("Dieser Browser kann den Standort nicht ermitteln.");
    return;
  }
  showLocationMessage("Standort wird ermittelt…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      setWeatherLocation({ name: "aktueller Standort", latitude: coords.latitude, longitude: coords.longitude });
    },
    () => showLocationMessage("Der Standort ist nicht verfügbar. Bitte einen Ort eingeben."),
    { timeout: 10000 }
  );
}

// ---------------------------------------------------------------------------
// Aktualisierung
// ---------------------------------------------------------------------------

/**
 * Speichert den Standort und ruft das Wetter dafür ab.
 * @param {{name: string, latitude: number, longitude: number}} place - Gewählter Ort.
 * @returns {Promise<void>}
 */
function setWeatherLocation({ name, latitude, longitude }) {
  const round = (degrees) => Number(degrees.toFixed(2));
  writeWeather({ location: { name, latitude: round(latitude), longitude: round(longitude) } });
  isChoosingLocation = false;
  weatherError = "";
  renderWeather();
  return updateWeather();
}

/**
 * Ruft die Vorhersage neu ab, wenn sie älter als 15 Minuten ist.
 * @returns {Promise<void>}
 */
async function updateWeather() {
  const { location, fetchedAt = 0 } = readWeather();
  if (location && Date.now() - fetchedAt >= WEATHER_MAX_AGE) {
    try {
      const forecast = await fetchForecast(location);
      // Der Standort kann sich während der Abfrage geändert haben
      if (JSON.stringify(readWeather().location) !== JSON.stringify(location)) return;
      writeWeather({ location, fetchedAt: Date.now(), forecast });
      weatherError = "";
    } catch {
      weatherError = "Die Wetterdaten sind gerade nicht erreichbar. Der nächste Versuch folgt in einer Minute.";
    }
  } else {
    weatherError = ""; // Eine andere Seite kann die Daten inzwischen geladen haben
  }
  renderWeather();
}

document.addEventListener("DOMContentLoaded", () => {
  renderWeather();
  updateWeather();
  setInterval(updateWeather, 60000);
});
window.addEventListener("storage", (event) => {
  if (event.key === null || event.key === WEATHER_KEY) renderWeather();
});

// Export für die Tests (Node.js)
if (typeof module !== "undefined" && module.exports) {
  module.exports = { getWeatherWarnings, getWeatherCondition, setWeatherLocation, updateWeather, renderWeather };
}

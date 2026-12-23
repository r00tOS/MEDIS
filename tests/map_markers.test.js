/**
 * @jest-environment jsdom
 */

const { loadScripts, stored } = require('./helpers/loadScripts.js');

const PERSON = '../map/svg/Personen/Person.svg';
const markers = [];
const mapHandlers = {};

/** Kleiner Ersatz für Leaflet, der die Marker mit ihren Ereignissen festhält. */
window.L = {
  map: () => {
    const map = {
      setView: () => map,
      getCenter: () => ({ lat: 1, lng: 2 }),
      getZoom: () => 6,
      on: (name, handler) => (mapHandlers[name] = handler),
      getContainer: () => document.getElementById('map'),
      mouseEventToLatLng: () => ({ lat: 9, lng: 9 }),
    };
    return map;
  },
  control: { zoom: () => ({ addTo: () => {} }) },
  tileLayer: () => ({ addTo: () => {} }),
  divIcon: (options) => options,
  marker: ([lat, lng], { icon }) => {
    const marker = {
      icon,
      position: { lat, lng },
      handlers: {},
      isRemoved: false,
      addTo: () => marker,
      on: (name, handler) => (marker.handlers[name] = handler),
      getLatLng: () => marker.position,
      setIcon: (newIcon) => (marker.icon = newIcon),
      remove: () => (marker.isRemoved = true),
    };
    markers.push(marker);
    return marker;
  },
};

window.symbolLibrary = {
  Personen: { Personen: [{ name: 'Person', url: PERSON }] },
  Gefahren: { Gefahren: [{ name: 'Brand', url: 'brand.svg' }], Weitere: [{ name: 'Brandherd', url: 'herd.svg' }] },
};

const rightClick = () => new MouseEvent('contextmenu', { clientX: 5, clientY: 5 });
const clickMenuItem = (label) => {
  const items = [...document.querySelectorAll('#contextMenu .menu-item')];
  items.find((item) => item.textContent.includes(label)).click();
};
const names = () => stored('mapMarkers').map(({ name }) => name);

beforeAll(() => {
  document.body.innerHTML = `
    <div id="map"></div>
    <input id="symbol-search" /><button id="show-trupps"></button>
    <input type="checkbox" id="toggle-marker-desc" checked /><button id="delete-all-markers"></button>
    <select id="main-categories-dropdown"></select><div id="sub-categories"></div><div id="icons"></div>`;
  localStorage.setItem(
    'mapMarkers',
    JSON.stringify([
      { lat: 1, lng: 1, iconUrl: 'a.svg', name: 'A', descVisible: true },
      { lat: 2, lng: 2, iconUrl: PERSON, name: 'B', descVisible: false },
      { lat: 3, lng: 3, iconUrl: 'c.svg', name: 'C', descVisible: true },
    ])
  );
  window.confirm = () => true;
  jest.useFakeTimers();
  loadScripts('utils.js', 'context_menu.js', 'map.js');
});
afterAll(() => jest.useRealTimers());

test('gespeicherte Marker erscheinen mit ihrer Beschreibung', () => {
  expect(markers.map(({ icon }) => /<span>(.*)<\/span>/.exec(icon.html)?.[1])).toEqual(['A', undefined, 'C']);
});

test('nach dem Löschen eines Markers ändert Verschieben weiter den richtigen', () => {
  markers[0].handlers.contextmenu({ originalEvent: rightClick() });
  clickMenuItem('Löschen');
  expect(markers[0].isRemoved).toBe(true);
  expect(names()).toEqual(['B', 'C']);

  markers[2].position = { lat: 30, lng: 31 };
  markers[2].handlers.dragend();
  expect(stored('mapMarkers')[1]).toEqual(expect.objectContaining({ name: 'C', lat: 30, lng: 31 }));
});

test('der Personen-Typ lässt sich nur bei Personen ändern', () => {
  markers[2].handlers.contextmenu({ originalEvent: rightClick() });
  expect(document.getElementById('contextMenu').textContent).not.toContain('Personen-Typ');

  markers[1].handlers.contextmenu({ originalEvent: rightClick() });
  clickMenuItem('Personen-Typ ändern');
  clickMenuItem('Verletzte Person');
  expect(stored('mapMarkers')[0]).toEqual(
    expect.objectContaining({ name: 'Verletzte Person', iconUrl: '../map/svg/Personen/Verletzte_Person.svg' })
  );
});

test('Rechtsklick auf die Karte erstellt eine Gefahr an dieser Stelle', () => {
  mapHandlers.contextmenu({ latlng: { lat: 7, lng: 8 }, originalEvent: rightClick() });
  clickMenuItem('Gefahr erstellen');
  clickMenuItem('Brand');
  expect(stored('mapMarkers').at(-1)).toEqual({ lat: 7, lng: 8, iconUrl: 'brand.svg', name: 'Brand', descVisible: false });
});

test('Namen werden maskiert', () => {
  window.prompt = () => '<img src=x onerror=alert(1)>';
  markers[2].handlers.contextmenu({ originalEvent: rightClick() });
  clickMenuItem('Name ändern');
  expect(markers[2].icon.html).toContain('&lt;img src=x');
});

test('die Suche findet Symbole in allen Unterkategorien', () => {
  const input = document.getElementById('symbol-search');
  input.value = 'brand';
  input.dispatchEvent(new Event('input'));
  const titles = () => [...document.querySelectorAll('.icon-item')].map(({ title }) => title);
  expect(titles()).toEqual(['Brand', 'Brandherd']);
  input.value = '';
  input.dispatchEvent(new Event('input'));
  expect(titles()).toEqual(['Person']);
});

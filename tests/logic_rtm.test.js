/**
 * @jest-environment jsdom
 */

const { SHARED_SCRIPTS, loadScripts, stored } = require('./helpers/loadScripts');

describe('RTM anlegen', () => {
  const fill = (prefix, ...parts) => {
    document.getElementById('rtmPrefix').value = prefix;
    [1, 2, 3].forEach((i) => (document.getElementById(`rtmPart${i}`).value = parts[i - 1] || ''));
  };

  beforeAll(() => {
    document.body.innerHTML = `
      <div id="rtmCreationModal">
        <select id="rtmPrefix"><option value="florian"></option><option value="christoph"></option></select>
        <div id="rtmStandardInput"><input id="rtmPart1"><input id="rtmPart2"><input id="rtmPart3"></div>
        <div id="rtmSpecialInput"><input id="rtmSpecialPart"></div>
        <div id="rtmSonstigesInput"><input id="rtmSonstigesPart"></div>
        <div id="rtmPreview"></div>
      </div>`;
    loadScripts('status_options.js', ...SHARED_SCRIPTS, 'logic_rtm.js');
    window.renderRTMs = jest.fn();
    window.alert = jest.fn();
  });

  beforeEach(() => localStorage.clear());

  test.each([[[]], [['10']], [['10', '83']]])('eine unvollständige Kennung %j wird abgelehnt', (parts) => {
    fill('florian', ...parts);
    confirmRTMCreation();
    expect(alert).toHaveBeenCalled();
    expect(stored('rtms')).toEqual([]);
  });

  test('eine vollständige Kennung legt das RTM an', () => {
    fill('florian', '10', '83', '1');
    confirmRTMCreation();
    expect(stored('rtms')).toMatchObject([{ name: 'Florian Kiel 10-83-01', rtmType: 83 }]);
  });
});

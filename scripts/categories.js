/**
 * @typedef {Object} AlarmKeyword
 * @property {string} word - Stichwort bzw. Verdachtsdiagnose.
 * @property {string[]} resources - Vorgeschlagene Ressourcen, z. B. "Trupp" oder "RTW".
 */

/**
 * Alarmstichworte nach Kategorie für den Dialog in keyword_modal.js.
 * @type {{categories: Array<{name: string, keywords: AlarmKeyword[]}>}}
 */
window.alarmConfig = {
  "categories": [
    {
      "name": "Vitalbedrohliche Zustände",
      "keywords": [
        { "word": "Reanimation", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "NEF", "First Responder", "Info an ASL", "Ordnungsdienst hinzuziehen" ] },
        { "word": "Bewusstlos", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "First Responder", "Info an ASL" ] },
        { "word": "Akute Atemnot", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF" ] },
        { "word": "anaphylaktischer Schock", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "NEF", "First Responder" ] },
        { "word": "(Bolus-) Aspiration / gefährdeter Atemweg", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Ggf. NEF" ] },
        { "word": "Polytrauma", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "First Responder", "Info an ASL" ] }
      ]
    },
    {
      "name": "Trauma & Verletzungen",
      "keywords": [
        { "word": "Trauma allgemein", "resources": [ "Trupp" ] },
        { "word": "Trauma schwer", "resources": [ "Trupp", "RTW" ] },
        { "word": "Sturz < 3m Höhe", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Info an ASL" ] },
        { "word": "Sturz > 3m Höhe", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "NEF", "Info an ASL" ] },
        { "word": "Arbeitsunfall", "resources": [ "Trupp", "Info an ASL" ] },
        { "word": "Verkehrsunfall", "resources": [ "Trupp", "RTW", "Info an ASL" ] },
        { "word": "Unfall eingeklemmte Person", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Info an ASL", "Feuerwehr hinzuziehen" ] },
        { "word": "Schussverletzung", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Info an ASL", "Polizei hinzuziehen" ] },
        { "word": "Stich- / Schnittverletzung", "resources": [ "Trupp", "RTW", "Info an ASL", "Ggf. Polizei hinzuziehen" ] },
        { "word": "Verbrennung / Verbrühung / Verätzung", "resources": [ "Trupp", "RTW", "Ggf. UHS-Notarzt oder NEF", "Info an ASL" ] },
        { "word": "Blutung stark", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "First Responder" ] },
        { "word": "Blutung leicht", "resources": [ "Trupp" ] },
        { "word": "Mehrfachverletzung sonstige", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Info an ASL" ] },
        { "word": "SHT", "resources": [ "Trupp", "RTW" ] },
        { "word": "Gesichts-/Kopf-/Augenverletzung", "resources": [ "Trupp", "Ggf. RTW" ] },
        { "word": "Thoraxtrauma leicht", "resources": [ "Trupp" ] },
        { "word": "Thoraxtrauma schwer", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF" ] },
        { "word": "Abdomen leicht", "resources": [ "Trupp" ] },
        { "word": "Abdomen schwer", "resources": [ "Trupp", "RTW", "Ggf. UHS-Notarzt oder NEF" ] },
        { "word": "Wirbelsäule mit neurol. Ausfälle", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "First Responder" ] },
        { "word": "Wirbelsäule ohne neurol. Ausfälle", "resources": [ "Trupp", "Ggf. RTW" ] },
        { "word": "Becken leicht", "resources": [ "Trupp" ] },
        { "word": "Becken schwer", "resources": [ "Trupp", "RTW", "Ggf. UHS-Notarzt oder NEF" ] },
        { "word": "Extremitäten offen/geschlossen", "resources": [ "Trupp", "RTW" ] },
        { "word": "Hüft-/Schenkelhalsfraktur", "resources": [ "Trupp", "RTW" ] },
        { "word": "Verletzung der Extremitäten mit Gefäß-/Nervenverletzung", "resources": [ "Trupp", "RTW" ] },
        { "word": "Hand-/Fingeramputation", "resources": [ "Trupp", "RTW", "Info an ASL" ] },
        { "word": "Armverletzung", "resources": [ "Trupp" ] },
        { "word": "Beinverletzung", "resources": [ "Trupp" ] },
        { "word": "Handverletzung", "resources": [ "Trupp" ] },
        { "word": "Fußverletzung", "resources": [ "Trupp" ] },
        { "word": "Stromunfall", "resources": [ "Trupp", "RTW", "Ggf. UHS-Notarzt oder NEF", "Info an ASL", "Ggf. Feuerwehr hinzuziehen" ] },
        { "word": "Hitzeerschöpfung / Hitzschlag / Sonnenstich", "resources": [ "Trupp" ] },
        { "word": "Unterkühlung / Erfrierung", "resources": [ "Trupp" ] },
        { "word": "(Beinahe-)Ertrinken / Badeunfall", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Info an ASL" ] },
        { "word": "Inhalationstrauma", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Info an ASL" ] },
        { "word": "Tierbissverletzung", "resources": [ "Trupp", "RTW", "Info an ASL", "Ggf. Polizei hinzuziehen" ] },
        { "word": "Körperverletzung", "resources": [ "Trupp", "RTW", "Info an ASL", "Polizei hinzuziehen" ] },
        { "word": "Reitunfall", "resources": [ "Trupp" ] },
        { "word": "Treppensturz", "resources": [ "Trupp" ] },
        { "word": "Sturz, geringfügig", "resources": [ "Trupp" ] },
        { "word": "Trauma sonstige", "resources": [ "Trupp" ] }
      ]
    },
    {
      "name": "Innere Medizin",
      "keywords": [
        { "word": "Brust-/Thoraxschmerz / ACS / Angina pectoris", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF" ] },
        { "word": "Arrhythmie", "resources": [ "Trupp", "RTW", "Ggf. UHS-Notarzt oder NEF" ] },
        { "word": "Bradykardie", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF" ] },
        { "word": "Tachykardie", "resources": [ "Trupp", "RTW", "Ggf. UHS-Notarzt oder NEF" ] },
        { "word": "Hypertensiver Notfall/Krise", "resources": [ "Trupp", "RTW" ] },
        { "word": "Kardiogener Schock", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF" ] },
        { "word": "Herzinsuffizienz", "resources": [ "Trupp", "RTW" ] },
        { "word": "Lungenembolie", "resources": [ "Trupp", "RTW" ] },
        { "word": "Atemnot (unklar)/Atembeschwerden/ARI", "resources": [ "Trupp", "RTW" ] },
        { "word": "Obstruktion (Asthma / COPD)", "resources": [ "Trupp", "RTW" ] },
        { "word": "Hyperventilation", "resources": [ "Trupp" ] },
        { "word": "Synkope/Kollaps", "resources": [ "Trupp" ] },
        { "word": "Thrombose", "resources": [ "Trupp", "RTW" ] },
        { "word": "Exsikkose", "resources": [ "Trupp" ] },
        { "word": "Anaphylaxie / Unverträglichkeitsreaktion", "resources": [ "Trupp", "RTW" ] },
        { "word": "sonstige internistische Notfälle (Kreislaufprobleme, Unwohlsein, etc)", "resources": [ "Trupp" ] }
      ]
    },
    {
      "name": "Neurologie & Psyche",
      "keywords": [
        { "word": "Epileptischer Anfall / Krampfanfall", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF" ] },
        { "word": "Schlaganfall / Blutung", "resources": [ "Trupp", "RTW" ] },
        { "word": "Schwindel", "resources": [ "Trupp" ] },
        { "word": "neurologischer Notfall, sonstiger", "resources": [ "Trupp" ] },
        { "word": "Suizid, angedroht", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Info an ASL", "Ggf. Ordnungsdienst hinzuziehen", "Polizei hinzuziehen" ] },
        { "word": "Suizid", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "Info an ASL", "Ggf. Ordnungsdienst hinzuziehen", "Polizei hinzuziehen" ] },
        { "word": "Akute Verwirrtheit / Delir", "resources": [ "Trupp", "RTW" ] },
        { "word": "psychischer Ausnahmezustand", "resources": [ "Trupp", "Ggf. RTW", "Ggf. Ordnungsdienst hinzuziehen" ] },
        { "word": "psychischer Notfall, sonstiger", "resources": [ "Trupp", ] }
      ]
    },
    {
      "name": "Stoffwechsel & Intoxikation",
      "keywords": [
        { "word": "Hyperglykämie", "resources": [ "Trupp" ] },
        { "word": "Hypoglykämie", "resources": [ "Trupp", "RTW" ] },
        { "word": "sonstige Intoxikationen", "resources": [ "Trupp", "RTW" ] },
        { "word": "Alkoholintoxikation", "resources": [ "Trupp" ] },
        { "word": "Drogen / Rauschgift", "resources": [ "Trupp", "Ggf. RTW" ] },
        { "word": "Mischintoxikation Alkohol/Drogen/Medikament", "resources": [ "Trupp", "RTW", "Ggf.UHS-Notarzt oder NEF" ] },
        { "word": "Rauchgas / Reizgas", "resources": [ "Trupp", "Info an ASL" ] },
        { "word": "sonstige Stoffwechselerkrankung", "resources": [ "Trupp" ] }
      ]
    },
    {
      "name": "Abdomen & Urogenital",
      "keywords": [
        { "word": "GI-Blutung", "resources": [ "Trupp", "RTW" ] },
        { "word": "Bauchschmerz", "resources": [ "Trupp" ] },
        { "word": "sonstige gastroenterologische Notfälle (Durchfall, Erbrechen, etc)", "resources": [ "Trupp" ] },
        { "word": "urologische Erkrankung leicht", "resources": [ "Trupp" ] },
        { "word": "urologische Erkrankung schwer", "resources": [ "Trupp", "RTW" ] },
        { "word": "sonstige urologische Notfälle (Katheterprobleme, Hämaturie etc)", "resources": [ "Trupp" ] }
      ]
    },
    {
      "name": "Gynäkologie & Geburtshilfe",
      "keywords": [
        { "word": "Geburt / Wehen", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "NEF", "Info an ASL" ] },
        { "word": "Notfälle in der Schwangerschaft", "resources": [ "Trupp", "RTW" ] },
        { "word": "Sexualdelikt", "resources": [ "Trupp", "RTW", "Info an ASL", "Ggf. Polizei hinzuziehen" ] },
        { "word": "sonstiger gynäkologischer Notfall (vaginale Blutung, Fruchtwasserabgang)", "resources": [ "Trupp", "RTW" ] }
      ]
    },
    {
      "name": "Pädiatrie",
      "keywords": [
        { "word": "pädiatrisch - Atemnot", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "NEF" ] },
        { "word": "schwerer Husten (Pseudokrupp)", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "NEF" ] },
        { "word": "pädiatrisch - Fieberkrampf", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF" ] },
        { "word": "sonstiger pädiatrischer Notfall", "resources": [ "Trupp" ] },
        { "word": "Kindesmisshandlung", "resources": [ "Trupp", "RTW", "Info an ASL", "Polizei hinzuziehen" ] }
      ]
    },
    {
      "name": "HNO & Augen",
      "keywords": [
        { "word": "Nasenbluten (Epistaxis) unstillbar", "resources": [ "Trupp", "RTW" ] },
        { "word": "(Nach)Blutung, HNO, akut", "resources": [ "Trupp", "RTW", "UHS-Notarzt oder NEF", "NEF" ] },
        { "word": "sonstige HNO Notfälle", "resources": [ "Trupp" ] },
        { "word": "Notfall, Augen, sonstiger", "resources": [ "Trupp", "RTW" ] }
      ]
    },
    {
      "name": "Unklare & sonstige Notfälle",
      "keywords": [
        { "word": "unklarer Einsatzgrund", "resources": [ "Trupp", "Info an ASL" ] },
        { "word": "sonstiger unklarer Notfall", "resources": [ "Trupp" ] },
        { "word": "Hilflose Person", "resources": [ "Trupp" ] }
      ]
    }
  ]
};

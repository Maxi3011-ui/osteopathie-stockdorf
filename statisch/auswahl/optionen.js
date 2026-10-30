// Welche Bereiche zur Wahl stehen. Wird von der Auswahlseite und von functions/api/auswahl.js gelesen.
// Buchstabe a ist jeweils der aktuelle Entwurf.
export const BEREICHE = [
  {
    id: "aufbau",
    titel: "Startbereich",
    frage: "Was sieht man ganz oben zuerst?",
    optionen: [
      { id: "a", name: "Würm oben, darunter ihr beide", text: "Wie auf der alten Seite: schmaler Streifen mit der Würm, darunter Titel und euer Foto." },
      { id: "b", name: "Euer Foto ganz oben", text: "Ohne Würm-Streifen, das Foto von euch beiden kommt als Erstes." },
    ],
  },
  {
    id: "schrift",
    titel: "Schrift im Startbereich",
    frage: "Wie soll die Schrift auf dem Taupe aussehen?",
    optionen: [
      { id: "a", name: "Weiß, Namen in Pflaume", text: "Wie auf der alten Seite: weiße Schrift, eure Namen groß in Pflaume." },
      { id: "b", name: "Dunkle Schrift", text: "Ruhiger: alles in Dunkel, die Namen klein im Text." },
    ],
  },
  {
    id: "knopf",
    titel: "Telefon-Knopf",
    frage: "Wie soll der Knopf zum Anrufen aussehen?",
    optionen: [
      { id: "a", name: "Weiß mit rosa Punkt", text: "Hell und freundlich, das Telefon-Symbol in Rosa." },
      { id: "b", name: "Dunkel mit rosa Punkt", text: "Der bisherige Entwurf." },
      { id: "c", name: "Ganz in Rosa", text: "Der Knopf selbst ist rosa, mit weißer Schrift." },
      { id: "d", name: "Nur weißer Rand", text: "Leicht und zurückhaltend, nur ein weißer Rahmen." },
    ],
  },
  {
    id: "farbe",
    titel: "Akzentfarbe",
    frage: "Welche Farbe für Telefonnummer, Links und kleine Akzente?",
    optionen: [
      { id: "a", name: "Altrosa", text: "Warmes, frisches Rosa." },
      { id: "b", name: "Pflaume", text: "Die Farbe der alten Seite." },
      { id: "c", name: "Himbeere", text: "Kräftiger und etwas peppiger." },
    ],
  },
  {
    id: "fuss",
    titel: "Ende der Seite",
    frage: "Wie soll der untere Abschluss mit Adresse aussehen?",
    optionen: [
      { id: "a", name: "Hell", text: "Heller Hintergrund, dunkle Schrift." },
      { id: "b", name: "Dunkles Taupe", text: "Der bisherige Entwurf." },
      { id: "c", name: "Taupe", text: "Gleiche Farbe wie der Startbereich." },
    ],
  },
];

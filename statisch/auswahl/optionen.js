// Welche Bereiche zur Wahl stehen. Wird von der Auswahlseite und von functions/api/auswahl.js gelesen.
// Buchstabe a ist jeweils der aktuelle Entwurf.
export const BEREICHE = [
  { id: "band", titel: "Grundfarbe", optionen: [
    { id: "a", name: "Taupe (wie alte Seite)" }, { id: "b", name: "Dunkleres Taupe" }, { id: "c", name: "Salbei" }, { id: "d", name: "Hell" } ] },
  { id: "farbe", titel: "Akzentfarbe", optionen: [
    { id: "a", name: "Altrosa" }, { id: "b", name: "Pflaume (alte Seite)" }, { id: "c", name: "Himbeere" } ] },
  { id: "ueberschrift", titel: "Überschriften", optionen: [
    { id: "a", name: "Klassisch" }, { id: "b", name: "Modern, ohne Serifen" }, { id: "c", name: "Großbuchstaben (alte Seite)" } ] },
  { id: "groesse", titel: "Textgröße", optionen: [
    { id: "a", name: "Normal" }, { id: "b", name: "Größer" } ] },
  { id: "ecken", titel: "Ecken bei Bildern", optionen: [
    { id: "a", name: "Leicht rund" }, { id: "b", name: "Rund" }, { id: "c", name: "Eckig" } ] },
  { id: "kopf", titel: "Kopfzeile", optionen: [
    { id: "a", name: "Weiß" }, { id: "b", name: "Grundfarbe" }, { id: "c", name: "Heller Hauch" } ] },
  { id: "aufbau", titel: "Startbereich", optionen: [
    { id: "a", name: "Würm oben, darunter ihr beide" }, { id: "b", name: "Foto ganz oben" } ] },
  { id: "schrift", titel: "Schrift im Startbereich", optionen: [
    { id: "a", name: "Weiß, Namen in Pflaume" }, { id: "b", name: "Dunkel" } ] },
  { id: "knopf", titel: "Telefon-Knopf", optionen: [
    { id: "a", name: "Weiß, rosa Punkt" }, { id: "b", name: "Dunkel, rosa Punkt" }, { id: "c", name: "Rosa" }, { id: "d", name: "Weißer Rand" } ] },
  { id: "angebot", titel: "Schwerpunkte", optionen: [
    { id: "a", name: "Auf Grundfarbe" }, { id: "b", name: "Heller Hauch" }, { id: "c", name: "Weiß" } ] },
  { id: "fuss", titel: "Seitenende", optionen: [
    { id: "a", name: "Hell" }, { id: "b", name: "Dunkles Taupe" }, { id: "c", name: "Grundfarbe" } ] },
];

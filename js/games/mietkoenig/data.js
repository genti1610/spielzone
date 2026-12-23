// Spieldaten von Skyline Tycoon: Rundkurs, Viertel, Karten, Marktlagen, Aufträge, Figuren. Reine Daten, keine Logik.
// Stadt, Namen, Preise, Mieten, Reihenfolge und Texte sind eigene Entwürfe für dieses Spiel.
// Der Kurs hat 36 Felder. Teure und günstige Viertel wechseln sich ab, das Atelierviertel hat vier Grundstücke.

export const SIZE = 36;
export const SIDE = 9; // Felder je Seite, Ecke eingerechnet
export const CURRENCY = "Cr";

const r5 = (n) => Math.round(n / 5) * 5;
// Mietstufen: Grundstück, Ausbau 1 bis 4, Skyscraper
const LADDER = [0.09, 0.42, 1.15, 2.5, 3.6, 5];
const street = (i, group, name, code, price, house) => ({
  i, type: "street", name, code, group, price, house,
  rent: LADDER.map((k, n) => (n ? r5(price * k + house * 0.12 * n) : Math.round(price * k))),
  mortgage: r5(price * 0.55),
});
const station = (i, name, code) => ({ i, type: "station", name, code, group: "bahnhof", price: 190, rent: [30, 75, 170], house: 150, mortgage: 105 });
// rent der Versorger: Faktor auf die Augenzahl bei einem bzw. beiden
const utility = (i, name, code) => ({ i, type: "utility", name, code, group: "werk", price: 145, rent: [5, 12], house: 110, mortgage: 80 });
const chance = (i) => ({ i, type: "chance", name: "Schlag|zeile", code: "NEWS" });
const chest = (i) => ({ i, type: "chest", name: "Insider", code: "INFO" });

// Ein senkrechter Strich im Namen ist die Trennstelle für den Aufdruck auf dem Feld.
export const SPACES = [
  { i: 0, type: "go", name: "Gründer|platz", code: "START", amount: 220 },
  street(1, "docks", "Salz|kai", "SAL", 70, 60),
  chance(2),
  street(3, "docks", "Pier Neun", "PIR", 90, 60),
  station(4, "Metro|kreuz", "METRO"),
  street(5, "campus", "Labor|hof", "LAB", 110, 80),
  street(6, "campus", "Quad West", "QUA", 120, 80),
  chest(7),
  street(8, "campus", "Aula|park", "AUL", 135, 80),
  { i: 9, type: "jail", name: "Prüf|amt", code: "AMT" },
  street(10, "ufer", "Marina Walk", "MAR", 215, 140),
  street(11, "ufer", "Silber|ufer", "SIL", 230, 140),
  utility(12, "Volt|werk", "VOLT"),
  street(13, "ufer", "Lotsen|haus", "LOT", 245, 140),
  { i: 14, type: "tax", name: "Grund|steuer", code: "STEUER", each: 20 },
  street(15, "markt", "Dampf|gasse", "DAM", 140, 90),
  chance(16),
  street(17, "markt", "Laternen|hof", "LAT", 150, 90),
  { i: 18, type: "parking", name: "Rooftop", code: "ROOF" },
  street(19, "markt", "Basar Sieben", "BAS", 165, 90),
  street(20, "zentrum", "Atrium Eins", "ATR", 330, 210),
  station(21, "Fähr|terminal", "FÄHRE"),
  street(22, "zentrum", "Zenit Plaza", "ZEN", 350, 210),
  street(23, "zentrum", "Grand Axis", "GRA", 390, 210),
  chest(24),
  street(25, "atelier", "Loft|fabrik", "LOF", 170, 100),
  street(26, "atelier", "Alte Druckerei", "DRU", 180, 100),
  { i: 27, type: "gotojail", name: "Vor|ladung", code: "HALT" },
  street(28, "atelier", "Studio Nord", "STU", 180, 100),
  street(29, "atelier", "Galerie Zwölf", "GAL", 195, 100),
  utility(30, "Daten|ring", "DATEN"),
  street(31, "hoehe", "Vista Drive", "VIS", 265, 170),
  station(32, "Sky Airport", "AIRPORT"),
  street(33, "hoehe", "Zedern|höhe", "ZED", 280, 170),
  { i: 34, type: "tax", name: "Luxus|abgabe", code: "LUXUS", amount: 120 },
  street(35, "hoehe", "Stern|warte", "STE", 300, 170),
].map((space) => ({
  ...space,
  name: space.name.replace("|", ""),
  lines: space.name.includes("|") ? space.name.replace("|", "-|").split("|") : space.name.split(" "),
}));

export const GROUPS = {
  docks: { name: "Docks", color: "#1f9a8f", spaces: [1, 3] },
  campus: { name: "Campus", color: "#93b13a", spaces: [5, 6, 8] },
  ufer: { name: "Riverside", color: "#3d7fc4", spaces: [10, 11, 13] },
  markt: { name: "Nachtmarkt", color: "#c23a7a", spaces: [15, 17, 19] },
  zentrum: { name: "Downtown", color: "#d8d2c4", spaces: [20, 22, 23] },
  atelier: { name: "Atelierviertel", color: "#d9683c", spaces: [25, 26, 28, 29] },
  hoehe: { name: "Panorama", color: "#7a5bc7", spaces: [31, 33, 35] },
  bahnhof: { name: "Verkehrsknoten", color: "#7d8794", spaces: [4, 21, 32] },
  werk: { name: "Versorger", color: "#5d6673", spaces: [12, 30] },
};

export const DECKS = {
  chance: { name: "Schlagzeile" },
  chest: { name: "Insider" },
};

// Wirkungen (genau eine je Karte):
//   goto: Feld            vorrücken, über den Gründerplatz gibt es Kapital
//   nearest: 'station' | 'utility'   zum nächsten Feld dieser Art, doppelte Miete
//   back: n / steps: n    n Felder zurück / vor
//   jail: true            ins Prüfamt
//   jailFree: true        Freikarte, bleibt beim Spieler
//   money: ±n             von/an Bank
//   each: ±n              von jedem / an jeden Mitspieler
//   perProp: ±n           je eigenem Grundstück von/an Bank
//   repairs: [Ausbaustufe, Skyscraper]
export const CARDS = {
  chance: [
    { id: "n-linie", text: "Neue Direktverbindung eröffnet. Zieh vor zum nächsten Verkehrsknoten. Gehört er jemandem, zahlst du doppelte Miete.", nearest: "station" },
    { id: "n-marathon", text: "Stadtmarathon, die Innenstadt ist gesperrt. Geh 4 Felder zurück.", back: 4 },
    { id: "n-boom", text: "Die Bodenpreise steigen. Du bekommst 15 Cr für jedes deiner Grundstücke.", perProp: 15 },
    { id: "n-sturm", text: "Nach dem Sturm werden alle Fassaden geprüft. Zahle 30 Cr je Ausbaustufe und 110 Cr je Skyscraper.", repairs: [30, 110] },
    { id: "n-gala", text: "Eröffnungsgala in Downtown. Zieh vor zur Zenit Plaza.", goto: 22 },
    { id: "n-welle", text: "Grüne Welle durch die ganze Stadt. Zieh 5 Felder vor.", steps: 5 },
    { id: "n-interview", text: "Dein Interview macht die Runde, ein Sponsor meldet sich. Du bekommst 130 Cr.", money: 130 },
    { id: "n-leck", text: "Vertrauliche Unterlagen sind durchgesickert. Geh direkt ins Prüfamt. Unterwegs gibt es kein Kapital.", jail: true },
    { id: "n-ausfall", text: "Stromausfall auf deiner Baustelle. Entschädige alle anderen mit je 35 Cr.", each: -35 },
    { id: "n-auktion", text: "In der Alten Druckerei wird heute Kunst versteigert. Zieh dorthin vor.", goto: 26 },
    { id: "n-zins", text: "Die Leitzinsen springen nach oben. Zahle 90 Cr.", money: -90 },
    { id: "n-gutachten", text: "Die Stadt kauft dein Verkehrsgutachten. Du bekommst 75 Cr.", money: 75 },
    { id: "n-runde", text: "Neue Finanzierungsrunde. Zieh vor bis zum Gründerplatz.", goto: 0 },
    { id: "n-frei", text: "Eine Kanzlei übernimmt dein Mandat. Diese Freikarte holt dich einmal kostenlos aus dem Prüfamt. Du kannst sie behalten oder tauschen.", jailFree: true },
  ],
  chest: [
    { id: "i-partner", text: "Ein stiller Teilhaber steigt bei dir ein. Du bekommst 180 Cr.", money: 180 },
    { id: "i-anwalt", text: "Die Schlussrechnung der Anwälte ist da. Zahle 65 Cr.", money: -65 },
    { id: "i-frei", text: "Du bekommst rechtzeitig einen Tipp. Diese Freikarte holt dich einmal kostenlos aus dem Prüfamt. Du kannst sie behalten oder tauschen.", jailFree: true },
    { id: "i-frist", text: "Du hast eine Meldefrist verpasst. Geh direkt ins Prüfamt. Unterwegs gibt es kein Kapital.", jail: true },
    { id: "i-fonds", text: "Alle anderen zahlen in deinen Fonds ein. Du bekommst von jeder Person 25 Cr.", each: 25 },
    { id: "i-grundbuch", text: "Das Grundbuch wird neu vermessen. Zahle 12 Cr für jedes deiner Grundstücke.", perProp: -12 },
    { id: "i-schaden", text: "Die Versicherung begleicht einen alten Wasserschaden. Du bekommst 95 Cr.", money: 95 },
    { id: "i-kai", text: "Ein Makler wartet am Hafen auf dich. Zieh vor zum Salzkai.", goto: 1 },
    { id: "i-lizenz", text: "Die Planungssoftware wird teurer. Zahle 40 Cr.", money: -40 },
    { id: "i-zoll", text: "Der Zoll erstattet zu viel gezahlte Gebühren. Du bekommst 55 Cr.", money: 55 },
    { id: "i-netz", text: "Netzausbau in deinem Viertel. Zieh vor zum nächsten Versorger. Gehört er jemandem, zahlst du doppelte Miete.", nearest: "utility" },
    { id: "i-penthouse", text: "Dein Penthouse ist verkauft. Du bekommst 220 Cr.", money: 220 },
    { id: "i-wartung", text: "Wartungsstau. Zahle 20 Cr je Ausbaustufe und 85 Cr je Skyscraper.", repairs: [20, 85] },
    { id: "i-stipendium", text: "Du finanzierst ein Architekturstipendium. Zahle 120 Cr.", money: -120 },
  ],
};

// Marktlage (Zusatzregel): gilt jeweils zwei Runden, die nächste ist angekündigt.
export const MARKETS = {
  boom: { name: "Boom", text: "Mieten dort +50 %", group: true, rent: 1.5 },
  flaute: { name: "Flaute", text: "Mieten dort −30 %", group: true, rent: 0.7 },
  foerderung: { name: "Bauförderung", text: "Bauen kostet überall 25 % weniger", build: 0.75 },
  pendler: { name: "Pendlerwelle", text: "Verkehrsknoten bringen das Doppelte", hub: 2 },
  ruhe: { name: "Ruhiger Markt", text: "Keine Besonderheiten" },
};

// Aufträge (Zusatzregel): offen für alle, wer zuerst fertig ist, bekommt die Prämie.
export const MISSIONS = {
  knoten: { name: "Zwei Verkehrsknoten besitzen", reward: 160 },
  streuung: { name: "Grundstücke in fünf Vierteln besitzen", reward: 150 },
  komplett: { name: "Ein Viertel vollständig besitzen", reward: 200 },
  bauherr: { name: "Sechs Ausbaustufen gebaut haben", reward: 200 },
  skyline: { name: "Einen Skyscraper besitzen", reward: 300 },
  netz: { name: "Beide Versorger besitzen", reward: 140 },
  portfolio: { name: "Acht Grundstücke besitzen", reward: 180 },
  solide: { name: "800 Cr in bar, fünf Grundstücke, keine Hypothek", reward: 130 },
  ertrag: { name: "Insgesamt 800 Cr Miete einnehmen", reward: 170 },
};

export const TOKENS = [
  { id: "kran", name: "Kran" },
  { id: "heli", name: "Helikopter" },
  { id: "jet", name: "Jet" },
  { id: "diamant", name: "Diamant" },
  { id: "schluessel", name: "Schlüssel" },
  { id: "koffer", name: "Aktenkoffer" },
  { id: "globus", name: "Globus" },
  { id: "turm", name: "Turm" },
];

export const COLORS = ["#d8485a", "#4a90e2", "#e6a93c", "#3fa873", "#a06be0", "#e9e4d8"];

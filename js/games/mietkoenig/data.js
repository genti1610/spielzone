// Spieldaten von Skyline Tycoon: Rundkurs, Viertel, Karten, Marktlagen, Aufträge, Figuren. Reine Daten, keine Logik.
// Stadt, Namen, Preise, Mieten, Reihenfolge und Texte sind eigene Entwürfe für dieses Spiel.
// Der Kurs hat 36 Felder. Teure und günstige Viertel wechseln sich ab, das Brauereiviertel hat vier Grundstücke.

export const SIZE = 36;
export const SIDE = 9; // Felder je Seite, Ecke eingerechnet
export const CURRENCY = "Cr";

const r5 = (n) => Math.round(n / 5) * 5;
// Mietstufen: Grundstück, Ausbau 1 bis 4, Wolkenkratzer
const LADDER = [0.09, 0.42, 1.15, 2.5, 3.6, 5];
const street = (i, group, name, code, price, house) => ({
  i, type: "street", name, code, group, price, house,
  rent: LADDER.map((k, n) => (n ? r5(price * k + house * 0.12 * n) : Math.round(price * k))),
  mortgage: r5(price * 0.55),
});
const station = (i, name, code) => ({ i, type: "station", name, code, group: "bahnhof", price: 190, rent: [30, 75, 170], house: 150, mortgage: 105 });
// rent der Versorger: Faktor auf die Augenzahl bei einem bzw. beiden
const utility = (i, name, code) => ({ i, type: "utility", name, code, group: "werk", price: 145, rent: [5, 12], house: 110, mortgage: 80 });
const chance = (i) => ({ i, type: "chance", name: "Stadt|anzeiger", code: "BLATT" });
const chest = (i) => ({ i, type: "chest", name: "Flur|funk", code: "FUNK" });

// Ein senkrechter Strich im Namen ist die Trennstelle für den Aufdruck auf dem Feld.
export const SPACES = [
  { i: 0, type: "go", name: "Stadt|tor", code: "TOR", amount: 220 },
  street(1, "docks", "Herings|gasse", "HER", 70, 60),
  chance(2),
  street(3, "docks", "Möwen|stieg", "MÖW", 90, 60),
  station(4, "Hafen|bahnhof", "HAFEN"),
  street(5, "campus", "Klapper|stiege", "KLA", 110, 80),
  street(6, "campus", "Flieder|weg", "FLI", 120, 80),
  chest(7),
  street(8, "campus", "Tanzlinden|platz", "LIN", 135, 80),
  { i: 9, type: "jail", name: "Amts|stube", code: "AMT" },
  street(10, "ufer", "Kulissen|weg", "KUL", 215, 140),
  street(11, "ufer", "Pauken|straße", "PAU", 230, 140),
  utility(12, "Kraftwerk Funkenflug", "FUNKE"),
  street(13, "ufer", "Premieren|platz", "PRE", 245, 140),
  { i: 14, type: "tax", name: "Pflaster|geld", code: "STEIN", each: 20 },
  street(15, "markt", "Zitronen|gasse", "ZIT", 140, 90),
  chance(16),
  street(17, "markt", "Safran|straße", "SAF", 150, 90),
  { i: 18, type: "parking", name: "Dach|garten", code: "DACH" },
  street(19, "markt", "Honig|markt", "HON", 165, 90),
  street(20, "zentrum", "Perlen|promenade", "PER", 330, 210),
  station(21, "Zoo|bahnhof", "ZOO"),
  street(22, "zentrum", "Champagner|ufer", "CHA", 350, 210),
  street(23, "zentrum", "Goldknopf|allee", "GOL", 390, 210),
  chest(24),
  street(25, "atelier", "Brezel|gasse", "BRE", 170, 100),
  street(26, "atelier", "Ziegelei|straße", "ZIE", 180, 100),
  { i: 27, type: "gotojail", name: "Vor|ladung", code: "POST" },
  street(28, "atelier", "Hopfen|gasse", "HOP", 180, 100),
  street(29, "atelier", "Biergarten|platz", "BIE", 195, 100),
  utility(30, "Pumpwerk Glückauf", "PUMPE"),
  street(31, "hoehe", "Leuchtturm|weg", "LEU", 265, 170),
  station(32, "Berg|bahnhof", "BERG"),
  street(33, "hoehe", "Golfplatz|ring", "GLF", 280, 170),
  { i: 34, type: "tax", name: "Laternen|geld", code: "LICHT", amount: 120 },
  street(35, "hoehe", "Villen|hügel", "VIL", 300, 170),
].map((space) => ({
  ...space,
  name: space.name.replace("|", ""),
  lines: space.name.includes("|") ? space.name.replace("|", "-|").split("|") : space.name.split(" "),
}));

export const GROUPS = {
  docks: { name: "Hafenkante", color: "#217572", spaces: [1, 3] },
  campus: { name: "Lindenhof", color: "#8aa53c", spaces: [5, 6, 8] },
  ufer: { name: "Theaterviertel", color: "#80508f", spaces: [10, 11, 13] },
  markt: { name: "Gewürzmarkt", color: "#e3a42f", spaces: [15, 17, 19] },
  zentrum: { name: "Goldene Meile", color: "#b23a5e", spaces: [20, 22, 23] },
  atelier: { name: "Brauereiviertel", color: "#b4532b", spaces: [25, 26, 28, 29] },
  hoehe: { name: "Seeblick", color: "#3f719d", spaces: [31, 33, 35] },
  bahnhof: { name: "Bahnhöfe", color: "#5f554c", spaces: [4, 21, 32] },
  werk: { name: "Stadtwerke", color: "#75644b", spaces: [12, 30] },
};

export const DECKS = {
  chance: { name: "Stadtanzeiger" },
  chest: { name: "Flurfunk" },
};

// Wirkungen (genau eine je Karte):
//   goto: Feld            vorrücken, über das Stadttor gibt es Kapital
//   nearest: 'station' | 'utility'   zum nächsten Feld dieser Art, doppelte Miete
//   back: n / steps: n    n Felder zurück / vor
//   jail: true            in die Amtsstube
//   jailFree: true        Freikarte, bleibt beim Spieler
//   money: ±n             von/an Bank
//   each: ±n              von jedem / an jeden Mitspieler
//   perProp: ±n           je eigenem Grundstück von/an Bank
//   repairs: [Ausbaustufe, Wolkenkratzer]
export const CARDS = {
  chance: [
    { id: "n-linie", text: "Neue Direktverbindung eröffnet. Zieh vor zum nächsten Bahnhof. Gehört er jemandem, zahlst du doppelte Miete.", nearest: "station" },
    { id: "n-marathon", text: "Der Stadtlauf kommt, die Straßen sind gesperrt. Geh 4 Felder zurück.", back: 4 },
    { id: "n-boom", text: "Die Bodenpreise steigen. Du bekommst 15 Cr für jedes deiner Grundstücke.", perProp: 15 },
    { id: "n-sturm", text: "Nach dem Sturm werden alle Fassaden geprüft. Zahle 30 Cr je Ausbaustufe und 110 Cr je Wolkenkratzer.", repairs: [30, 110] },
    { id: "n-gala", text: "Am Champagnerufer wird Eröffnung gefeiert. Zieh vor bis dorthin.", goto: 22 },
    { id: "n-welle", text: "Grüne Welle durch die ganze Stadt. Zieh 5 Felder vor.", steps: 5 },
    { id: "n-interview", text: "Dein Interview macht die Runde, eine Gönnerin meldet sich. Du bekommst 130 Cr.", money: 130 },
    { id: "n-leck", text: "Bei deinen Bauplänen fehlt ein Stempel. Geh direkt in die Amtsstube. Unterwegs gibt es kein Kapital.", jail: true },
    { id: "n-ausfall", text: "Stromausfall auf deiner Baustelle. Entschädige alle anderen mit je 35 Cr.", each: -35 },
    { id: "n-auktion", text: "In der Ziegeleistraße ist heute Trödelmarkt. Zieh dorthin vor.", goto: 26 },
    { id: "n-zins", text: "Die Leitzinsen springen nach oben. Zahle 90 Cr.", money: -90 },
    { id: "n-gutachten", text: "Die Stadt kauft dein Verkehrsgutachten. Du bekommst 75 Cr.", money: 75 },
    { id: "n-runde", text: "Am Stadttor wartet frisches Kapital. Zieh bis dorthin vor.", goto: 0 },
    { id: "n-frei", text: "Eine Kanzlei übernimmt dein Mandat. Diese Freikarte holt dich einmal kostenlos aus der Amtsstube. Du kannst sie behalten oder tauschen.", jailFree: true },
  ],
  chest: [
    { id: "i-partner", text: "Ein stiller Teilhaber steigt bei dir ein. Du bekommst 180 Cr.", money: 180 },
    { id: "i-anwalt", text: "Die Schlussrechnung der Anwälte ist da. Zahle 65 Cr.", money: -65 },
    { id: "i-frei", text: "Du bekommst rechtzeitig einen Tipp. Diese Freikarte holt dich einmal kostenlos aus der Amtsstube. Du kannst sie behalten oder tauschen.", jailFree: true },
    { id: "i-frist", text: "Du hast eine Meldefrist verpasst. Geh direkt in die Amtsstube. Unterwegs gibt es kein Kapital.", jail: true },
    { id: "i-fonds", text: "Alle anderen zahlen in deinen Fonds ein. Du bekommst von jeder Person 25 Cr.", each: 25 },
    { id: "i-grundbuch", text: "Das Grundbuch wird neu vermessen. Zahle 12 Cr für jedes deiner Grundstücke.", perProp: -12 },
    { id: "i-schaden", text: "Die Versicherung begleicht einen alten Wasserschaden. Du bekommst 95 Cr.", money: 95 },
    { id: "i-kai", text: "In der Heringsgasse wartet ein Makler auf dich. Zieh vor bis dorthin.", goto: 1 },
    { id: "i-lizenz", text: "Das Bauamt erhöht die Gebühren. Zahle 40 Cr.", money: -40 },
    { id: "i-zoll", text: "Der Zoll erstattet zu viel gezahlte Gebühren. Du bekommst 55 Cr.", money: 55 },
    { id: "i-netz", text: "Die Stadtwerke bitten zur Besichtigung. Zieh vor zum nächsten Werk. Gehört es jemandem, zahlst du doppelte Miete.", nearest: "utility" },
    { id: "i-penthouse", text: "Deine alte Dachwohnung ist verkauft. Du bekommst 220 Cr.", money: 220 },
    { id: "i-wartung", text: "Wartungsstau. Zahle 20 Cr je Ausbaustufe und 85 Cr je Wolkenkratzer.", repairs: [20, 85] },
    { id: "i-stipendium", text: "Du finanzierst ein Architekturstipendium. Zahle 120 Cr.", money: -120 },
  ],
};

// Marktlage (Zusatzregel): gilt jeweils zwei Runden, die nächste ist angekündigt.
export const MARKETS = {
  boom: { name: "Boom", text: "Mieten dort +50 %", group: true, rent: 1.5 },
  flaute: { name: "Flaute", text: "Mieten dort −30 %", group: true, rent: 0.7 },
  foerderung: { name: "Bauförderung", text: "Bauen kostet überall 25 % weniger", build: 0.75 },
  pendler: { name: "Ausflugswetter", text: "Bahnhöfe bringen das Doppelte", hub: 2 },
  ruhe: { name: "Ruhiger Markt", text: "Keine Besonderheiten" },
};

// Aufträge (Zusatzregel): offen für alle, wer zuerst fertig ist, bekommt die Prämie.
export const MISSIONS = {
  knoten: { name: "Zwei Bahnhöfe besitzen", reward: 160 },
  streuung: { name: "Grundstücke in fünf Vierteln besitzen", reward: 150 },
  komplett: { name: "Ein Viertel vollständig besitzen", reward: 200 },
  bauherr: { name: "Sechs Ausbaustufen gebaut haben", reward: 200 },
  skyline: { name: "Einen Wolkenkratzer besitzen", reward: 300 },
  netz: { name: "Beide Stadtwerke besitzen", reward: 140 },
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
  { id: "kaktus", name: "Kaktus" },
  { id: "gitarre", name: "Gitarre" },
  { id: "sofa", name: "Sofa" },
  { id: "rakete", name: "Rakete" },
];

export const COLORS = ["#c23f78", "#2f6fb5", "#e29a24", "#17838f", "#7450b0", "#4d4a52"];

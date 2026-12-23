// Spieldaten von Mietkönig: Brett, Farbgruppen, Karten, Figuren. Reine Daten, keine Logik.
// Zahlen und Feldanordnung entsprechen dem klassischen Vorbild, alle Namen und Texte sind eigene.

const street = (i, group, name, short, price, house, rent) => ({
  i, type: "street", name, short, group, price, rent, house, mortgage: price / 2,
});
const station = (i, name, short) => ({
  i, type: "station", name, short, group: "bahnhof", price: 200, rent: [25, 50, 100, 200], mortgage: 100,
});
// rent der Werke: Faktor auf die Augenzahl bei einem bzw. beiden Werken.
const utility = (i, name, short) => ({
  i, type: "utility", name, short, group: "werk", price: 150, rent: [4, 10], mortgage: 75,
});
const chance = (i) => ({ i, type: "chance", name: "Überraschung", short: "Überraschung" });
const chest = (i) => ({ i, type: "chest", name: "Stadtkasse", short: "Stadtkasse" });

export const SPACES = [
  { i: 0, type: "go", name: "Los", short: "Los", amount: 200 },
  street(1, "braun", "Hinterhofgasse", "Hinterhofgasse", 60, 50, [2, 10, 30, 90, 160, 250]),
  chest(2),
  street(3, "braun", "Klapperstiege", "Klapperstiege", 60, 50, [4, 20, 60, 180, 320, 450]),
  { i: 4, type: "tax", name: "Einkommensteuer", short: "Eink.-Steuer", amount: 200 },
  station(5, "Hafenbahnhof", "Hafenbahnhof"),
  street(6, "hellblau", "Möwenstieg", "Möwenstieg", 100, 50, [6, 30, 90, 270, 400, 550]),
  chance(7),
  street(8, "hellblau", "Heringsgasse", "Heringsgasse", 100, 50, [6, 30, 90, 270, 400, 550]),
  street(9, "hellblau", "Leuchtturmweg", "Leuchtturmweg", 120, 50, [8, 40, 100, 300, 450, 600]),
  { i: 10, type: "jail", name: "Gefängnis / Nur zu Besuch", short: "Gefängnis" },
  street(11, "pink", "Fliederweg", "Fliederweg", 140, 100, [10, 50, 150, 450, 625, 750]),
  utility(12, "Kraftwerk Funkenflug", "Kraftwerk"),
  street(13, "pink", "Konfettistraße", "Konfettistraße", 140, 100, [10, 50, 150, 450, 625, 750]),
  street(14, "pink", "Tanzlindenplatz", "Tanzlinde", 160, 100, [12, 60, 180, 500, 700, 900]),
  station(15, "Bergbahnhof", "Bergbahnhof"),
  street(16, "orange", "Brezelgasse", "Brezelgasse", 180, 100, [14, 70, 200, 550, 750, 950]),
  chest(17),
  street(18, "orange", "Ziegeleistraße", "Ziegeleistraße", 180, 100, [14, 70, 200, 550, 750, 950]),
  street(19, "orange", "Biergartenplatz", "Biergarten", 200, 100, [16, 80, 220, 600, 800, 1000]),
  { i: 20, type: "parking", name: "Frei Parken", short: "Frei Parken" },
  street(21, "rot", "Kulissenweg", "Kulissenweg", 220, 150, [18, 90, 250, 700, 875, 1050]),
  chance(22),
  street(23, "rot", "Paukenstraße", "Paukenstraße", 220, 150, [18, 90, 250, 700, 875, 1050]),
  street(24, "rot", "Premierenplatz", "Premierenplatz", 240, 150, [20, 100, 300, 750, 925, 1100]),
  station(25, "Zoobahnhof", "Zoobahnhof"),
  street(26, "gelb", "Zitronengasse", "Zitronengasse", 260, 150, [22, 110, 330, 800, 975, 1150]),
  street(27, "gelb", "Safranstraße", "Safranstraße", 260, 150, [22, 110, 330, 800, 975, 1150]),
  utility(28, "Pumpwerk Glückauf", "Pumpwerk"),
  street(29, "gelb", "Honigmarkt", "Honigmarkt", 280, 150, [24, 120, 360, 850, 1025, 1200]),
  { i: 30, type: "gotojail", name: "Gehe ins Gefängnis", short: "Ab in den Bau" },
  street(31, "gruen", "Tannenchaussee", "Tannenchaussee", 300, 200, [26, 130, 390, 900, 1100, 1275]),
  street(32, "gruen", "Golfplatzring", "Golfplatzring", 300, 200, [26, 130, 390, 900, 1100, 1275]),
  chest(33),
  street(34, "gruen", "Villenhügel", "Villenhügel", 320, 200, [28, 150, 450, 1000, 1200, 1400]),
  station(35, "Fernbahnhof", "Fernbahnhof"),
  chance(36),
  street(37, "dunkelblau", "Champagnerufer", "Champagnerufer", 350, 200, [35, 175, 500, 1100, 1300, 1500]),
  { i: 38, type: "tax", name: "Zusatzsteuer", short: "Zusatzsteuer", amount: 100 },
  street(39, "dunkelblau", "Goldknopfallee", "Goldknopfallee", 400, 200, [50, 200, 600, 1400, 1700, 2000]),
];

export const GROUPS = {
  braun: { name: "Braun", color: "#8a5a3c", spaces: [1, 3] },
  hellblau: { name: "Hellblau", color: "#8ccfe8", spaces: [6, 8, 9] },
  pink: { name: "Pink", color: "#d6468f", spaces: [11, 13, 14] },
  orange: { name: "Orange", color: "#ec8a2c", spaces: [16, 18, 19] },
  rot: { name: "Rot", color: "#d5362f", spaces: [21, 23, 24] },
  gelb: { name: "Gelb", color: "#f1c92b", spaces: [26, 27, 29] },
  gruen: { name: "Grün", color: "#2f9457", spaces: [31, 32, 34] },
  dunkelblau: { name: "Dunkelblau", color: "#2b4c9f", spaces: [37, 39] },
  bahnhof: { name: "Bahnhöfe", color: "#3f3a36", spaces: [5, 15, 25, 35] },
  werk: { name: "Werke", color: "#a89c84", spaces: [12, 28] },
};

export const DECKS = {
  chance: { name: "Überraschung" },
  chest: { name: "Stadtkasse" },
};

// Wirkungen (genau eine je Karte):
//   goto: Feld            vorrücken, über Los gibt es Geld
//   nearest: 'station'    zum nächsten Bahnhof, doppelte Miete
//   nearest: 'utility'    zum nächsten Werk, neu würfeln und 10-fache Augenzahl
//   back: n               n Felder zurück
//   jail: true            ins Gefängnis
//   jailFree: true        Freikarte, bleibt beim Spieler
//   money: ±n             von/an Bank
//   each: ±n              von jedem / an jeden Mitspieler
//   repairs: [Haus, Hotel]
export const CARDS = {
  chance: [
    { id: "c-goldknopf", text: "Du hast im Lotto geträumt und willst standesgemäß wohnen. Rücke vor zur Goldknopfallee.", goto: 39 },
    { id: "c-los", text: "Alles auf Anfang, diesmal mit Taschengeld. Rücke vor bis auf Los.", goto: 0 },
    { id: "c-premiere", text: "Heute Abend ist Premiere und du hast Karten. Rücke vor zum Premierenplatz. Kommst du über Los, kassiere 200 M.", goto: 24 },
    { id: "c-flieder", text: "Der Flieder blüht, das musst du riechen. Rücke vor zum Fliederweg. Kommst du über Los, kassiere 200 M.", goto: 11 },
    { id: "c-bahn1", text: "Schienenersatzverkehr! Rücke vor zum nächsten Bahnhof. Gehört er jemandem, zahlst du die doppelte Miete. Ist er frei, darfst du ihn kaufen.", nearest: "station" },
    { id: "c-bahn2", text: "Dein Anschlusszug wartet ausnahmsweise. Rücke vor zum nächsten Bahnhof. Gehört er jemandem, zahlst du die doppelte Miete. Ist er frei, darfst du ihn kaufen.", nearest: "station" },
    { id: "c-werk", text: "Bei dir flackert das Licht und der Hahn tropft. Rücke vor zum nächsten Werk. Gehört es jemandem, würfle neu und zahle das Zehnfache der Augen. Ist es frei, darfst du es kaufen.", nearest: "utility" },
    { id: "c-dividende", text: "Deine Aktien an der Gurkenfabrik werfen etwas ab. Du bekommst 50 M.", money: 50 },
    { id: "c-frei", text: "Deine Tante ist Anwältin. Mit dieser Karte kommst du einmal kostenlos aus dem Gefängnis. Behalte sie, bis du sie brauchst oder eintauschst.", jailFree: true },
    { id: "c-zurueck", text: "Schlüssel vergessen! Gehe 3 Felder zurück.", back: 3 },
    { id: "c-gefaengnis", text: "Der Blitzer hat dein Winken nicht als Gruß gewertet. Gehe direkt ins Gefängnis. Du kommst nicht über Los und kassierst keine 200 M.", jail: true },
    { id: "c-renovieren", text: "Der Schornsteinfeger hat genau hingesehen. Lass renovieren und zahle 25 M je Haus und 100 M je Hotel.", repairs: [25, 100] },
    { id: "c-parkschein", text: "Der Parkschein lag verkehrt herum. Zahle 15 M Strafe.", money: -15 },
    { id: "c-hafen", text: "Am Kai wartet frischer Fisch. Fahre zum Hafenbahnhof. Kommst du über Los, kassiere 200 M.", goto: 5 },
    { id: "c-vorsitz", text: "Du wirst zur Hausversammlungsleitung gewählt und gibst eine Runde aus. Zahle jedem Mitspieler 50 M.", each: -50 },
    { id: "c-bausparen", text: "Dein Bausparvertrag ist endlich fällig. Du bekommst 150 M.", money: 150 },
  ],
  chest: [
    { id: "k-los", text: "Der Bürgermeister winkt dich nach vorn. Rücke vor bis auf Los.", goto: 0 },
    { id: "k-irrtum", text: "Die Bank hat sich verrechnet, und zwar zu deinen Gunsten. Du bekommst 200 M.", money: 200 },
    { id: "k-arzt", text: "Hexenschuss beim Möbeltragen. Zahle 50 M für die Behandlung.", money: -50 },
    { id: "k-flohmarkt", text: "Dein Dachbodenfund ist doch kein Plunder. Der Verkauf bringt dir 50 M.", money: 50 },
    { id: "k-frei", text: "Du kennst die Gefängnisköchin aus der Schule. Mit dieser Karte kommst du einmal kostenlos aus dem Gefängnis. Behalte sie, bis du sie brauchst oder eintauschst.", jailFree: true },
    { id: "k-gefaengnis", text: "Die Sache mit dem geliehenen Maibaum fliegt auf. Gehe direkt ins Gefängnis. Du kommst nicht über Los und kassierst keine 200 M.", jail: true },
    { id: "k-urlaub", text: "Die Urlaubskasse ist voll, das Wetter schlecht. Du bekommst 100 M.", money: 100 },
    { id: "k-steuer", text: "Das Finanzamt hat deine Quittungen gefunden. Du bekommst 20 M zurück.", money: 20 },
    { id: "k-geburtstag", text: "Du hast Geburtstag und alle haben das Geschenk vergessen. Jeder Mitspieler gibt dir 10 M.", each: 10 },
    { id: "k-versicherung", text: "Die Versicherung zahlt, ganz ohne Nachfragen. Du bekommst 100 M.", money: 100 },
    { id: "k-krankenhaus", text: "Einzelzimmer mit Blick auf den Parkplatz. Zahle dem Krankenhaus 100 M.", money: -100 },
    { id: "k-schule", text: "Klassenfahrt, Kopiergeld, Kuchenbasar. Zahle 50 M an die Schule.", money: -50 },
    { id: "k-beratung", text: "Du hast dem Nachbarn beim Regal geholfen und es Beratung genannt. Du bekommst 25 M.", money: 25 },
    { id: "k-strasse", text: "Vor deinen Häusern wird das Pflaster erneuert. Zahle 40 M je Haus und 115 M je Hotel.", repairs: [40, 115] },
    { id: "k-kuerbis", text: "Zweiter Platz beim Kürbiswiegen. Du bekommst 10 M Preisgeld.", money: 10 },
    { id: "k-erbe", text: "Großonkel Alfred hat an dich gedacht. Du erbst 100 M.", money: 100 },
  ],
};

export const TOKENS = [
  { id: "traktor", name: "Traktor" },
  { id: "ente", name: "Badeente" },
  { id: "koffer", name: "Koffer" },
  { id: "rakete", name: "Rakete" },
  { id: "kaktus", name: "Kaktus" },
  { id: "kessel", name: "Teekessel" },
  { id: "sofa", name: "Sofa" },
  { id: "gitarre", name: "Gitarre" },
];

export const COLORS = ["#d23b3b", "#2463b8", "#e2a60f", "#2c8f58", "#8a3fa6", "#e0742a"];

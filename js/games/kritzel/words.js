// Kritzelraten: word packs. "normal" is the sum of the themes; the themes share no word with each other.
const TEXT = {
  leicht: `Apfel Auge Auto Bagger Ball Banane Baum Bein Berg Bett Blatt Blitz Blume Brief Brille Brot Buch Bus Drache Ei Eimer Eis Ente Erdbeere Eule Fahne
    Fenster Feuer Fisch Flasche Fuß Gabel Geschenk Gespenst Glas Hammer Hand Hase Haus Herz Hose Hund Hut Igel Insel Kaktus Käse Katze Kerze Kirsche Kleid
    Knochen Krone Kuchen Kuh Lampe Leiter Löffel Luftballon Maus Messer Mond Mund Mütze Nase Ohr Pilz Pinguin Pizza Rakete Regen Regenbogen Regenschirm
    Ring Roboter Schaf Schere Schiff Schlange Schloss Schlüssel Schnecke Schneemann Schuh Schwein Sonne Spinne Stern Stift Stuhl Tasse Teller Tisch Tor
    Treppe Tür Turm Uhr Wolke Würfel Wurm Zahn Zaun Zelt Zug`,
  schwer: `Abendrot Achterbahnfahrt Alarmanlage Albtraum Angsthase Applaus Aprilscherz Ausrede Autopanne Bauchschmerzen Baustelle Beule Bienenstich Blindekuh
    Brieffreundschaft Brückentag Dachdecker Diät Diebstahl Doppelgänger Dornröschen Dschungel Echo Eifersucht Eisprinzessin Erdbeben Erfindung Eselsbrücke
    Eselsohr Faulheit Feierabend Fernweh Feuerprobe Fingerspitzengefühl Flaschenpost Flitterwochen Flugangst Freiheit Freundschaft Frühjahrsputz Frühstück
    Führerschein Gänsehaut Gedankenblitz Geheimnis Geisterfahrer Geizhals Gewissen Glückspilz Glühwein Gruppenfoto Hausaufgaben Heimweh Hexenschuss
    Himbeereis Hitzewelle Hochstapler Höhenangst Holzweg Hypnose Jahreszeit Kaffeeklatsch Kartenhaus Katzenjammer Katzensprung Kettenreaktion Klassenfahrt
    Klimawandel Kopfkino Kopfschmerzen Krokodilstränen Kurzschluss Lampenfieber Langeweile Langschläfer Leseratte Liebeskummer Luftschloss Magie
    Mauerblümchen Mitternacht Mondlandung Morgenmuffel Müdigkeit Muskelkater Mutprobe Nachbarschaft Nachtisch Nashornkäfer Nervensäge Notausgang Ohrwurm
    Ordnung Pechvogel Rampenlicht Rätsel Reiseziel Rückenwind Ruhestand Salzstreuer Sauwetter Schadenfreude Schattenspiel Schichtwechsel Schlaflied
    Schluckauf Schneeballschlacht Schnupfen Schulweg Schwarzfahrer Schwerkraft Seekrankheit Selbstgespräch Sonnenbrand Spaßbremse Spiegelbild Sprichwort
    Stau Steuererklärung Stille Stromausfall Tagtraum Tauziehen Tischmanieren Tollpatsch Traumhaus Treppenwitz Überraschung Umarmung Umweg Unfall
    Verspätung Vollmond Wackelkontakt Warteschlange Wasserschaden Wettervorhersage Wiederholung Windstille Wolkenbruch Wunder Zahnfee Zeitdruck Zeitlupe
    Zeitreise Zufall Zugvogel Zukunft Zungenbrecher Zwickmühle Zwillinge`,
  tiere: `Adler Affe Ameise Bär Biber Biene Chamäleon Dachs Delfin Dinosaurier Drache Eichhörnchen Eidechse Einhorn Eisbär Elefant Ente Esel Eule Faultier Fisch
    Flamingo Fledermaus Fliege Frosch Fuchs Gans Giraffe Gorilla Hahn Hai Hamster Hase Hirsch Huhn Hummel Hummer Hund Igel Kamel Känguru Kaninchen Katze
    Koala Krake Krebs Krokodil Kröte Kuh Lama Leopard Libelle Löwe Marienkäfer Maulwurf Maus Meerschweinchen Möwe Mücke Muschel Nashorn Nilpferd Otter
    Panda Papagei Pfau Pferd Pinguin Qualle Rabe Raupe Reh Robbe Schaf Schildkröte Schlange Schmetterling Schnecke Schwan Schwein Seepferdchen Seestern
    Specht Spinne Storch Taube Tiger Wal Walross Wespe Wildschwein Wolf Wurm Zebra Ziege`,
  essen: `Ananas Apfel Banane Birne Blaubeere Blumenkohl Bohne Bonbon Brezel Brokkoli Brot Brötchen Burger Butter Ei Eis Erbse Erdbeere Gurke Himbeere Honig
    Joghurt Kaffee Kakao Karotte Kartoffel Käse Keks Kirsche Kiwi Knoblauch Knödel Kokosnuss Kuchen Kürbis Lebkuchen Limonade Lutscher Mais Mango
    Marmelade Melone Milch Muffin Nudeln Nuss Orange Paprika Pfannkuchen Pfirsich Pflaume Pilz Pizza Pommes Popcorn Radieschen Saft Salat Sandwich
    Schnitzel Schokolade Spaghetti Spargel Spiegelei Suppe Sushi Tee Tomate Torte Waffel Weintraube Würstchen Zitrone Zwiebel`,
  orte: `Ampel Aufzug Bäckerei Bahnhof Balkon Bauernhof Baumhaus Brücke Brunnen Burg Dach Denkmal Fabrik Fenster Flughafen Garten Haus Hütte Iglu Kirche
    Krankenhaus Leuchtturm Museum Pyramide Scheune Schloss Schornstein Schule Schwimmbad Spielplatz Stadion Straße Supermarkt Tor Treppe Tunnel Tür Turm
    Windmühle Wolkenkratzer Zaun Zelt Zirkus Zoo`,
  zuhause: `Angel Anspitzer Anzug Armband Axt Backofen Badehose Badewanne Batterie Besen Bett Bild Bildschirm Bleistift Bohrer Brief Briefkasten Briefmarke Brille
    Buch Bürste Computer Decke Drucker Dusche Eimer Fernbedienung Fernglas Fernseher Flasche Föhn Füller Gabel Geldbeutel Gießkanne Glas Globus Glühbirne
    Gürtel Halskette Hammer Handschuh Handtuch Handy Hängematte Harke Hausschuh Heft Helm Hemd Herd Hose Hut Jacke Kabel Kalender Kamera Kamm Kerze Kette
    Kissen Kleber Kleid Knopf Koffer Kommode Kompass Kopfhörer Korb Krawatte Krone Kühlschrank Lampe Landkarte Lautsprecher Leiter Lineal Löffel Lupe
    Magnet Mantel Maßband Matratze Messer Mikrofon Mikroskop Mikrowelle Mixer Mülleimer Mütze Nagel Netz Nudelholz Ohrring Pfanne Pinsel Pinzette Pullover
    Radiergummi Radio Ranzen Rasenmäher Regal Regenschirm Reißverschluss Ring Rock Rucksack Säge Sandale Schal Schaufel Schaukelstuhl Schere Schlafanzug
    Schlüssel Schneebesen Schrank Schraube Schraubenzieher Schubkarre Schuh Schürze Schüssel Seife Seil Sessel Socke Sofa Sonnenbrille Spaten Spiegel
    Staubsauger Steckdose Stiefel Stift Stuhl Tasche Taschenlampe Taschenrechner Tasse Tastatur Telefon Teleskop Teller Teppich Tisch Toaster Toilette
    Topf Uhr Vase Vorhang Waschbecken Waschmaschine Wasserkocher Wecker Zahnbürste Zahnpasta Zange Zeitung`,
  fahrzeuge: `Anker Auto Bagger Bus Fahrrad Fallschirm Feuerwehrauto Floß Flugzeug Heißluftballon Hubschrauber Kanu Kran Krankenwagen Kutsche Lastwagen Lenkrad
    Lokomotive Motorrad Müllauto Polizeiauto Rakete Raumschiff Reifen Rennwagen Roller Rollschuh Ruderboot Satellit Schiff Schlitten Schlittschuh
    Segelboot Seilbahn Skateboard Straßenbahn Tandem Tankstelle Taxi Traktor U-Boot Zeppelin Zug`,
  natur: `Ameisenhaufen Ast Bach Baum Baumkrone Baumstumpf Berg Bienenstock Blatt Blitz Blume Busch Eichel Eisberg Eiszapfen Erde Feld Feuer Fluss Gänseblümchen
    Gewitter Höhle Insel Kaktus Kastanie Kleeblatt Komet Lagerfeuer Maulwurfshügel Meer Milchstraße Mond Mondfinsternis Nebel Oase Palme Palmeninsel
    Pfütze Planet Polarlicht Pusteblume Rauch Regen Regenbogen Sanddüne Schilf Schnee Schneeflocke Schneemann See Seerose Sonne Sonnenblume Stein Stern
    Sternschnuppe Strand Sturm Tanne Tannenzapfen Teich Tornado Tropfen Tulpe Vulkan Wald Wasserfall Welle Wiese Wolke Wurzel Wüste`,
  menschen: `Arm Arzt Astronaut Auge Außerirdischer Baby Bäcker Bart Bauer Bein Clown Cowboy Daumen Ellenbogen Engel Faust Fee Feuerwehrmann Finger Friseur Fuß
    Fußabdruck Gärtner Gehirn Gespenst Haare Hals Hand Herz Hexe Jongleur Kapitän Knie Knochen Koch König Königin Kopf Lehrer Maler Meerjungfrau Mumie
    Mund Nase Ninja Ohr Osterhase Pilot Pirat Polizist Postbote Prinzessin Richter Ritter Roboter Schnurrbart Schulter Skelett Superheld Taucher Vampir
    Weihnachtsmann Zahn Zahnarzt Zauberer Zeh Zopf Zunge Zwerg`,
  hobby: `Achterbahn Akkordeon Angeln Backen Ball Basketball Bauklotz Bowling Boxhandschuh Drachenfliegen Fahne Feuerwerk Flöte Fußball Gähnen Geige Geschenk
    Gitarre Glocke Harfe Jojo Jonglieren Karussell Kerzenständer Klatschen Klavier Klettern Kochen Kreisel Lachen Lesen Luftballon Malen Maske Medaille
    Murmel Niesen Pokal Puppe Puzzle Reiten Rennen Riesenrad Rutsche Rutschen Sandburg Sandkasten Saxofon Schach Schallplatte Schaukel Schaukeln Schlafen
    Schreiben Schwimmen Segeln Seifenblase Singen Ski Snowboard Spielkarte Springen Surfbrett Tanzen Teddybär Tennisschläger Tischtennis Trampolin
    Triangel Trommel Trompete Turnen Wandern Weinen Winken Würfel Xylofon Zelten Zielscheibe`,
  maerchen: `Adventskranz Aquarium Bogen Briefträger Drachenei Dreizack Einkaufswagen Essstäbchen Fackel Fahrkarte Froschkönig Geburtstag Geisterhaus Geldschein
    Hexenhaus Hochzeit Hufeisen Hundehütte Hydrant Käfig Kanone Katzenklo Kaugummi Kessel Kinderwagen Kristallkugel Krücke Laterne Lebkuchenhaus
    Märchenbuch Münze Osterei Parkbank Pfeil Pflaster Picknick Riesenbohne Ritterburg Rollstuhl Sanduhr Sattel Schatz Schatzkarte Schatztruhe Schild
    Schultüte Schwert Sonnenuntergang Sparschwein Spinnennetz Spritze Strohhalm Thermometer Thron Urlaub Verband Vogelnest Vogelscheuche Waage Wegweiser
    Weihnachtsbaum Wunderlampe Zahnlücke Zauberhut Zauberspiegel Zauberstab Zaubertrank`,
};

export const PACKS = Object.fromEntries(Object.entries(TEXT).map(([k, t]) => [k, t.split(/\s+/)]));
export const LEVELS = [
  ['leicht', 'Leicht', 'Kurze Dinge, auch mit Kindern'],
  ['normal', 'Normal', 'Alle Themen gemischt'],
  ['schwer', 'Schwer', 'Gefühle, Redensarten, Knobelkram'],
];
export const THEMES = [
  ['tiere', 'Tiere'], ['essen', 'Essen'], ['orte', 'Orte'], ['zuhause', 'Zuhause'], ['fahrzeuge', 'Fahrzeuge'],
  ['natur', 'Natur'], ['menschen', 'Menschen'], ['hobby', 'Hobby'], ['maerchen', 'Märchen'],
];
PACKS.normal = [...new Set(THEMES.flatMap(([id]) => PACKS[id]))];
export const packName = (id) => [...LEVELS, ...THEMES].find((p) => p[0] === id)?.[1] ?? id;

const easy = new Set(PACKS.leicht);
const hard = new Set(PACKS.schwer);
/** 0 easy, 1 normal, 2 hard: harder words are worth more. */
export const levelOf = (word) => (hard.has(word) ? 2 : easy.has(word) ? 0 : 1);
export const poolOf = (ids) => [...new Set(ids.flatMap((id) => PACKS[id] || []))];

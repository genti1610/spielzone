// Wortagenten: word packs. Sorted, no word twice within a pack; packs are merged without duplicates.
const TEXT = {
  leicht: `Affe Apfel Arzt Auge Auto Baby Bad Bahn Ball Banane Bär Bauch Bauer Baum Berg Bett Biene Bild Birne Blatt Blume Boot Brief Brille Brot Brücke Bruder
    Buch Burg Bus Butter Clown Dach Dorf Drache Ei Eimer Eis Elefant Engel Ente Erdbeere Esel Eule Fahrrad Familie Farbe Feder Fee Fenster Feuer Finger
    Fisch Flasche Flugzeug Fluss Frosch Fuchs Fuß Gabel Garten Geist Geld Geschenk Gespenst Giraffe Glas Gras Hai Hand Hase Haus Hemd Herz Hexe Himmel
    Hose Huhn Hund Hut Igel Insel Jacke Kaffee Kaktus Kamel Karte Kartoffel Käse Katze Kerze Kind Kino Kirche Kirsche Kleid Koch Koffer König Kopf Korb
    Krankenhaus Krokodil Krone Küche Kuchen Kuh Kuss Lampe Laterne Lehrer Leiter Licht Löffel Löwe Luft Mais Maler Mantel Markt Maus Meer Messer Milch
    Mond Motor Mücke Mund Musik Mütze Nacht Nadel Nase Nest Nudel Nuss Ohr Oma Onkel Ostern Paket Papier Park Pferd Pilz Pinguin Pirat Pizza Polizei Post
    Prinz Puppe Rakete Regen Reis Ring Ritter Roboter Rock Rose Rucksack Saft Salat Salz Sand Schaf Schatz Schere Schiff Schlange Schloss Schlüssel
    Schnecke Schnee Schokolade Schuh Schule Schwein Schwimmbad See Seife Socke Sofa Sommer Sonne Spiegel Spinne Stadt Stein Stern Stift Strand Straße
    Stuhl Suppe Tanz Tasche Tasse Taxi Tee Telefon Teller Tiger Tisch Tomate Topf Torte Traktor Traum Treppe Tür Turm Uhr Urlaub Vater Vogel Wal Wald Wand
    Wasser Wecker Weihnachten Wiese Wind Winter Wolf Wolke Wurst Zahn Zauberer Zebra Zelt Zitrone Zoo Zucker Zug Zwerg`,
  normal: `Absatz Abzug Akkord Akt Anhänger Anlage Anschluss Atlas Aufgabe Auflage Ausdruck Auslöser Bahn Ballen Band Bank Bart Batterie Bauer Becken Bein
    Berliner Birne Blase Blatt Blende Blüte Bock Bogen Börse Boxer Brause Bremse Brücke Bügel Bulle Bund Chip Dame Decke Deckel Dichtung Dietrich Druck
    Ente Erde Eselsohr Fach Faden Fahne Fall Feder Fernseher Fessel Feuerwerk Figur Fliege Flügel Flur Folge Form Fuge Funken Futter Gang Gehalt Geist
    Gericht Geschoss Gitter Glas Golf Grat Grund Gürtel Hahn Haken Hamburger Handschuh Heide Hering Hexenschuss Horn Hut Jagd Jura Kanal Kapelle Karte
    Kater Kern Kiefer Kippe Kiwi Klammer Kohle Koks Kopf Korn Kragen Krebs Kreuz Krone Krug Kupplung Kurs Ladung Lager Laster Laube Lauf Läufer Leiter
    Leitung Linse Lösung Löwenzahn Luftschloss Mandel Mangel Mast Matte Maus Messe Mine Mittel Moos Mutter Nagel Netz Niete Note Nuss Ohrwurm Ordner Otter
    Pass Pfeife Pflaster Pfund Pickel Pol Pony Presse Puls Quelle Rahmen Rasen Rat Raupe Regler Reif Riegel Riemen Ring Rolle Rost Ruder Runde Satz Schale
    Schalter Scheibe Schein Schild Schimmel Schirm Schlag Schlange Schloss Schnur Schoß Schraube Schuppen Schwamm Schwarm Seite Sender Serie Sohle Spange
    Spinner Spion Spitze Sprung Stab Stamm Star Stärke Steuer Stich Stock Stoff Stollen Strauß Strich Strom Strudel Tafel Takt Taste Tau Toast Ton Tor
    Träger Tritt Umschlag Verband Verstärker Wanze Watt Welle Wende Wirbel Wurf Zapfen Zeche Zeile Zeitung Zelle Zentrum Ziegel Zug Zunge Zylinder`,
  schwer: `Abschied Ahnung Alibi Allergie Anfang Anstand Applaus Archiv Ärger Arroganz Atmosphäre Aufstand Aufwand Ausnahme Ausrede Balance Begriff Beichte
    Bereich Beruf Besitz Bilanz Blamage Blockade Bürokratie Chance Chaos Charakter Charme Debatte Demokratie Diagnose Dialekt Diät Disziplin Dogma Duell
    Ebbe Ehre Ehrgeiz Eifersucht Einfluss Eitelkeit Eleganz Energie Entwurf Epoche Erfolg Erinnerung Ersatz Ethik Etikett Evolution Ewigkeit Exil
    Experiment Fassade Feigheit Flaute Fluch Flucht Format Fortschritt Freiheit Frieden Frist Fusion Galaxie Geduld Gegenteil Geheimnis Geiz Generation
    Genie Gerücht Geschmack Gewissen Gewohnheit Glaube Gleichgewicht Glück Gnade Grammatik Grenze Haltung Harmonie Heimat Hoffnung Horizont Humor Hypnose
    Hypothese Ideal Identität Illusion Impuls Inflation Instinkt Intrige Inventar Ironie Irrtum Jugend Kapital Kapitel Karriere Kategorie Klausel Klima
    Klischee Koalition Kompetenz Kompliment Kompromiss Konflikt Konkurrenz Kontrast Kosmos Kredit Krise Kritik Kultur Labyrinth Langeweile Legende
    Leidenschaft Logik Lücke Luxus Macht Manieren Maßstab Melancholie Mentor Metapher Methode Miete Migräne Misstrauen Mitleid Moment Monopol Moral Motiv
    Mut Mythos Nachbar Neid Nerv Neugier Norm Nostalgie Nuance Opfer Opposition Optimismus Orakel Ordnung Panik Parade Paradox Parodie Patent Pathos
    Perspektive Phase Philosophie Plagiat Politik Präsenz Prestige Prinzip Privileg Prognose Protest Provinz Prozess Pubertät Quote Rache Rausch Reform
    Regel Reichweite Relikt Resonanz Respekt Revolution Rhythmus Risiko Ritual Routine Ruhm Sackgasse Schicksal Schwung Sehnsucht Skandal Skepsis
    Spekulation Spiegelung Stille Stolz Strategie Stress Symbol Symmetrie Tabu Taktik Talent Tarnung Tempo Theorie These Toleranz Tradition Trend Triumph
    Trost Tugend Überfluss Umweg Ursache Urteil Utopie Verdacht Vernunft Verrat Version Vertrauen Verzicht Vision Vorurteil Vorwand Wahnsinn Wahrheit
    Wandel Widerspruch Wille Würde Zensur Zitat Zorn Zuversicht Zweifel Zyklus`,
  natur: `Adler Affe Ameise Amsel Bach Bär Baum Berg Biber Biene Birke Blatt Blitz Blume Blüte Boden Bucht Busch Dachs Delfin Distel Donner Dorn Drache Düne
    Eber Efeu Eiche Eidechse Eis Eisberg Elch Elefant Ente Erde Esel Eule Falke Farn Feder Feld Fels Fichte Fisch Flamme Fledermaus Fliege Flosse Fluss
    Forelle Frosch Frost Fuchs Gans Gebirge Geier Gipfel Giraffe Gletscher Gras Grille Gurke Hafer Hagel Hai Hecht Heide Hirsch Höhle Huhn Hummel Hund
    Igel Insel Käfer Kaktus Kamel Katze Kiefer Klee Klippe Knospe Komet Koralle Krabbe Kralle Kranich Krater Krokodil Kröte Küken Küste Lachs Laub Lawine
    Löwe Luchs Mammut Maus Meer Mond Moor Moos Motte Möwe Mücke Muschel Nebel Nest Orkan Otter Palme Panda Panther Pfau Pferd Pfote Pilz Pinguin Qualle
    Quelle Rabe Ranke Raupe Regen Reh Robbe Rose Rüssel Sand Schaf Schatten Schlamm Schlange Schnabel Schnecke Schnee Schwan Schwanz Schwein See Sonne
    Specht Spinne Stamm Steppe Stern Stier Storch Strand Strauch Sturm Sumpf Tal Tanne Tau Teich Tiger Tulpe Ufer Uhu Vulkan Wal Wald Weide Welle Wiese
    Wind Wolf Wolke Wurm Wurzel Wüste Zebra Ziege Zweig`,
  essen: `Ananas Apfel Aprikose Aroma Auflauf Bäcker Banane Basilikum Beere Besteck Bier Blech Bohne Bonbon Braten Brei Brezel Brot Brühe Butter Dattel Dill
    Dotter Durst Ei Eintopf Erbse Erdbeere Essig Feige Fett Fladen Fleisch Füllung Gelee Gericht Gewürz Glasur Grill Grütze Gulasch Hähnchen Hefe Himbeere
    Honig Hopfen Hunger Imbiss Ingwer Joghurt Kaffee Kakao Kalb Kantine Karotte Käse Keks Kellner Kern Kirsche Kiwi Knödel Kohl Kokos Korn Krapfen Kräuter
    Krümel Kruste Küche Kuchen Kümmel Kürbis Lakritze Lauch Lebkuchen Limette Linse Mais Malz Mandel Mango Marmelade Mehl Melone Menü Milch Minze Mohn
    Möhre Most Müsli Nudel Nuss Obst Öl Olive Orange Paprika Pastete Pfeffer Pfirsich Pflaume Pizza Pommes Praline Pudding Quark Quitte Radieschen Rahm
    Reis Rettich Rezept Roggen Rosine Rübe Saft Sahne Salat Salz Schinken Schnitzel Semmel Senf Sirup Sorbet Spargel Speck Spieß Spinat Sprudel Suppe Tee
    Teig Tomate Torte Traube Trüffel Vanille Waffel Wein Weizen Wirt Wurst Zimt Zitrone Zucker Zunge Zwiebel`,
  dinge: `Anker Anzug Armband Axt Bad Ball Band Batterie Becher Besen Bett Beutel Bild Birne Bleistift Bohrer Brett Brief Brille Brosche Buch Bügel Bürste Couch
    Dach Decke Deckel Diele Docht Dose Draht Eimer Fackel Faden Fahne Fass Feile Fenster Filter Flasche Föhn Gabel Garn Gitter Glas Glocke Gürtel Hahn
    Haken Halm Hammer Handschuh Harke Haube Hebel Heft Hemd Herd Hose Hut Jacke Kabel Kachel Käfig Kamin Kamm Kanne Kappe Karte Kasten Kerze Kessel Kette
    Kissen Kiste Klammer Klingel Knopf Knoten Koffer Kompass Korb Korken Krawatte Kreide Krone Kübel Kugel Lampe Laterne Leiter Lineal Löffel Lupe Mantel
    Maske Matratze Messer Münze Mütze Nadel Nagel Netz Ofen Ordner Paket Pfanne Pfeife Pflaster Pinsel Plakat Puppe Rahmen Rasierer Regal Riegel Ring Rock
    Rucksack Sack Säge Schal Schale Schere Schirm Schlauch Schleife Schlüssel Schnalle Schrank Schraube Schublade Schuh Schüssel Schwamm Seife Seil Sessel
    Sieb Siegel Socke Spiegel Spiel Spritze Stab Stecker Stempel Stiefel Stift Stock Stuhl Tafel Tapete Tasche Tasse Teller Teppich Tisch Topf Truhe Tuch
    Tür Uhr Vase Vorhang Waage Wand Wanne Wecker Weste Wippe Würfel Zahn Zange Zaun Zelt Zettel Zügel Zylinder`,
  orte: `Abgrund Acker Allee Altar Ampel Aquarium Arena Aufzug Auto Autobahn Bahnhof Balkon Bank Basar Bauernhof Boot Brücke Brunnen Bühne Bunker Burg Büro Bus
    Deich Denkmal Dom Dorf Fabrik Fähre Fahrrad Farm Flagge Floß Flughafen Flugzeug Forum Friedhof Galerie Garage Garten Gasse Gefängnis Gleis Grenze
    Hafen Halle Haus Heim Hof Hotel Hütte Iglu Jacht Kabine Kai Kanal Kanu Kapelle Karussell Kaserne Keller Kino Kiosk Kirche Kloster Kneipe Kran Kreuzung
    Kuppel Kurve Kutsche Labor Laden Lager Leuchtturm Loge Markt Mast Mauer Mine Mühle Museum Oase Oper Palast Park Pfad Pier Platz Pool Post Rakete Rampe
    Rathaus Rennbahn Ruine Saal Schacht Schalter Scheune Schiff Schleuse Schlitten Schloss Schranke Schule Segel Seilbahn Stadion Stadt Stall Station Steg
    Straße Tankstelle Taxi Tempel Theater Thron Tor Traktor Treppe Tresor Tunnel Turm Ufo Universität Villa Wagen Waggon Werft Werkstatt Zeche Zirkus Zoll
    Zoo Zug`,
  menschen: `Akrobat Anwalt Apotheker Architekt Arm Arzt Astronaut Auge Bäcker Bankräuber Bart Bauarbeiter Bauch Bauer Bettler Bibliothekar Braut Briefträger
    Bürgermeister Chef Chirurg Clown Cousin Daumen Detektiv Dieb Dirigent Ellenbogen Enkel Erfinder Ferse Feuerwehr Finger Fingerabdruck Fischer Florist
    Fotograf Friseur Fuß Gärtner Gast Gehirn Glatze Großmutter Hals Hausmeister Haut Hebamme Henker Herz Hüfte Imker Jäger Kaiser Kapitän Kassierer
    Kellner Kinn Klempner Knie Knochen Koch Komiker Kommissar Künstler Lehrer Leibwächter Lippe Lokführer Lunge Magen Maler Matrose Mechaniker Metzger
    Model Muskel Nachtwächter Narbe Nase Notar Ohr Optiker Pfarrer Pianist Pilot Pirat Präsident Professor Rentner Reporter Richter Rippe Sänger Schäfer
    Schauspieler Schmied Schneider Schornsteinfeger Schulter Sekretär Sheriff Skelett Soldat Spion Steuermann Stirn Tänzer Taucher Tierarzt Tischler
    Tourist Trauzeuge Wade Wimper Winzer Zahnarzt Zehe Zeuge Zopf Zunge Zwilling`,
  fantasie: `Alchemist Amulett Besen Drache Dschinn Einhorn Eiskönigin Elfe Fabelwesen Falltür Fee Festung Fluch Froschkönig Geheimgang Geist Gespenst Gift
    Glaskugel Gnom Golem Gral Greif Halbling Held Hexe Höhle Irrlicht Kerker Kessel Klabautermann Kobold König Krieger Kristall Kürbis Labyrinth
    Lampengeist Legende Mantel Meerjungfrau Monster Mumie Nixe Nymphe Oger Orakel Orden Pergament Phönix Prophet Rapunzel Riese Ring Ritter
    Rumpelstilzchen Rune Rüstung Säbel Schatten Schatzkarte Schicksal Schneewittchen Schwert Seeungeheuer Siegel Sirene Skelett Spindel Spuk Stab
    Sternenstaub Tarnkappe Thron Trank Traumfänger Troll Turmzimmer Umhang Unterwelt Vampir Verlies Waldgeist Wasserspeier Werwolf Wichtel Wunschbrunnen
    Zauberbuch Zauberer Zauberstab Zeitreise Zentaur Zepter Zwerg Zyklop`,
  sport: `Abpfiff Abseits Angriff Anpfiff Aufschlag Auswechslung Badminton Bahn Ball Bande Bowling Boxring Brett Dart Diskus Doping Dribbling Duell Eishockey
    Elfmeter Endspiel Fallschirm Fan Fechten Finale Foul Freistoß Fußball Gegner Gewicht Golf Halbzeit Handball Hantel Helm Hürde Jockey Joggen Judo Kanu
    Kapitän Karate Kegel Klettern Korb Latte Libero Linie Mannschaft Marathon Matte Medaille Netz Pfosten Pokal Puck Punkt Rad Radrennen Reck Regatta
    Ringer Rudern Sattel Schach Schiedsrichter Schläger Schlittschuh Schnorchel Segel Sieger Skateboard Ski Slalom Sprint Sprungturm Staffel Start
    Surfbrett Tabelle Tackling Tennis Titel Tor Torwart Trainer Trampolin Tribüne Trikot Turnen Turnier Urkunde Verteidiger Volleyball Weltmeister Wette
    Würfel Yoga Zielscheibe Zuschauer`,
  abenteuer: `Abenteuer Agent Alarm Alibi Angel Antenne Anwalt Arzt Atom Auktion Beweis Bogen Bote Bremse Buchstabe Bund Chor Code Daten Detektiv Diamant Dieb
    Diplom Dirigent Echo Eid Elfe Engel Erbe Fabel Falle Farbe Fehler Ferien Fest Feuer Figur Film Finale Flöte Formel Foto Frage Funk Gast Gedicht Geige
    Geist Geld Gesetz Gitarre Gold Harfe Held Hexe Idee Insekt Jäger Joker Jubel Kaiser Kapitän Karneval Kette Klang Klavier Koch Komödie König Kraft
    Kreis Kunst Kupfer Kurs Laser Licht Lied List Los Lotse Magie Magnet Maler Märchen Marke Maschine Matrose Meister Melodie Metall Minute Mode Motor
    Musik Narbe Narr Nixe Note Null Orden Orgel Pass Pause Pfand Pfeil Pilot Pirat Plan Pokal Preis Prinz Probe Puls Punkt Puzzle Quiz Radar Rätsel Raub
    Rauch Rekord Richter Riese Ritter Roboter Rolle Roman Ruder Sage Satz Schach Schatz Scheibe Schild Schrift Schuld Schwert Signal Silber Skizze Sprung
    Spur Stahl Stimme Strom Stunde Tanz Taucher Tinte Titel Ton Traum Trick Trommel Trompete Turnier Urlaub Vertrag Virus Wache Wahl Wappen Welt Wette
    Wissen Witz Wunder Zahl Zauber Zeichen Zeit Zeuge Ziel Zirkel Zufall Zukunft Zwerg`,
};

export const PACKS = Object.fromEntries(Object.entries(TEXT).map(([k, t]) => [k, t.split(/\s+/)]));

export const LEVELS = [
  ['leicht', 'Leicht', 'Alltag, auch mit Kindern'],
  ['normal', 'Normal', 'Viele Wörter mit zwei Bedeutungen'],
  ['schwer', 'Schwer', 'Abstrakte Begriffe'],
];
export const THEMES = [
  ['natur', 'Natur'], ['essen', 'Essen'], ['dinge', 'Dinge'], ['orte', 'Orte'], ['menschen', 'Menschen'],
  ['fantasie', 'Fantasie'], ['sport', 'Sport'], ['abenteuer', 'Abenteuer'],
];
export const packName = (id) => [...LEVELS, ...THEMES].find((p) => p[0] === id)?.[1] ?? id;

export const poolOf = (ids) => [...new Set(ids.flatMap((id) => PACKS[id] || []))];

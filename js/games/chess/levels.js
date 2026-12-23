// The eight opponents. `book`: how many half moves from the opening book they know.
export const LEVELS = [
  { id: 1, name: 'Neuling', text: 'Übersieht fast alles', play: { depth: 1, noise: 130, careless: 0.12, withQ: false }, book: 2, bonus: 200 },
  { id: 2, name: 'Lehrling', text: 'Schlägt gern, plant nicht', play: { depth: 1, noise: 170, careless: 0.12 }, book: 3, bonus: 350 },
  { id: 3, name: 'Hobby', text: 'Sieht das Nächstliegende', play: { depth: 1, noise: 80, careless: 0.03 }, book: 4, bonus: 550 },
  { id: 4, name: 'Geübt', text: 'Sieht einfache Drohungen', play: { depth: 2, noise: 75 }, book: 6, bonus: 850 },
  { id: 5, name: 'Verein', text: 'Bestraft offene Figuren', play: { depth: 3, noise: 34 }, book: 8, bonus: 1300 },
  { id: 6, name: 'Könner', text: 'Rechnet Kombinationen', play: { depth: 4, noise: 12 }, book: 12, bonus: 1900 },
  { id: 7, name: 'Experte', text: 'Macht kaum Fehler', play: { ms: 4000, nodes: 20000 }, book: 16, bonus: 2800 },
  { id: 8, name: 'Meister', text: 'Volle Stärke, denkt bis 3 s', play: { ms: 3000 }, book: 16, bonus: 4000 },
];

// Skyline Tycoon: Gestaltung. Papier und Tinte auf Holz, gebranntes Orange als einziger Akzent, Grün und Rot nur für Geld. Präfix mk-.
export const CSS = `
.mk-root {
  --grund: #fffcf4; --flaeche: #fbf4e6; --flaeche-2: #f2e7d1; --flaeche-3: #e8d9bc; --linie: #dccbaa;
  --text: #2f2620; --text-2: #655444; --gold: #9a500f; --gold-text: #fffaf0; --plus: #2b6b45; --minus: #a5312b;
  --unten: env(safe-area-inset-bottom, 0px); --spalte: 340px;
  position: absolute; inset: 0; overflow: hidden; background: var(--grund); color: var(--text);
  font: 500 15px/1.4 "Figtree", system-ui, sans-serif; text-align: left; letter-spacing: normal;
  -webkit-tap-highlight-color: transparent; outline: none; color-scheme: light;
}
.mk-root *, .mk-root *::before, .mk-root *::after { box-sizing: border-box; }
.mk-root [hidden] { display: none !important; }
:where(.mk-root) :where(h2, h3, h4, p, ul, ol, dl, dd) { margin: 0; padding: 0; }
:where(.mk-root) :where(ul, ol) { list-style: none; }
:where(.mk-root) :where(h2, h3, h4), .mk-zahl { font-family: "Bricolage Grotesque", "Figtree", system-ui, sans-serif; font-weight: 700; line-height: 1.15; }
:where(.mk-root) :where(button, input, select, summary) { font: inherit; color: inherit; }
:where(.mk-root) :where(button) { appearance: none; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: left; touch-action: manipulation; }
.mk-root :is(button, input, select, summary):focus-visible, .mk-root h2:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.mk-root h2:focus { outline: none; }
.mk-root button:disabled { cursor: default; opacity: .4; }
.mk-zahl { font-variant-numeric: tabular-nums; white-space: nowrap; }
.mk-root svg { display: block; }
.mk-root small { font-size: 13px; color: var(--text-2); font-weight: 500; line-height: 1.35; }
.mk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.mk-board { position: absolute; inset: 0; }
.mk-board canvas { border-radius: 0 !important; }
.mk-hinweis { font-size: 13.5px; color: var(--text-2); }
.mk-gross { font-size: 16.5px; line-height: 1.5; }
.mk-gut, .mk-warn { font-size: 14px; padding: 8px 12px; border-radius: 3px 8px 8px 3px; background: var(--flaeche-2); border-left: 3px solid var(--plus); }
.mk-warn { border-left-color: var(--minus); }
.mk-root .is-plus { color: var(--plus); }
.mk-root .is-minus { color: var(--minus); }

/* ---- Knöpfe ---- */
.mk-btn {
  display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 8px 15px; border-radius: 9px;
  background: var(--flaeche-3); font-weight: 650; text-align: center; line-height: 1.2; transition: background .15s, transform .1s;
}
.mk-btn small { display: block; font-size: 12px; margin-top: 2px; color: inherit; opacity: .85; }
.mk-btn:active { transform: translateY(1px); }
.mk-btn.is-haupt { background: var(--gold); color: var(--gold-text); font-weight: 750; }
.mk-btn.is-gold { box-shadow: inset 0 0 0 1.5px var(--gold); color: var(--gold); background: transparent; }
.mk-btn.is-klein { min-height: 44px; padding: 6px 13px; font-size: 14px; }
.mk-btn.is-riesig { width: 100%; min-height: 58px; font-size: 18px; border-radius: 11px; }
.mk-btn[aria-disabled="true"] { background: var(--flaeche-2); color: var(--text-2); cursor: default; }
.mk-reihe { display: flex; flex-wrap: wrap; gap: 8px; }
.mk-reihe > .mk-btn { flex: 1 1 auto; }
.mk-reihe > .mk-btn.is-haupt { flex: 2 1 130px; }
.mk-vier { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.mk-vier .mk-btn { padding: 6px 2px; }
.mk-mini { min-height: 44px; padding: 4px 10px; border-radius: 8px; background: var(--flaeche-3); font-size: 13.5px; font-weight: 650; text-align: center; }
.mk-wahl { display: inline-flex; background: var(--grund); border-radius: 9px; padding: 3px; gap: 2px; }
.mk-wahl.is-breit { display: flex; width: 100%; }
.mk-wahl button { flex: 1 1 0; min-height: 42px; padding: 4px 8px; border-radius: 7px; text-align: center; font-weight: 600; font-size: 14px; color: var(--text-2); white-space: nowrap; }
.mk-wahl button[aria-pressed="true"] { background: var(--flaeche-3); color: var(--text); box-shadow: inset 0 -2px 0 var(--gold); }
.mk-root .mk-wahl button:disabled { opacity: .75; }
.mk-root .mk-wahl button:disabled[aria-pressed="true"] { opacity: 1; }
.mk-schalter { flex: none; width: 52px; height: 44px; position: relative; }
.mk-schalter::before { content: ""; position: absolute; inset: 8px 1px; border-radius: 20px; background: var(--grund); box-shadow: inset 0 0 0 1.5px #8a7558; transition: background .15s; }
.mk-schalter::after { content: ""; position: absolute; top: 13px; left: 6px; width: 18px; height: 18px; border-radius: 50%; background: #8a7558; transition: transform .15s, background .15s; }
.mk-schalter[aria-checked="true"]::before { background: var(--gold); box-shadow: none; }
.mk-schalter[aria-checked="true"]::after { transform: translateX(22px); background: var(--gold-text); }
.mk-feld { min-height: 44px; width: 100%; padding: 6px 11px; border-radius: 8px; border: 1.5px solid #a08a69; background: var(--grund); font-size: 16px; }
.mk-figur { flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; background: var(--f); }
.mk-figur svg { width: 23px; height: 23px; }
.mk-figur.is-mini { width: 24px; height: 24px; border-radius: 7px; }
.mk-figur.is-mini svg { width: 16px; height: 16px; }

/* ---- Spalte: Kopf (Spieler, Markt) und Fuß (Protokoll, Post, Aktion, Leiste) ---- */
.mk-spalte { position: absolute; top: 10px; right: 10px; bottom: 10px; width: var(--spalte); display: flex; flex-direction: column; gap: 8px; pointer-events: none; }
.mk-spalte > * > * { pointer-events: auto; }
.mk-kopf { display: flex; flex-direction: column; gap: 6px; flex: none; }
.mk-fuss { display: flex; flex-direction: column; gap: 8px; flex: 1 1 0; min-height: 0; justify-content: flex-end; }
.mk-spieler { display: flex; flex-direction: column; border-radius: 12px; overflow: hidden; background: var(--flaeche); box-shadow: 0 0 0 1px var(--linie); }
.mk-chip { display: grid; grid-template-columns: 34px 1fr auto; grid-template-areas: "f n g" "f b b"; column-gap: 10px; align-items: center; width: 100%; min-height: 52px; padding: 7px 12px 7px 10px; border-left: 4px solid transparent; }
.mk-chip + .mk-chip { box-shadow: 0 -1px 0 var(--linie); }
.mk-chip.is-dran { background: var(--flaeche-3); border-left-color: var(--gold); }
.mk-chip.is-raus { opacity: .55; }
.mk-chip > .mk-figur { grid-area: f; }
.mk-chip-name { grid-area: n; display: flex; align-items: center; gap: 6px; min-width: 0; font-weight: 650; }
.mk-chip-name > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mk-chip-name em { font-style: normal; font-size: 12px; font-weight: 600; color: var(--text-2); }
.mk-chip-name em.is-rot { color: var(--minus); }
.mk-chip-geld { grid-area: g; font-size: 17px; }
.mk-besitz { grid-area: b; display: flex; flex-wrap: wrap; gap: 5px; min-height: 9px; align-items: center; }
.mk-besitz > span { display: flex; gap: 1.5px; padding: 1px; border-radius: 3px; }
.mk-besitz > span.is-voll { box-shadow: 0 0 0 1px var(--g); }
.mk-besitz i { width: 7px; height: 7px; border-radius: 1.5px; background: var(--g); }
.mk-besitz i.is-leer { background: var(--grund); box-shadow: inset 0 0 0 1px #8a7558; }
.mk-besitz i.is-hypo { background: repeating-linear-gradient(135deg, var(--g) 0 1.5px, #fbf4e6 1.5px 3px); }
.mk-markt { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; }
.mk-markt button { display: flex; gap: 9px; min-height: 48px; padding: 7px 10px; border-radius: 10px; background: var(--flaeche); box-shadow: 0 0 0 1px var(--linie); min-width: 0; }
.mk-markt button > i { flex: none; width: 4px; border-radius: 2px; background: var(--g); }
.mk-markt button > span { min-width: 0; }
.mk-markt b { display: block; font-size: 13.5px; line-height: 1.25; }
.mk-markt small { display: block; font-size: 12px; }
.mk-prot { flex: 1 1 0; min-height: 0; overflow: hidden; border-radius: 12px; background: var(--flaeche); box-shadow: 0 0 0 1px var(--linie); }
.mk-prot-liste { height: 100%; overflow-y: auto; padding: 8px 12px; overscroll-behavior: contain; }
.mk-prot-liste li { display: flex; font-size: 13.5px; line-height: 1.4; padding: 3px 0 3px 10px; color: #4a3c30; position: relative; }
.mk-prot-liste li::before { content: ""; position: absolute; left: 0; top: 6px; bottom: 6px; width: 3px; border-radius: 2px; background: var(--f, transparent); }
.mk-prot-liste li.mk-zugkopf { padding: 12px 0 3px; color: var(--gold); font-weight: 700; }
.mk-prot-liste li.mk-zugkopf::before { display: none; }
.mk-eingang { display: flex; flex-direction: column; gap: 6px; flex: none; }
.mk-post { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 12px; border-radius: 11px; background: var(--flaeche-2); box-shadow: 0 0 0 1.5px var(--gold); animation: mk-rein .25s ease-out; }
.mk-post p { flex: 1; min-width: 0; font-size: 14px; line-height: 1.3; }
.mk-post small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12.5px; }
.mk-aktion { flex: 0 1 auto; display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 12px; background: var(--flaeche); box-shadow: 0 0 0 1px var(--linie); max-height: 100%; overflow-y: auto; }
.mk-aktion.is-ich { box-shadow: 0 0 0 1.5px var(--gold); }
.mk-lage { display: flex; align-items: center; gap: 10px; min-height: 40px; }
.mk-lage p { flex: 1; min-width: 0; font-size: 15.5px; font-weight: 600; line-height: 1.3; }
.mk-tun { display: flex; flex-direction: column; gap: 9px; }
.mk-tun:empty { display: none; }
.mk-uhr { min-width: 34px; padding: 4px 7px; border-radius: 7px; background: var(--flaeche-3); text-align: center; }
.mk-uhr.is-knapp { background: var(--minus); color: #fffaf0; }
.mk-wuerfel { display: flex; gap: 4px; flex: none; }
.mk-wuerfel > i { width: 28px; height: 28px; padding: 4px; border-radius: 6px; background: #fffcf4; box-shadow: inset 0 0 0 1px #a08a69; display: grid; grid-template-columns: repeat(3, 1fr); place-items: center; }
.mk-wuerfel b { width: 5px; height: 5px; border-radius: 50%; background: #234a54; }
.mk-leiste { flex: none; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; border-radius: 12px; background: var(--flaeche); box-shadow: 0 0 0 1px var(--linie); }
.mk-leiste button { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-height: 52px; font-size: 11.5px; font-weight: 600; color: #4a3c30; border-radius: 10px; }
.mk-leiste button[aria-expanded="true"] { background: var(--flaeche-3); color: var(--text); }
.mk-leiste svg { width: 21px; height: 21px; }
.mk-leiste em { position: absolute; top: 5px; left: calc(50% + 7px); min-width: 17px; height: 17px; padding: 0 4px; border-radius: 9px; background: var(--gold); color: var(--gold-text); font: 750 11px/17px "Figtree", sans-serif; text-align: center; }
.mk-leiste em:empty { min-width: 9px; width: 9px; height: 9px; padding: 0; }

/* ---- Kamera ---- */
.mk-kamera { position: absolute; left: 10px; top: 10px; display: flex; flex-direction: column; border-radius: 12px; background: var(--flaeche); box-shadow: 0 0 0 1px var(--linie); }
.mk-kamera button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-width: 62px; min-height: 54px; padding: 5px 4px; border-radius: 10px; font-size: 11.5px; font-weight: 600; line-height: 1.1; text-align: center; color: #4a3c30; }
.mk-kamera button[aria-pressed="true"] { color: var(--gold); }
.mk-kamera svg { width: 21px; height: 21px; }
.mk-kamera b { font: 750 16px/21px "Bricolage Grotesque", sans-serif; }

.mk-hilfe { position: absolute; z-index: 3; transform: translateX(-50%); width: max-content; padding: 10px 16px; border-radius: 10px; background: var(--flaeche); color: var(--text); box-shadow: 0 0 0 1px var(--linie), 0 8px 24px rgba(58,32,12,.3); font-size: 14.5px; text-align: center; pointer-events: none; }
/* ---- Ereigniskarte ---- */
.mk-buehne { position: absolute; display: grid; place-items: center; pointer-events: none; padding: 16px; }
.mk-karte { pointer-events: none; display: flex; flex-direction: column; gap: 12px; width: min(320px, 100%); padding: 18px 20px; border-radius: 14px; background: #fffaf0; color: #2f2620; box-shadow: 0 18px 50px rgba(58,32,12,.6); border-top: 6px solid #5f8791; animation: mk-karte .3s ease-out; }
.mk-karte.is-chest { background: #fbf0d8; color: var(--text); border-top-color: var(--gold); box-shadow: 0 18px 50px rgba(58,32,12,.6), 0 0 0 1px #a08a69; }
.mk-karte h3 { display: flex; align-items: center; gap: 9px; font-size: 16px; }
.mk-karte h3 svg { width: 24px; height: 24px; }
.mk-karte p { font-size: 17px; line-height: 1.42; font-weight: 550; }
.mk-karte footer { display: flex; align-items: center; gap: 8px; font-size: 13.5px; }
@keyframes mk-karte { from { opacity: 0; transform: translateY(18px) scale(.95); } }
@keyframes mk-rein { from { opacity: 0; transform: translateY(8px); } }
.mk-meldung { position: absolute; z-index: 9; transform: translateX(-50%); width: max-content; max-width: min(420px, calc(100% - 32px)); padding: 11px 16px; border-radius: 10px; background: #fffaf0; color: #2f2620; font-weight: 600; font-size: 14.5px; line-height: 1.35; box-shadow: 0 10px 30px rgba(58,32,12,.5); animation: mk-rein .2s ease-out; pointer-events: none; }
.mk-flug { position: absolute; z-index: 4; font-size: 17px; color: var(--plus); text-shadow: 0 0 3px #fffaf0, 0 0 8px #fffaf0, 0 0 14px #fffaf0; pointer-events: none; animation: mk-flug 1.5s ease-out forwards; }
.mk-flug.is-minus { color: var(--minus); }
@keyframes mk-flug { 0% { opacity: 0; transform: translateY(8px); } 15% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; transform: translateY(-26px); } }

/* ---- Bogen ---- */
.mk-bogen { position: absolute; z-index: 5; top: 10px; right: 10px; bottom: 10px; width: min(var(--bogen, 440px), calc(100% - 20px)); display: flex; flex-direction: column; border-radius: 14px; background: var(--flaeche); box-shadow: 0 0 0 1px #dccbaa, 0 20px 60px rgba(58,32,12,.6); animation: mk-rein .18s ease-out; }
.mk-bogen-kopf { flex: none; display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 18px; border-bottom: 1px solid var(--linie); }
.mk-bogen-kopf h2 { flex: 1; min-width: 0; font-size: 20px; }
.mk-zu { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 9px; }
.mk-zu svg { width: 20px; height: 20px; }
.mk-bogen-dran { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; padding: 6px 18px; background: var(--gold); color: var(--gold-text); font-weight: 700; font-size: 14px; line-height: 1.25; }
.mk-bogen-leib { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 14px 18px 18px; display: flex; flex-direction: column; gap: 14px; }
.mk-bogen-fuss { flex: none; display: flex; flex-direction: column; gap: 9px; padding: 12px 18px 14px; border-top: 1px solid var(--linie); background: var(--flaeche-2); border-radius: 0 0 14px 14px; }
.mk-block { display: flex; flex-direction: column; gap: 9px; }
.mk-block > h3, .mk-viertel > h3 { font-size: 16px; }

.mk-besitzer { display: flex; align-items: center; gap: 12px; padding: 11px 13px; border-radius: 10px; background: var(--flaeche-2); }
.mk-besitzer > div { flex: 1; min-width: 0; }
.mk-besitzer b { display: block; font-size: 16px; }
.mk-besitzer.is-frei { box-shadow: inset 0 0 0 1.5px var(--linie); background: none; }
.mk-da { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 14.5px; }
.mk-stufen { flex: none; display: inline-flex; align-items: flex-end; gap: 2px; height: 20px; }
.mk-stufen i { width: 6px; border-radius: 1px; background: #a08a69; height: 8px; }
.mk-stufen i:nth-child(2) { height: 11px; } .mk-stufen i:nth-child(3) { height: 14px; } .mk-stufen i:nth-child(4) { height: 17px; } .mk-stufen i:nth-child(5) { height: 20px; }
.mk-stufen i.is-an { background: var(--gold); }
.mk-urkunde { border-radius: 11px; overflow: hidden; box-shadow: 0 0 0 1px var(--linie); }
.mk-urkunde header { display: flex; align-items: center; gap: 12px; padding: 12px 15px; background: var(--g); color: var(--gt); }
.mk-urkunde header > div { flex: 1; min-width: 0; }
.mk-urkunde header small { color: inherit; font-weight: 600; }
.mk-urkunde header h3 { font-size: 21px; }
.mk-urkunde header > .mk-zahl { font-size: 18px; }
.mk-urkunde header svg { width: 32px; height: 32px; }
.mk-urkunde table { width: 100%; border-collapse: collapse; font-size: 14.5px; }
.mk-urkunde td { padding: 6px 15px; }
.mk-urkunde td:last-child { text-align: right; }
.mk-urkunde tbody + tbody { border-top: 1px solid var(--linie); }
.mk-urkunde tr.is-jetzt td { background: var(--flaeche-3); font-weight: 700; color: var(--gold); }
.mk-filter { display: flex; flex-wrap: wrap; gap: 6px; }
.mk-filter button { display: flex; align-items: center; gap: 7px; min-height: 44px; padding: 4px 12px; border-radius: 9px; background: var(--flaeche-2); font-size: 14px; font-weight: 600; }
.mk-filter button[aria-pressed="true"] { box-shadow: inset 0 0 0 1.5px var(--gold); background: var(--flaeche-3); }
.mk-viertel { display: flex; flex-direction: column; }
.mk-viertel > h3 { display: flex; align-items: center; gap: 9px; min-height: 30px; }
.mk-viertel > h3 > i { width: 15px; height: 15px; border-radius: 4px; background: var(--g); }
.mk-viertel > h3 > span { display: inline-flex; align-items: center; gap: 5px; font: 500 13px "Figtree", sans-serif; color: var(--text-2); }
.mk-viertel > h3 > .mk-mini { margin-left: auto; font-family: "Figtree", sans-serif; }
.mk-feldzeile { display: flex; align-items: center; gap: 11px; width: 100%; min-height: 48px; padding: 6px 8px; border-top: 1px solid var(--linie); }
.mk-feldzeile > span:not([class]) { flex: 1; min-width: 0; }
.mk-feldzeile b { display: block; line-height: 1.25; font-weight: 650; }
.mk-feldzeile small { display: block; }
.mk-feldzeile .mk-besitz { flex: 0 1 110px; justify-content: flex-end; }
.mk-leer { flex: none; width: 24px; height: 24px; border-radius: 7px; border: 1.5px dashed #8a7558; }
.mk-zettel { display: grid; grid-template-columns: 6px 1fr auto; column-gap: 11px; align-items: center; width: 100%; padding: 9px 12px 9px 9px; border-radius: 10px; background: var(--flaeche-2); }
.mk-zettel > i { grid-row: 1 / 3; align-self: stretch; border-radius: 3px; background: var(--g); }
.mk-zettel > b { font-size: 16px; }
.mk-zettel > small { grid-column: 2 / 4; }
.mk-zettel > .mk-zahl { font-size: 16px; grid-row: 1; grid-column: 3; }

/* ---- Versteigerung ---- */
.mk-gebot { display: flex; align-items: center; gap: 11px; }
.mk-gebot > span:not([class]) { flex: 1; }
.mk-gebot small { display: block; }
.mk-gebot .mk-zahl { font-size: 21px; }
.mk-bar { text-align: right; }
.mk-gebot .mk-bar .mk-zahl { font-size: 16px; }
.mk-bieter { display: flex; flex-wrap: wrap; gap: 6px 12px; }
.mk-bieter li { display: flex; align-items: center; gap: 6px; font-size: 13.5px; }
.mk-bieter li.is-weg { opacity: .5; text-decoration: line-through; }
.mk-bieter li.is-am-zug { color: var(--gold); font-weight: 700; }
.mk-eigen { display: grid; grid-template-columns: 1fr auto auto; gap: 6px; }
.mk-bauort { display: flex; align-items: center; gap: 10px; white-space: nowrap; }

/* ---- Bauen ---- */
.mk-konto { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 14px; font-size: 14px; color: var(--text-2); }
.mk-konto b { color: var(--text); font-size: 17px; }
.mk-bauzeile { display: flex; align-items: center; gap: 8px; min-height: 54px; padding: 4px 6px; border-top: 1px solid var(--linie); }
.mk-bauzeile.is-neu { background: linear-gradient(90deg, rgba(168,90,20,.14), transparent); }
.mk-link { flex: 1 1 0; min-width: 0; min-height: 44px; }
.mk-link b { display: block; line-height: 1.2; font-weight: 650; }
.mk-link small { display: block; font-size: 12.5px; }
.mk-stepper { flex: none; display: flex; align-items: center; gap: 7px; }
.mk-stepper button { width: 44px; height: 44px; border-radius: 9px; background: var(--flaeche-3); font-size: 22px; font-weight: 600; text-align: center; line-height: 1; }
.mk-loan { flex: none; min-width: 96px; min-height: 44px; padding: 4px 9px; border-radius: 9px; box-shadow: inset 0 0 0 1.5px #a08a69; font-size: 13.5px; font-weight: 650; text-align: center; line-height: 1.2; }
.mk-loan small { display: block; font-size: 12px; }
.mk-loan[aria-pressed="true"] { background: #f6dcd4; box-shadow: inset 0 0 0 1.5px var(--minus); }
.mk-loan[aria-pressed="true"] small { color: #7c2a20; }
.mk-bilanz { display: flex; gap: 8px 18px; flex-wrap: wrap; }
.mk-bilanz > div { flex: 1 1 90px; }
.mk-bilanz dt { font-size: 12.5px; color: var(--text-2); }
.mk-bilanz dd { font-size: 16.5px; }

/* ---- Handel ---- */
.mk-tausch { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.mk-seite { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.mk-seite > h3 { display: flex; align-items: center; gap: 8px; font-size: 15.5px; }
.mk-seite > h3 span:last-child { overflow: hidden; text-overflow: ellipsis; }
.mk-geldwahl { position: relative; display: block; }
.mk-geldwahl span { position: absolute; right: 12px; top: 11px; color: var(--text-2); }
.mk-geldwahl .mk-feld { padding-right: 38px; font-weight: 700; }
.mk-schritte { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.mk-schritte .mk-mini { padding: 4px 0; font-size: 13px; }
.mk-posten { display: flex; flex-direction: column; gap: 5px; }
.mk-posten > button, .mk-posten > li { display: flex; align-items: center; gap: 9px; min-height: 46px; padding: 4px 9px 4px 5px; border-radius: 8px; background: var(--flaeche-2); line-height: 1.2; font-weight: 600; font-size: 14px; }
.mk-posten > * > i { flex: none; align-self: stretch; width: 6px; border-radius: 3px; background: var(--g); }
.mk-posten > * > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.mk-posten small { display: block; font-size: 12px; }
.mk-posten > button::after { content: ""; flex: none; width: 19px; height: 19px; border-radius: 5px; box-shadow: inset 0 0 0 1.5px #8a7558; }
.mk-posten > button[aria-pressed="true"] { background: var(--flaeche-3); box-shadow: inset 0 0 0 1.5px var(--gold); }
.mk-posten > button[aria-pressed="true"]::after { background: var(--gold) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.500l3 3 6-7' fill='none' stroke='%231a1408' stroke-width='2.2'/%3E%3C/svg%3E") center / 15px no-repeat; box-shadow: none; }

/* ---- Statistik ---- */
.mk-rang { width: 100%; border-collapse: collapse; font-size: 14px; }
.mk-rang th { text-align: right; font-size: 12.5px; font-weight: 600; color: var(--text-2); padding: 0 0 6px 8px; }
.mk-rang th:first-child { text-align: left; padding-left: 0; }
.mk-rang td { padding: 7px 0 7px 8px; border-top: 1px solid var(--linie); text-align: right; }
.mk-rang td:first-child { text-align: left; padding-left: 0; }
.mk-rang td > div { display: flex; align-items: center; gap: 8px; font-weight: 650; }
.mk-rang tr.is-erster td { color: var(--gold); }
.mk-kurve { position: relative; touch-action: pan-y; }
.mk-kurve > svg { width: 100%; height: auto; }
.mk-kurve text { font: 500 12px "Figtree", sans-serif; fill: var(--text-2); }
.mk-legende { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-bottom: 6px; font-size: 13px; }
.mk-legende li { display: flex; align-items: center; gap: 6px; }
.mk-kurve :is(.mk-legende, .mk-tipp) svg { width: 24px; height: 8px; flex: none; }
.mk-tipp { position: absolute; top: 34px; z-index: 2; padding: 9px 12px; border-radius: 9px; background: var(--grund); box-shadow: 0 0 0 1px #a08a69; font-size: 13px; pointer-events: none; }
.mk-tipp li { display: flex; align-items: center; gap: 7px; }
.mk-tipp li b { margin-left: auto; padding-left: 12px; }
.mk-saeulen button { display: grid; grid-template-columns: 116px 1fr auto; align-items: center; gap: 10px; width: 100%; min-height: 44px; font-size: 14px; }
.mk-saeulen i { height: 11px; border-radius: 3px; }

/* ---- Menü und Vorbereitung ---- */
.mk-liste { display: flex; flex-direction: column; }
.mk-zeile { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 10px 0; }
.mk-zeile + .mk-zeile { border-top: 1px solid var(--linie); }
.mk-zeile > div:first-child { flex: 1; min-width: 0; }
.mk-zeile b { font-weight: 650; }
.mk-zeile small { display: block; }
.mk-zeile.is-eng { flex-direction: column; align-items: stretch; gap: 7px; }
.mk-auftraege li { display: flex; align-items: center; gap: 10px; min-height: 42px; padding: 6px 0; border-top: 1px solid var(--linie); }
.mk-auftraege li > span:not(.mk-figur) { flex: 1; }
.mk-auftraege small { display: block; }
.mk-auftraege li.is-fertig > span:last-child { color: var(--text-2); }
.mk-auftraege b { color: var(--gold); }
.mk-vor { position: absolute; top: 14px; right: 14px; bottom: 14px; width: min(410px, 46%); display: flex; flex-direction: column; border-radius: 16px; background: var(--flaeche); box-shadow: 0 0 0 1px var(--linie), 0 20px 60px rgba(58,32,12,.5); }
.mk-vor-kopf { flex: none; padding: 22px 24px 4px; }
.mk-vor-kopf h2 { font-size: 34px; font-weight: 800; line-height: 1; }
.mk-vor-kopf h2 span { color: var(--gold); }
.mk-vor-leib { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 8px 24px 16px; display: flex; flex-direction: column; gap: 6px; overscroll-behavior: contain; }
.mk-vor-fuss { flex: none; padding: 14px 24px 20px; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--linie); }
.mk-vor-fuss .mk-hinweis { text-align: center; }
.mk-weiter { display: flex; align-items: center; gap: 12px; padding: 11px 12px 11px 15px; border-radius: 11px; background: var(--flaeche-2); }
.mk-weiter > div { flex: 1; min-width: 0; }
.mk-weiter small { display: block; }
.mk-code { font-size: 18px; color: var(--text); letter-spacing: .08em; }
.mk-klappe { border-top: 1px solid var(--linie); }
.mk-klappe summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 58px; cursor: pointer; list-style: none; font-weight: 650; }
.mk-klappe summary::-webkit-details-marker { display: none; }
.mk-klappe summary > span:first-child { flex: 1; min-width: 0; }
.mk-klappe summary small { display: block; }
.mk-klappe summary::after { content: ""; flex: none; width: 9px; height: 9px; margin: 0 5px; border-right: 2px solid var(--text-2); border-bottom: 2px solid var(--text-2); transform: rotate(45deg) translate(-2px, -2px); transition: transform .15s; }
.mk-klappe[open] summary::after { transform: rotate(225deg) translate(-2px, -2px); }
.mk-klappe > div { padding-bottom: 10px; }
.mk-gesichter { display: flex; }
.mk-gesichter .mk-figur + .mk-figur { margin-left: -5px; box-shadow: 0 0 0 2px var(--flaeche); }
.mk-platz { display: grid; grid-template-columns: 44px minmax(0, 1fr) minmax(0, 124px) 34px; align-items: center; gap: 7px; padding: 4px 0; }
.mk-platz > .mk-figur { width: 44px; height: 44px; }
.mk-platz > .mk-figur svg { width: 28px; height: 28px; }
.mk-platz select.mk-feld { font-size: 14px; padding: 6px 5px; }
.mk-platz-name { font-weight: 650; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.mk-platz-name small { display: block; }
.mk-weg { width: 34px; height: 44px; display: grid; place-items: center; color: var(--text-2); }
.mk-weg svg { width: 16px; height: 16px; }
.mk-auswahl { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 10px; background: var(--grund); }
.mk-auswahl > div { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 5px; }
.mk-auswahl button { display: grid; place-items: center; height: 48px; border-radius: 8px; background: var(--flaeche-2); }
.mk-auswahl button svg { width: 28px; height: 28px; }
.mk-auswahl button.is-farbe { background: var(--f); height: 44px; }
.mk-auswahl button[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--grund), 0 0 0 4px var(--gold); }

/* ---- Handy hochkant ---- */
[data-layout="hoch"] .mk-spalte { top: 0; right: 0; bottom: 0; left: 0; width: auto; justify-content: space-between; gap: 0; }
[data-layout="hoch"] .mk-kopf { padding: 6px 6px 0; }
[data-layout="hoch"] .mk-fuss { flex: none; max-height: 72%; gap: 6px; padding: 0 6px calc(6px + var(--unten)); }
[data-layout="hoch"] .mk-prot, [data-flach] .mk-prot { display: none; }
[data-layout="hoch"] .mk-spieler, [data-flach] .mk-spieler { display: grid; grid-template-columns: repeat(var(--sp, 4), 1fr); }
[data-layout="hoch"] .mk-chip, [data-flach] .mk-chip { grid-template-columns: 24px minmax(0, 1fr); grid-template-areas: "f n" "g g" "b b"; column-gap: 6px; row-gap: 1px; padding: 6px 5px 6px 6px; border-left: 0; border-top: 3px solid transparent; box-shadow: -1px 0 0 var(--linie); align-content: start; }
[data-layout="hoch"] .mk-chip.is-dran, [data-flach] .mk-chip.is-dran { border-top-color: var(--gold); }
[data-layout="hoch"] .mk-chip > .mk-figur, [data-flach] .mk-chip > .mk-figur { width: 24px; height: 24px; border-radius: 7px; }
[data-layout="hoch"] .mk-chip > .mk-figur svg, [data-flach] .mk-chip > .mk-figur svg { width: 16px; height: 16px; }
[data-layout="hoch"] .mk-chip-name, [data-flach] .mk-chip-name { font-size: 13px; gap: 4px; flex-wrap: wrap; row-gap: 0; }
[data-layout="hoch"] .mk-chip-name > svg, [data-flach] .mk-chip-name > svg { display: none; }
[data-layout="hoch"] .mk-chip-name em, [data-flach] .mk-chip-name em { font-size: 11px; }
[data-layout="hoch"] .is-bot .mk-chip-name em, [data-flach] .is-bot .mk-chip-name em { display: none; }
[data-layout="hoch"] .mk-chip-geld, [data-flach] .mk-chip-geld { font-size: 15px; }
[data-layout="hoch"] .mk-besitz, [data-flach] .mk-chip .mk-besitz { gap: 3px; }
[data-layout="hoch"] .mk-chip .mk-besitz i, [data-flach] .mk-chip .mk-besitz i { width: 5px; height: 5px; }
[data-layout="hoch"] .mk-markt button { min-height: 44px; padding: 4px 9px; }
[data-layout="hoch"] .mk-markt small { display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
[data-layout="hoch"] .mk-aktion { max-height: none; min-height: 122px; flex: 0 1 auto; padding: 10px; }
[data-layout="hoch"] .mk-kamera { top: auto; left: 6px; right: 6px; flex-direction: row; justify-content: center; background: none; box-shadow: none; gap: 5px; pointer-events: none; }
[data-layout="hoch"] .mk-kamera button { flex: 0 1 auto; flex-direction: row; gap: 6px; min-width: 44px; min-height: 44px; padding: 4px 11px; font-size: 12.5px; background: var(--flaeche); box-shadow: 0 0 0 1px var(--linie); pointer-events: auto; }
[data-layout="hoch"] .mk-kamera [data-tu="kflach"] span { display: none; }
[data-layout="hoch"] .mk-kamera span { white-space: nowrap; }
[data-layout="hoch"] .mk-kamera svg { width: 18px; height: 18px; }
[data-layout="hoch"] .mk-bogen { top: auto; left: 0; right: 0; bottom: 0; width: auto; max-height: 91%; border-radius: 16px 16px 0 0; }
[data-layout="hoch"] .mk-bogen-leib { padding: 12px 14px 16px; }
[data-layout="hoch"] .mk-bogen-kopf { padding-left: 14px; }
[data-layout="hoch"] .mk-bogen-fuss { padding: 10px 14px calc(12px + var(--unten)); border-radius: 0; }
[data-layout="hoch"] .mk-tausch { gap: 10px; }
[data-layout="hoch"] .mk-schritte { grid-template-columns: repeat(2, 1fr); }
[data-layout="hoch"] .mk-loan { min-width: 88px; padding: 4px 6px; }
[data-layout="hoch"] .mk-stepper { gap: 4px; }
[data-layout="hoch"] .mk-vor { top: auto; left: 0; right: 0; bottom: 0; width: auto; height: 66%; border-radius: 18px 18px 0 0; }
[data-layout="hoch"] .mk-vor-kopf { padding: 18px 18px 2px; }
[data-layout="hoch"] .mk-vor-kopf h2 { font-size: 30px; }
[data-layout="hoch"] .mk-vor-leib { padding: 6px 18px 12px; }
[data-layout="hoch"] .mk-vor-fuss { padding: 12px 18px calc(14px + var(--unten)); }

/* ---- Handy quer ---- */
[data-flach] .mk-spalte { top: 6px; right: calc(6px + env(safe-area-inset-right, 0px)); bottom: calc(6px + var(--unten)); gap: 5px; }
[data-flach] .mk-fuss { gap: 5px; }
[data-flach] .mk-chip { min-height: 0; padding: 4px 5px; }
[data-flach] .mk-chip .mk-besitz { display: none; }
[data-flach] .mk-markt { display: none; }
[data-flach] .mk-aktion { max-height: none; flex: 0 1 auto; padding: 8px; gap: 7px; min-height: 0; }
[data-flach] .mk-lage p { font-size: 14px; }
[data-flach] .mk-leiste button { min-height: 46px; font-size: 11px; gap: 1px; }
[data-flach] .mk-leiste svg { width: 18px; height: 18px; }
[data-flach] .mk-kamera { left: calc(6px + env(safe-area-inset-left, 0px)); top: 6px; }
[data-flach] .mk-kamera button { min-width: 58px; min-height: 48px; font-size: 11px; }
[data-flach] .mk-bogen { top: 6px; right: calc(6px + env(safe-area-inset-right, 0px)); bottom: calc(6px + var(--unten)); }
[data-flach] .mk-bogen-kopf { padding: 2px 4px 2px 14px; }
[data-flach] .mk-bogen-kopf h2 { font-size: 17px; }
[data-flach] .mk-bogen-leib { padding: 10px 14px; gap: 10px; }
[data-flach] .mk-bogen-fuss { padding: 7px 14px; display: grid; grid-template-columns: 1fr minmax(150px, 42%); gap: 4px 12px; align-items: center; max-height: 50%; overflow-y: auto; }
[data-flach] .mk-bogen-fuss > .mk-reihe { grid-column: 2; grid-row: 1 / span 6; gap: 5px; }
[data-flach] .mk-bogen-fuss > .mk-reihe:only-child { grid-column: 1 / -1; }
[data-flach] .mk-bogen-fuss > :is(.mk-gut, .mk-warn, .mk-hinweis) { font-size: 12.5px; padding-block: 3px; }
[data-flach] .mk-bogen-fuss .mk-btn { min-height: 44px; padding: 5px 9px; font-size: 14px; }
[data-flach] .mk-bogen-dran { position: absolute; top: 3px; right: 54px; min-height: 44px; padding: 4px 14px; border-radius: 9px; }
[data-flach] .mk-bogen-dran span:first-child { display: none; }
[data-flach] .mk-aktion:has(.mk-gebot) :is(.mk-zettel, .mk-bieter) { display: none; }
[data-flach] .mk-gebot .mk-zahl { font-size: 18px; }
[data-flach] .mk-lage { min-height: 34px; }
[data-flach] .mk-tun { gap: 6px; }
[data-flach] .mk-vor { top: 6px; right: calc(6px + env(safe-area-inset-right, 0px)); bottom: calc(6px + var(--unten)); width: 52%; }
[data-flach] .mk-vor-kopf { padding: 12px 16px 0; }
[data-flach] .mk-vor-kopf h2 { font-size: 22px; }
[data-flach] .mk-vor-leib { padding: 4px 16px 8px; }
[data-flach] .mk-vor-fuss { padding: 8px 16px 10px; }
[data-flach] .mk-btn.is-riesig { min-height: 48px; }
@media (hover: hover) {
.mk-btn:not([aria-disabled="true"], .is-haupt):hover { background: #dfcca8; }
.mk-btn.is-haupt:not([aria-disabled="true"]):hover { background: #7f400a; }
.mk-mini:hover { background: #dfcca8; }
.mk-chip:hover { background: var(--flaeche-2); }
.mk-kamera button:hover { background: var(--flaeche-3); }
.mk-zu:hover { background: var(--flaeche-3); }
.mk-feldzeile:hover { background: var(--flaeche-2); }
.mk-stepper button:not(:disabled):hover { background: #dfcca8; }
.mk-leiste button:not(:disabled):hover { background: var(--flaeche-2); }
}
@media (prefers-reduced-motion: reduce) { .mk-root *, .mk-root { animation-duration: .01s !important; transition: none !important; } .mk-flug { animation-duration: 1.5s !important; animation-name: mk-still !important; } }
@keyframes mk-still { 0%, 80% { opacity: 1; } 100% { opacity: 0; } }
`;

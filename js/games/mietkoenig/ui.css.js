// Mietkönig: Gestaltung. Tannengrüner Tisch, Karton, Papiergeld, Urkunden. Alle Klassen mit Präfix mk-.
export const CSS = `
.mk-root {
  --tanne: #17463a; --tanne-tief: #0f3329; --tanne-hell: #2c6a58;
  --gold: #d5a63d; --gold-tief: #8a6412; --rahm: #fcf5e3; --karton: #f2e6c9; --karton-tief: #dcc99d;
  --wein: #8a2036; --wein-tief: #5f1224; --tinte: #2b2119; --tinte-2: #675741; --plus: #1d6b45; --minus: #9c2338;
  --rand: 10px; --unten: env(safe-area-inset-bottom, 0px);
  position: absolute; inset: 0; overflow: hidden; background: #1d5344; color: var(--tinte);
  font: 500 15px/1.4 "Figtree", system-ui, sans-serif; text-align: left; letter-spacing: normal;
  -webkit-tap-highlight-color: transparent; outline: none;
}
.mk-root *, .mk-root *::before, .mk-root *::after { box-sizing: border-box; }
:where(.mk-root) :where(h2, h3, h4, p, ul, ol, dl, dd) { margin: 0; padding: 0; }
:where(.mk-root) :where(ul, ol) { list-style: none; }
:where(.mk-root) :where(h2, h3, h4), .mk-zahl { font-family: "Bricolage Grotesque", "Figtree", system-ui, sans-serif; font-weight: 700; line-height: 1.12; letter-spacing: -0.01em; }
.mk-zahl { font-variant-numeric: tabular-nums; white-space: nowrap; }
.mk-root svg { display: block; }
.mk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.mk-board { position: absolute; inset: 0; }
.mk-board canvas { border-radius: 0 !important; background: none !important; }

/* ---- Papier ---- */
.mk-papier {
  background: var(--rahm); border-radius: 12px;
  box-shadow: 0 0 0 1px #d8c595, 0 3px 0 0 #cdb888, 0 12px 26px -6px rgba(10, 30, 22, .45);
}

/* ---- Knöpfe ---- */
.mk-btn {
  appearance: none; border: 0; margin: 0; cursor: pointer; position: relative;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 46px; padding: 8px 16px 10px; border-radius: 10px; text-align: center;
  font: 700 15px/1.15 "Figtree", system-ui, sans-serif; color: var(--tanne-tief);
  background: var(--karton); box-shadow: inset 0 0 0 1.5px #c9b57f, inset 0 -4px 0 #d3bf8d;
  transition: transform .08s, box-shadow .08s, background .15s; touch-action: manipulation;
}
.mk-btn:hover { background: #f8eed5; }
.mk-btn:active { transform: translateY(2px); box-shadow: inset 0 0 0 1.5px #c9b57f, inset 0 -1px 0 #d3bf8d; }
.mk-btn.is-haupt { background: var(--wein); color: #fff6e4; box-shadow: inset 0 -5px 0 var(--wein-tief); font-size: 17px; min-height: 54px; padding-bottom: 13px; }
.mk-btn.is-haupt:hover { background: #9d2941; }
.mk-btn.is-haupt:active { box-shadow: inset 0 -2px 0 var(--wein-tief); }
.mk-btn.is-gruen { background: var(--tanne); color: #fff6e4; box-shadow: inset 0 -4px 0 var(--tanne-tief); }
.mk-btn.is-gruen:hover { background: #1e5647; }
.mk-btn.is-leise { background: none; box-shadow: none; color: var(--wein); text-decoration: underline; text-underline-offset: 3px; padding: 8px 10px; }
.mk-btn.is-klein { min-height: 44px; padding: 6px 12px 8px; font-size: 14px; }
.mk-btn[disabled], .mk-btn[aria-disabled="true"] { cursor: default; background: #e9dfc6; color: #83745a; box-shadow: inset 0 0 0 1.5px #d6c8a2; transform: none; }
.mk-btn small { display: block; font-weight: 600; font-size: 12px; opacity: .92; }
.mk-btn .mk-taste { font-size: 11.5px; font-weight: 600; opacity: .8; }
.mk-root :is(button, input, select, summary, [tabindex="0"]):focus-visible { outline: 3px solid var(--gold); outline-offset: 2px; box-shadow: 0 0 0 5px var(--tanne-tief); }
.mk-reihe { display: flex; flex-wrap: wrap; gap: 8px; }
.mk-reihe > .mk-btn { flex: 1 1 auto; }
.mk-reihe > .mk-btn.is-haupt { flex: 1 1 100%; }

/* ---- Figurenmarke ---- */
.mk-figur { --f: #888; flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--f); color: #fffaf0; box-shadow: inset 0 0 0 2px rgba(255, 250, 235, .55), 0 0 0 1.5px rgba(43, 33, 25, .4); }
.mk-figur svg { width: 72%; height: 72%; }
.mk-figur.is-mini { width: 22px; height: 22px; box-shadow: inset 0 0 0 1px rgba(255, 250, 235, .5), 0 0 0 1px rgba(43, 33, 25, .35); }

/* ---- Spalte und Spielerleiste ---- */
.mk-spalte { position: absolute; display: flex; flex-direction: column; gap: 10px; pointer-events: none; z-index: 2; }
.mk-spalte > * { pointer-events: auto; }
[data-layout="breit"] .mk-spalte { top: var(--rand); right: var(--rand); bottom: var(--rand); width: var(--spalte, 360px); }
[data-layout="hoch"] .mk-spalte { inset: 8px 8px calc(8px + var(--unten)); justify-content: space-between; }
.mk-spieler { display: grid; gap: 6px; grid-template-columns: repeat(var(--sp, 2), minmax(0, 1fr)); flex: none; }
.mk-chip {
  appearance: none; border: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; min-width: 0; position: relative;
  display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 8px; align-items: center; align-content: start; padding: 7px 9px 8px;
  background: var(--rahm); border-radius: 10px; box-shadow: 0 0 0 1px #d8c595, 0 2px 0 #cdb888; transition: transform .2s, box-shadow .2s;
}
.mk-chip::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 4px; border-radius: 10px 10px 0 0; background: var(--f); }
.mk-chip.is-dran { box-shadow: 0 0 0 3px var(--gold), 0 6px 14px rgba(10, 30, 22, .4); z-index: 1; }
.mk-chip.is-dran::after { content: "dran"; position: absolute; right: 7px; top: -7px; padding: 1px 7px 2px; border-radius: 6px; background: var(--gold); color: #2b1d02; font: 700 11.5px/1.25 "Figtree", sans-serif; }
.mk-chip.is-raus { background: #ddd3ba; color: #5b4f3d; }
.mk-chip.is-raus .mk-figur { filter: grayscale(1); }
.mk-chip-name { display: flex; align-items: center; gap: 4px; font-weight: 650; font-size: 13px; line-height: 1.2; min-width: 0; }
.mk-chip-name > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mk-chip > .mk-figur { grid-row: 1 / 3; }
.mk-chip-geld { font-size: 19px; line-height: 1.1; }
.mk-chip-geld.is-plus { color: var(--plus); } .mk-chip-geld.is-minus { color: var(--minus); }
.mk-marke { flex: none; font-size: 11px; font-weight: 700; padding: 0 5px 1px; border-radius: 5px; background: var(--karton-tief); color: #45381f; }
.mk-marke.is-knast { background: var(--tinte); color: #fff3d8; }
.mk-marke.is-weg { background: var(--wein); color: #fff3e0; }
.mk-besitz { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 3px 5px; margin-top: 5px; min-height: 9px; }
.mk-besitz > span { display: inline-flex; gap: 1.5px; padding: 1px; border-radius: 3px; }
.mk-besitz i { width: 7px; height: 9px; border-radius: 1.5px; background: var(--g); box-shadow: inset 0 0 0 1px rgba(43, 33, 25, .35); }
.mk-besitz i.is-leer { background: none; box-shadow: inset 0 0 0 1px rgba(43, 33, 25, .3); }
.mk-besitz i.is-hypo { background: repeating-linear-gradient(45deg, var(--g) 0 1.5px, #fff 1.5px 3px); }
.mk-besitz .is-voll { box-shadow: 0 0 0 1.5px var(--gold-tief); background: #f7dd92; }
[data-layout="hoch"] .mk-chip { padding: 8px 7px 6px; column-gap: 5px; }
[data-layout="hoch"] .mk-chip > .mk-figur { width: 22px; height: 22px; grid-row: 1; }
[data-layout="hoch"] .mk-chip-geld { font-size: 18px; grid-column: 1 / -1; margin-top: 2px; }
[data-layout="hoch"] .mk-marke.is-bot { display: none; }
[data-layout="hoch"] .mk-besitz { gap: 3px 4px; } [data-layout="hoch"] .mk-besitz .is-voll i { width: 14px; } [data-layout="hoch"] .mk-besitz .is-voll i + i { display: none; }
[data-layout="hoch"] .mk-chip-name { font-size: 12.5px; }
[data-flach] .mk-spieler { position: absolute; top: 0; right: calc(100% + 10px); width: var(--leiste); }
[data-flach] .mk-marke.is-bot { display: none; }
[data-flach] .mk-ort { transform: translate(-100%, -100%); max-width: 260px; }
[data-flach] .mk-zettel { min-height: 46px; } [data-flach] .mk-zettel b { font-size: 15px; padding-top: 3px; } [data-flach] .mk-zettel small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: 4px; font-size: 12.5px; }
[data-flach] .mk-gebot { padding: 4px 10px; } [data-flach] .mk-gebot .mk-zahl { font-size: 21px; } [data-flach] .mk-gebot .mk-bar b { font-size: 16px; } [data-flach] .mk-gebot small { font-size: 12px; line-height: 1.2; } 
[data-flach] .mk-bieter { display: none; }
[data-flach] .mk-waage { grid-auto-flow: column; gap: 18px; } [data-flach] .mk-rechnung { display: none; }
[data-flach] .mk-bogen-fuss .mk-gut, [data-flach] .mk-bogen-fuss .mk-warn { padding: 4px 10px; }
[data-flach] .mk-bogen-fuss .mk-btn.is-haupt { min-height: 46px; padding-block: 6px 11px; }
[data-flach] .mk-chip { padding: 5px 7px; }
[data-flach] .mk-chip .mk-figur { width: 24px; height: 24px; }
[data-flach] .mk-chip-geld { font-size: 15px; }
[data-flach] .mk-chip-name { font-size: 12px; }
[data-flach] .mk-besitz { margin-top: 3px; gap: 2px 3px; }
[data-flach] .mk-besitz i { width: 5px; height: 7px; }

.mk-flug { position: absolute; z-index: 8; pointer-events: none; padding: 3px 10px 4px; border-radius: 6px; font-size: 17px; color: #fffaf0; background: var(--plus); box-shadow: 0 4px 10px rgba(10, 30, 22, .4); animation: mk-flug 1.7s cubic-bezier(.2, .8, .3, 1) both; }
.mk-flug.is-minus { background: var(--minus); }
@keyframes mk-flug { 0% { opacity: 0; transform: translateY(-4px) scale(.7); } 14% { opacity: 1; transform: translateY(6px) scale(1.06); } 75% { opacity: 1; transform: translateY(12px); } 100% { opacity: 0; transform: translateY(24px); } }

/* ---- Aktionsbereich ---- */
.mk-aktion { flex: none; display: flex; flex-direction: column; min-height: 0; border-radius: 14px; overflow: hidden; }
[data-layout="breit"] .mk-aktion { margin-top: auto; max-height: 100%; flex: 0 1 auto; }
[data-layout="hoch"] .mk-aktion { max-height: 74%; }
[data-layout="hoch"] .mk-bieter .is-weg { display: none; }
.mk-bauort { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 10px; align-items: center; }
.mk-lage { flex: none; display: flex; align-items: center; gap: 10px; padding: 10px 13px; background: var(--tanne); color: #fdf3dc; border-bottom: 3px solid var(--gold); min-height: 56px; }
.mk-lage p { font-weight: 600; font-size: 15px; line-height: 1.32; text-wrap: pretty; }
.mk-lage.is-ich { background: var(--wein); }
.mk-uhr { margin-left: auto; flex: none; min-width: 40px; text-align: center; font-size: 17px; padding: 3px 8px 4px; border-radius: 7px; background: rgba(0, 0, 0, .28); }
.mk-uhr.is-knapp { background: #fff3d8; color: var(--wein); }
.mk-tun { padding: 12px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; overscroll-behavior: contain; min-height: 0; }
.mk-tun > * { flex: none; }
.mk-tun:empty { display: none; }
[data-flach] .mk-lage { min-height: 44px; padding: 6px 10px; } [data-flach] .mk-lage p { font-size: 13.5px; }
[data-flach] .mk-tun { padding: 8px; gap: 7px; }
[data-flach] .mk-btn { min-height: 44px; } [data-flach] .mk-lage .mk-figur { width: 26px; height: 26px; }
.mk-hinweis { font-size: 14px; color: var(--tinte-2); text-wrap: pretty; }
.mk-hinweis b { color: var(--tinte); }
.mk-warn { padding: 8px 11px; border-radius: 8px; background: #f7d9c9; color: #66142a; font-weight: 600; font-size: 14px; }
.mk-gut { padding: 8px 11px; border-radius: 8px; background: #d5e8d2; color: #14472f; font-weight: 600; font-size: 14px; }
.mk-wuerfel { display: inline-flex; gap: 4px; margin-left: auto; flex: none; }
.mk-wuerfel i { width: 26px; height: 26px; border-radius: 6px; background: #fffaf0; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 4px; }
.mk-wuerfel i b { width: 5px; height: 5px; border-radius: 50%; background: var(--tinte); place-self: center; }

/* Protokoll in der Spalte */
.mk-prot { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; border-radius: 12px; overflow: hidden; }
.mk-prot-kopf { appearance: none; border: 0; background: none; color: inherit; font: 700 14px/1 "Figtree", sans-serif; text-align: left; padding: 11px 13px; min-height: 44px; cursor: pointer; display: flex; align-items: center; gap: 8px; }
.mk-prot-kopf span { margin-left: auto; font-weight: 600; color: var(--tinte-2); }
.mk-prot-liste { overflow-y: auto; overscroll-behavior: contain; padding: 0 13px 10px; font-size: 13.5px; line-height: 1.35; }
.mk-prot-liste li { display: flex; gap: 8px; padding: 5px 0; border-top: 1px solid #eadfc2; }
.mk-prot-liste li::before { content: ""; flex: none; width: 5px; border-radius: 3px; background: var(--f, #b9a678); }
[data-layout="hoch"] .mk-prot, [data-flach] .mk-prot { display: none; }
.mk-prot.is-zu { flex: 0 0 auto; }

/* Werkzeuge auf dem Tisch */
.mk-tools { position: absolute; z-index: 2; display: flex; gap: 6px; left: var(--rand); }
[data-layout="breit"] .mk-tools { bottom: var(--rand); }
.mk-tool { appearance: none; border: 0; cursor: pointer; width: 46px; height: 46px; border-radius: 12px; display: grid; place-items: center; color: var(--tanne-tief); background: var(--rahm); box-shadow: 0 0 0 1px #d8c595, 0 3px 0 #cdb888; touch-action: manipulation; }
.mk-tool svg { width: 24px; height: 24px; }
.mk-tool:hover { background: #fff; } .mk-tool:active { transform: translateY(2px); }
.mk-tool.is-breit { width: auto; padding: 0 14px 0 10px; display: inline-flex; align-items: center; gap: 6px; font: 700 14px/1 "Figtree", sans-serif; }
.mk-tool.is-an { background: var(--gold); }
[data-layout="hoch"] .mk-tools { left: 8px; right: 8px; bottom: calc(var(--aktion-h, 200px) + 16px + var(--unten)); justify-content: flex-start; pointer-events: none; }
[data-layout="hoch"] .mk-tools > * { pointer-events: auto; }
.mk-tools .mk-luecke { flex: 1; }

/* ---- Karten über dem Brett ---- */
.mk-buehne { position: absolute; z-index: 3; display: grid; place-items: center; pointer-events: none; padding: 10px; }
.mk-karte { pointer-events: auto; width: min(340px, 100%); border: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; background: var(--rahm); border-radius: 14px; padding: 8px; box-shadow: 0 0 0 1px #cbb67f, 0 4px 0 #bfa870, 0 22px 44px -8px rgba(8, 26, 19, .6); animation: mk-karte .42s cubic-bezier(.2, 1.1, .4, 1) both; }
.mk-karte > div { border: 2px solid var(--k); border-radius: 8px; padding: 14px 16px 16px; }
.mk-karte h3 { display: flex; align-items: center; gap: 10px; font-size: 21px; color: var(--k); }
.mk-karte h3 svg { width: 30px; height: 30px; }
.mk-karte p { margin-top: 10px; font-size: 18px; line-height: 1.38; font-weight: 550; text-wrap: pretty; }
.mk-karte footer { margin-top: 12px; display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--tinte-2); font-weight: 600; }
.mk-karte.is-chance { --k: #a8461a; } .mk-karte.is-chest { --k: #17463a; }
@keyframes mk-karte { from { opacity: 0; transform: translateY(46px) rotate(-5deg) scale(.8); } }
[data-flach] .mk-karte > div { padding: 8px 12px 10px; } [data-flach] .mk-karte p { font-size: 15.5px; margin-top: 5px; } [data-flach] .mk-karte h3 { font-size: 17px; }

/* Wo stehe ich? Feldname gut lesbar neben dem Brett */
.mk-ort { position: absolute; z-index: 2; transform: translate(-50%, -100%); width: max-content; max-width: calc(100% - 16px); display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; column-gap: 9px; align-items: center; appearance: none; border: 0; padding: 0 13px 0 0; min-height: 44px; overflow: hidden; border-radius: 9px; background: var(--rahm); color: var(--tinte); font: 600 13px/1.2 "Figtree", sans-serif; text-align: left; cursor: pointer; box-shadow: 0 0 0 1px #d8c595, 0 3px 0 #cdb888, 0 8px 18px rgba(8, 26, 19, .4); }
.mk-ort[hidden] { display: none; }
.mk-ort > i { grid-row: 1 / 3; align-self: stretch; background: var(--g); }
.mk-ort b { font: 700 16px/1.15 "Bricolage Grotesque", sans-serif; padding-top: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mk-ort small { grid-column: 2; font-size: 12.5px; color: var(--tinte-2); padding-bottom: 5px; }
.mk-ort .mk-zahl { grid-row: 1 / 3; grid-column: 3; font-size: 16px; }

/* ---- Urkunde ---- */
.mk-urkunde { background: #fffdf6; border-radius: 10px; padding: 7px; box-shadow: 0 0 0 1px #cbb67f, 0 3px 0 #c5b07c; width: 100%; max-width: 330px; margin: 0 auto; }
.mk-urkunde > div { border: 1.5px solid var(--tinte); border-radius: 5px; padding: 6px 6px 10px; }
.mk-urkunde header { background: var(--g); color: var(--gt); text-align: center; padding: 8px 8px 10px; border-radius: 3px; box-shadow: inset 0 0 0 1.5px var(--tinte); }
.mk-urkunde header small { display: block; font: 600 12.5px/1.3 "Figtree", sans-serif; }
.mk-urkunde header h3 { font-size: 21px; overflow-wrap: anywhere; }
.mk-urkunde header svg { width: 30px; height: 30px; margin: 0 auto 2px; }
.mk-urkunde table { width: calc(100% - 12px); margin: 8px 6px 0; border-collapse: collapse; font-size: 14px; }
.mk-urkunde td { padding: 3px 4px; } .mk-urkunde td:last-child { text-align: right; }
.mk-urkunde tr.is-jetzt td { background: #f7dd92; font-weight: 700; } .mk-urkunde tr.is-jetzt td:first-child { border-radius: 4px 0 0 4px; } .mk-urkunde tr.is-jetzt td:last-child { border-radius: 0 4px 4px 0; }
.mk-urkunde tbody + tbody { border-top: 1.5px solid var(--tinte); }
.mk-urkunde .mk-klein { margin: 8px 10px 0; font-size: 12.5px; line-height: 1.35; color: var(--tinte-2); text-align: center; }
.mk-urkunde.is-hypo > div { background: repeating-linear-gradient(-45deg, #fffdf6 0 12px, #f6e3dc 12px 24px); }
.mk-urkunde.is-dicht header { padding: 5px 8px 6px; } .mk-urkunde.is-dicht header h3 { font-size: 19px; } .mk-urkunde.is-dicht table { font-size: 13.5px; margin-top: 5px; } .mk-urkunde.is-dicht td { padding: 1px 4px; } .mk-urkunde.is-dicht > div { padding-bottom: 5px; }
.mk-zettel { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; gap: 2px 11px; align-items: center; width: 100%; padding: 0 12px 0 0; min-height: 60px; background: #fffdf6; border: 0; border-radius: 9px; overflow: hidden; box-shadow: inset 0 0 0 1.5px var(--tinte); font: inherit; color: inherit; text-align: left; cursor: pointer; }
.mk-zettel > i { grid-row: 1 / 3; align-self: stretch; background: var(--g); border-right: 1.5px solid var(--tinte); }
.mk-zettel b { font: 700 17px/1.15 "Bricolage Grotesque", sans-serif; align-self: end; padding-top: 6px; } .mk-zettel small { grid-column: 2; align-self: start; font-size: 13px; color: var(--tinte-2); padding-bottom: 7px; }
.mk-zettel .mk-zahl { grid-row: 1 / 3; grid-column: 3; font-size: 19px; }

/* ---- Versteigerung ---- */
.mk-gebot { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 10px; background: var(--tanne); color: #fdf3dc; }
.mk-gebot .mk-zahl { font-size: 30px; line-height: 1; } .mk-gebot small { display: block; font-size: 13px; }
.mk-gebot .mk-bar { margin-left: auto; text-align: right; } .mk-gebot .mk-bar b { font-size: 17px; line-height: 1.2; }
.mk-hammer { animation: mk-puls .35s ease-out; } @keyframes mk-puls { 40% { transform: scale(1.12); } }
.mk-bieter { display: flex; flex-wrap: wrap; gap: 5px; } .mk-bieter li { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px 2px 3px; border-radius: 14px; background: var(--karton); font-size: 13px; font-weight: 600; }
.mk-bieter .is-weg { opacity: .75; text-decoration: line-through; background: none; } .mk-bieter .is-am-zug { box-shadow: 0 0 0 2px var(--gold-tief); }
.mk-vier { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .mk-vier .mk-btn { padding-inline: 4px; }
.mk-eigen { display: flex; gap: 6px; } .mk-eigen .mk-feld { flex: 1; min-width: 0; }
.mk-feld { appearance: none; -moz-appearance: textfield; min-height: 46px; width: 100%; border: 0; border-radius: 9px; padding: 6px 12px; background: #fffdf6; box-shadow: inset 0 0 0 1.5px #b39c63; color: var(--tinte); font: 650 16px/1.2 "Figtree", sans-serif; user-select: text; -webkit-user-select: text; }
.mk-feld::placeholder { color: #7a6a50; opacity: 1; font-weight: 500; }
select.mk-feld { padding-right: 30px; background-image: linear-gradient(45deg, transparent 50%, var(--tinte) 50%), linear-gradient(-45deg, transparent 50%, var(--tinte) 50%); background-size: 6px 6px; background-position: calc(100% - 17px) 55%, calc(100% - 11px) 55%; background-repeat: no-repeat; cursor: pointer; }

/* ---- Bogen (Dialoge) ---- */
.mk-bogen { position: absolute; z-index: 5; display: flex; flex-direction: column; background: var(--rahm); overflow: hidden; }
.mk-bogen[hidden] { display: none; }
[data-layout="hoch"] .mk-bogen { left: 0; right: 0; bottom: 0; max-height: 84%; border-radius: 18px 18px 0 0; box-shadow: 0 0 0 1px #d8c595, 0 -10px 34px rgba(8, 26, 19, .5); animation: mk-hoch .28s cubic-bezier(.2, .9, .3, 1); padding-bottom: var(--unten); }
[data-layout="breit"] .mk-bogen { top: 0; right: 0; bottom: 0; width: min(var(--bogen, 520px), 72%); box-shadow: 0 0 0 1px #d8c595, -12px 0 34px rgba(8, 26, 19, .45); animation: mk-rein .26s cubic-bezier(.2, .9, .3, 1); }
@keyframes mk-hoch { from { transform: translateY(60%); opacity: .4; } } @keyframes mk-rein { from { transform: translateX(40%); opacity: .4; } }
.mk-bogen-kopf { flex: none; display: flex; align-items: center; gap: 10px; min-height: 58px; padding: 6px 6px 6px 16px; background: var(--tanne); color: #fdf3dc; border-bottom: 3px solid var(--gold); }
.mk-bogen-kopf h2 { font-size: 21px; } .mk-bogen-kopf .mk-tool { margin-left: auto; background: none; box-shadow: none; color: inherit; flex: none; }
.mk-bogen-kopf .mk-tool:hover { background: var(--tanne-hell); }
.mk-bogen-leib { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 14px 16px 18px; display: flex; flex-direction: column; gap: 14px; }
.mk-bogen-fuss { flex: none; padding: 10px 16px 12px; background: var(--karton); box-shadow: 0 -1px 0 #d8c595; display: flex; flex-direction: column; gap: 8px; }
[data-flach] .mk-bogen-kopf { min-height: 46px; } [data-flach] .mk-bogen-leib { padding: 10px 14px; } [data-flach] .mk-bogen-fuss { padding: 7px 14px; }

/* Verwaltung */
.mk-gruppe { border-radius: 10px; background: #fffdf6; box-shadow: inset 0 0 0 1.5px #cbb67f; overflow: hidden; flex: none; }
.mk-gruppe > header { display: flex; align-items: center; gap: 8px; padding: 7px 12px 8px; background: var(--g); color: var(--gt); } .mk-gruppe > header h3 { font-size: 16px; } .mk-gruppe > header span { margin-left: auto; font-size: 13px; font-weight: 700; }
.mk-strasse { padding: 9px 12px 10px; border-top: 1px solid #e6d9b6; display: grid; gap: 7px; } .mk-strasse:first-of-type { border-top: 0; }
.mk-strasse-kopf { display: flex; align-items: center; gap: 8px; min-width: 0; } .mk-strasse-kopf button { appearance: none; border: 0; background: none; font: 700 15px/1.2 "Figtree", sans-serif; color: inherit; padding: 4px 0; text-align: left; cursor: pointer; text-decoration: underline; text-decoration-color: #cbb67f; text-underline-offset: 3px; }
.mk-strasse-kopf > :last-child { margin-left: auto; font-size: 13.5px; color: var(--tinte-2); font-weight: 600; text-align: right; }
.mk-haeuser { display: inline-flex; gap: 2px; align-items: end; } .mk-haeuser i { width: 11px; height: 11px; background: #2f8a50; clip-path: polygon(50% 0, 100% 42%, 100% 100%, 0 100%, 0 42%); } .mk-haeuser i.is-hotel { width: 20px; height: 14px; background: #b8263a; }
.mk-knopfpaar { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 6px; }
.mk-grund { font-size: 13px; color: var(--tinte-2); line-height: 1.35; }

/* Handel */
.mk-partner { display: flex; gap: 6px; flex-wrap: wrap; } .mk-partner button { appearance: none; border: 0; cursor: pointer; font: 650 14px/1 "Figtree", sans-serif; color: inherit; display: inline-flex; align-items: center; gap: 7px; min-height: 44px; padding: 5px 13px 5px 6px; border-radius: 24px; background: var(--karton); } .mk-partner button[aria-pressed="true"] { background: var(--tanne); color: #fdf3dc; }
.mk-tausch { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: start; }
.mk-seite { background: #fffdf6; border-radius: 10px; box-shadow: inset 0 0 0 1.5px #cbb67f; padding: 10px; display: grid; gap: 8px; min-width: 0; }
.mk-seite h3 { font-size: 16px; display: flex; gap: 7px; align-items: center; }
.mk-posten { display: grid; gap: 4px; }
.mk-posten button, .mk-posten li { appearance: none; border: 0; font: 600 13.5px/1.2 "Figtree", sans-serif; color: inherit; text-align: left; display: flex; align-items: center; gap: 7px; min-height: 44px; padding: 4px 8px 4px 0; border-radius: 7px; background: #f7efdb; overflow: hidden; min-width: 0; width: 100%; }
.mk-posten button { cursor: pointer; } .mk-posten li { min-height: 36px; }
.mk-posten i.mk-balken { flex: none; align-self: stretch; width: 9px; background: var(--g); margin: -4px 0; }
.mk-posten span { flex: 1; min-width: 0; overflow-wrap: anywhere; } .mk-posten small { display: block; font-size: 12px; font-weight: 500; color: var(--tinte-2); }
.mk-posten [aria-pressed="true"] { background: #f7dd92; box-shadow: inset 0 0 0 2px var(--gold-tief); } .mk-posten [aria-pressed="true"]::after { content: "✓"; font-weight: 800; flex: none; }
.mk-posten [disabled] { color: #7b6d55; cursor: default; background: #f3eee0; }
.mk-geldwahl { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; gap: 4px; } .mk-geldwahl .mk-btn { padding: 4px 0 7px; min-height: 44px; font-size: 19px; } .mk-geldwahl .mk-feld { min-height: 44px; text-align: center; padding: 4px; }
.mk-waage { display: grid; gap: 5px; font-size: 14px; } .mk-waage div { display: flex; gap: 8px; } .mk-waage dd { margin-left: auto; }

/* Menü, Schalter */
.mk-liste { display: grid; gap: 0; } .mk-zeile { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #e6d9b6; } .mk-zeile:first-child { border-top: 0; }
.mk-zeile > div:not(.mk-wahl) { flex: 1; min-width: 0; } .mk-zeile b { font-weight: 700; display: block; } .mk-zeile small { font-size: 13px; color: var(--tinte-2); display: block; line-height: 1.35; }
.mk-schalter { appearance: none; border: 0; flex: none; cursor: pointer; width: 60px; height: 44px; background: none; position: relative; } .mk-schalter::before { content: ""; position: absolute; inset: 7px 3px; border-radius: 16px; background: #a7987a; transition: background .15s; } .mk-schalter::after { content: ""; position: absolute; width: 24px; height: 24px; top: 10px; left: 6px; border-radius: 50%; background: #fffdf6; transition: transform .15s; box-shadow: 0 1px 2px rgba(0, 0, 0, .35); }
.mk-schalter[aria-checked="true"]::before { background: var(--tanne); } .mk-schalter[aria-checked="true"]::after { transform: translateX(24px); } .mk-schalter[disabled] { opacity: .55; cursor: default; }
.mk-wahl { display: inline-flex; flex-wrap: wrap; gap: 3px; padding: 3px; border-radius: 11px; background: var(--karton-tief); } .mk-wahl button { appearance: none; border: 0; cursor: pointer; min-height: 44px; min-width: 44px; padding: 4px 12px; border-radius: 8px; background: none; color: #45381f; font: 650 14px/1.1 "Figtree", sans-serif; } .mk-wahl button[aria-pressed="true"] { background: #fffdf6; color: var(--tinte); box-shadow: 0 1px 3px rgba(43, 33, 25, .35); } .mk-wahl button[disabled] { cursor: default; }

/* ---- Vorbereitung ---- */
.mk-vor { position: absolute; z-index: 4; display: flex; flex-direction: column; background: var(--rahm); overflow: hidden; }
.mk-vor[hidden] { display: none; }
[data-layout="breit"] .mk-vor { top: var(--rand); right: var(--rand); bottom: var(--rand); width: min(480px, 58%); border-radius: 16px; box-shadow: 0 0 0 1px #d8c595, 0 4px 0 #c5b07c, 0 20px 44px rgba(8, 26, 19, .5); }
[data-layout="hoch"] .mk-vor { left: 0; right: 0; bottom: 0; top: 30%; border-radius: 18px 18px 0 0; box-shadow: 0 -8px 30px rgba(8, 26, 19, .45); }
.mk-vor-leib { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 16px 16px 20px; display: flex; flex-direction: column; gap: 18px; }
.mk-vor-leib > section > h3 { font-size: 18px; margin-bottom: 8px; }
.mk-vor-fuss { flex: none; padding: 11px 16px calc(12px + var(--unten)); background: var(--karton); box-shadow: 0 -1px 0 #d8c595; display: grid; gap: 7px; } .mk-vor-fuss .mk-btn { width: 100%; }
.mk-weiter { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; background: var(--tanne); color: #fdf3dc; } .mk-weiter > div { flex: 1; min-width: 0; } .mk-weiter b { font: 700 17px/1.2 "Bricolage Grotesque", sans-serif; display: block; } .mk-weiter small { font-size: 13.5px; }
.mk-platz { display: grid; grid-template-columns: 48px minmax(0, 1fr) auto 44px; gap: 8px; align-items: center; padding: 7px 0; border-top: 1px solid #e6d9b6; } .mk-platz:first-child { border-top: 0; padding-top: 0; }
.mk-platz > button.mk-figur { appearance: none; border: 0; cursor: pointer; width: 48px; height: 48px; position: relative; } .mk-platz > button.mk-figur::after { content: ""; position: absolute; right: -2px; bottom: -2px; width: 18px; height: 18px; border-radius: 50%; background: var(--rahm) linear-gradient(var(--tinte), var(--tinte)) center / 8px 2px no-repeat; box-shadow: 0 0 0 1.5px var(--tinte); } .mk-platz > button.mk-figur[aria-expanded="false"]::after { background-image: linear-gradient(var(--tinte), var(--tinte)), linear-gradient(var(--tinte), var(--tinte)); background-size: 8px 2px, 2px 8px; }
.mk-platz select.mk-feld { width: 132px; } .mk-platz > .mk-figur:not(button) { width: 44px; height: 44px; } .mk-platz-name { font-weight: 700; min-width: 0; overflow-wrap: anywhere; } .mk-platz-name small { display: block; font-weight: 550; font-size: 13px; color: var(--tinte-2); }
.mk-weg { appearance: none; border: 0; background: none; width: 44px; height: 44px; cursor: pointer; display: grid; place-items: center; color: var(--wein); border-radius: 10px; } .mk-weg:hover { background: #f3dcd2; } .mk-weg svg { width: 20px; height: 20px; }
.mk-auswahl { grid-column: 1 / -1; padding: 10px; border-radius: 10px; background: var(--karton); display: grid; gap: 10px; } .mk-auswahl > div { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 6px; }
.mk-auswahl button { appearance: none; border: 0; cursor: pointer; height: 46px; border-radius: 10px; display: grid; place-items: center; background: #fffdf6; color: var(--tanne-tief); position: relative; } .mk-auswahl button svg { width: 30px; height: 30px; } .mk-auswahl button[aria-pressed="true"] { box-shadow: 0 0 0 3px var(--wein); } .mk-auswahl button[disabled] { opacity: .35; cursor: default; } .mk-auswahl button.is-farbe { background: var(--f); } .mk-auswahl button.is-farbe[aria-pressed="true"]::after { content: "✓"; color: #fff; font-weight: 800; font-size: 20px; text-shadow: 0 1px 2px #000; }
.mk-regeln summary { cursor: pointer; min-height: 48px; display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-radius: 10px; background: var(--karton); font-weight: 700; list-style: none; } .mk-regeln summary::-webkit-details-marker { display: none; } .mk-regeln summary::after { content: ""; margin-left: auto; width: 9px; height: 9px; border: solid var(--tinte); border-width: 0 2.5px 2.5px 0; transform: rotate(45deg) translate(-2px, -2px); } .mk-regeln[open] summary::after { transform: rotate(-135deg) translate(-2px, -2px); } .mk-regeln summary small { font-weight: 550; font-size: 13px; color: var(--tinte-2); display: block; }
.mk-regeln .mk-zeile.is-eng { flex-wrap: wrap; } .mk-regeln .mk-zeile.is-eng > div:first-child { flex: 1 1 100%; }

/* ---- Ende ---- */
.mk-rang { width: 100%; border-collapse: collapse; font-size: 14.5px; } .mk-rang th { font-weight: 600; font-size: 13px; color: var(--tinte-2); text-align: right; padding: 4px 5px; } .mk-rang th:nth-child(2) { text-align: left; } .mk-rang td { padding: 8px 5px; border-top: 1px solid #e0d2ab; text-align: right; } .mk-rang td:nth-child(2) { text-align: left; font-weight: 650; } .mk-rang td:nth-child(2) > div { display: flex; align-items: center; gap: 8px; } .mk-rang tr.is-erster td { background: #f7dd92; } .mk-rang tr.is-erster td:first-child { border-radius: 8px 0 0 8px; } .mk-rang tr.is-erster td:last-child { border-radius: 0 8px 8px 0; }
.mk-kurve { position: relative; } .mk-kurve svg { width: 100%; height: auto; overflow: visible; touch-action: pan-y; } .mk-kurve text { font: 550 12px "Figtree", sans-serif; fill: var(--tinte-2); font-variant-numeric: tabular-nums; }
.mk-legende { display: flex; flex-wrap: wrap; gap: 5px 14px; margin-bottom: 8px; font-size: 13.5px; font-weight: 600; } .mk-legende li, .mk-tipp li { display: flex; align-items: center; gap: 6px; } .mk-legende svg, .mk-tipp svg { width: 24px !important; height: 8px !important; flex: none; }
.mk-tipp { position: absolute; top: 4px; z-index: 2; pointer-events: none; padding: 8px 10px; border-radius: 8px; background: #fffdf6; box-shadow: 0 0 0 1px #cbb67f, 0 6px 16px rgba(43, 33, 25, .3); font-size: 13px; min-width: 150px; } .mk-tipp li b { margin-left: auto; }

/* ---- Meldungen ---- */
.mk-meldung { position: absolute; z-index: 9; left: 50%; top: 14px; transform: translateX(-50%); max-width: min(440px, calc(100% - 24px)); width: max-content; padding: 10px 16px; border-radius: 10px; background: var(--tinte); color: #fff3d8; font-weight: 600; font-size: 14.5px; box-shadow: 0 8px 22px rgba(8, 26, 19, .5); animation: mk-meldung .25s ease-out; } .mk-meldung[hidden] { display: none; }
@keyframes mk-meldung { from { opacity: 0; transform: translate(-50%, -12px); } }

@media (prefers-reduced-motion: reduce) { .mk-root *, .mk-root *::before, .mk-root *::after { animation-duration: .01s !important; transition-duration: .01s !important; } }
`;

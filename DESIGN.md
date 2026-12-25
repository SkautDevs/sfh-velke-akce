# Bezpečný Navigamus - hra místo testu (návrh)

Navigamus 2027, 3.-6. 6. 2027, Hlučínské jezero. Akce je jednou za tři roky, texty nesmí předpokládat „za rok zas“. Hra nahrazuje povinný test
„Bezpečný Navigamus“ (pravidla akce + Safe from Harm). Výchozí podklad:
`sources/navigamus-test-questions-draft.md` - draft původních testových otázek (mimo git).

## Cíl

Ne „umíš správně odpovědět“, ale „tohle akce řeší vždycky a ty můžeš pomoct
kritickým myšlením“. Přehnat to na kteroukoli stranu je chyba.

## Hráč

- Kdo hraje, určuje registrace (KISSJ, `getEventDeals` v typu akce):
  - **Navigamus**: vedoucí posádek, servis tým a organizátoři. Děti z posádek
    a hosté hru nehrají.
  - **Obrok**: všichni - účastníci (od 15 let), vedoucí skupin, servis tým
    i organizátoři. Jen hosté ne.
- Jedna hra, jedna role. Společné karty jsou proto **neutrální k roli**: nikde
  neříkají, jestli hráč někoho vede. Lidé kolem jsou „lidi z tvé posádky“
  (kolem 15 let), ne „tvoje děti“. Kartu si musí umět přečíst dospělý vedoucí
  z Navigamu i patnáctiletý účastník Obroku.
- Pohled vedoucího (malé děti, rodiče, předávání dětí, dva dospělí u posádky)
  patří jen do karet Navigamu. Pohled vrstevníka mezi staršími (vztahy
  a souhlas, alkohol a jiné látky, duševní zdraví kamarádů, servis tým a moc)
  patří jen do karet Obroku.
- Tykání. Rod: psát tak, aby nebyl potřeba (1. osoba přítomného času ve volbách,
  2. osoba přítomného času v popisech). Kde to nejde, oba tvary celé
  („unavený nebo unavená“), nikdy hvězdička ani lomítko.

## Mechanika (hybrid Reigns + příběh)

- Karta = situace + dvě volby (swipe vlevo/vpravo, nebo tlačítka/klávesy ← →).
  Volby jsou konkrétní akce, ne „ano/ne“. Někdy jsou obě nedokonalé.
- Čtyři skryté ukazatele 0-100, zobrazené jen jako ikony-nádobky bez čísel:
  - 🛡️ Bezpečí - jsou lidé kolem v bezpečí
  - 🤝 Důvěra - svěřují se ti, dá se za tebou přijít
  - 👥 Parta - vztahy s vrstevníky a ostatními dospělými
  - 🔋 Energie - únava, spánek, nervy
- Při tažení karty se nad dotčenými ukazateli ukážou tečky (velikost = síla
  změny), ne směr.
- Pád: ukazatel na 0 nebo na 100.
- Jeden typ karty. Vážná témata = silné dopady, ne zvláštní mechanika.
- Opakující se postavy a navazující karty (příznaky nastavené dřívější volbou).

## Struktura

- 4 dny (čtvrtek → neděle), každý den ráno / odpoledne / večer / noc.
- Průchod ~35-40 karet, ~10 minut.
- Balíček: cíl kolem 100 karet na akci (95-110) = povinné (každé téma aspoň jednou, pevně v daném dni)
  + náhodné + navazující.
- Na konci každého dne **Lodní deník**: shrnutí rozhodnutí u karet s polem
  `denik` - jedna věta komentáře + odkaz.

## Pečeť (náhrada osvědčení)

- Pečeť se ukáže jen tehdy, když se splnění nepodaří zapsat do registrace (hráč dojel do neděle a potkal všechny povinné karty).
- Při pádu: obrazovka konce (co se na lodi stalo), blok **Co k tomu vedlo**
  (2 volby z toho dne, které ukazatel nejvíc posunuly) a jedna věta
  **Na Navigamu platí**; pak pokračování od začátku téhož dne (checkpoint).
- Rámec je **trénink, ne test** (zpětná vazba testerů): intro to říká
  výslovně, konce popisují události, ne typ člověka, a všechno, co hra hráči
  vytkne, je přivázané ke konkrétní kartě.
- Lodní deník označuje nezamýšlené volby (⚠️, červený okraj) - i bez komentáře.
- Splnění se zapisuje do registrace (KISSJ) samo, odkazem z registrace. Pečeť
  je jen záloha, když se zápis nepovede; organizátor pak splnění zapíše ručně.
- Galerie objevených konců motivuje hrát znovu.

## Konce

Názvy jsou události na lodi, ne archetypy osob (ty působily jako personality test).
Pády (0): Ztroskotání (Bezpečí), Zavřené dveře (Důvěra), Nikdo se nepřidá (Parta),
Bez spánku (Energie).
Pády (100): Vzpoura posádky (Bezpečí), Bez hranic (Důvěra), Krytí party
(Parta), Prospaný Navigamus (Energie).
Dobré: Bezpečný přístav (vše ve středu), Přístav s šrámy (něco na hraně) -
ten vypíše konkrétně, který ukazatel a kterým směrem (`near` u pádového konce
stejného směru), a „Co k tomu vedlo“ jen z nezamýšlených voleb; přiměřené
volby, které stály Partu nebo Energii, se hráči nevyčítají.
Tajný: Kormidelník - bez jediného pádu, na všech kartách přiměřená
volba (`intended`) a ukazatele ve středu. Hra tedy `intended` čte i pro tento konec.

## Témata

Safe from Harm: alkohol a návykové látky; situace 1:1 s dítětem; hranice a
dotyky; fotky a sítě; šikana; svěření se dítěte; nevhodné chování dospělého;
kam se obrátit; bezpečnost u vody.
Pravidla akce (z testu): noční klid; otevřený oheň; cizí osoba bez šátku/pásku;
kouření nezletilých; péče o sebe a únava; Kodex jednání dospělých.
Podpůrné služby jako opakující se postavy: Jindřich (Uši pro duši), Hanka (SOS),
Martin (SZT), Vendula (servis tým), infostan.
Dospělí kolem hráče: Kuba (z tvé posádky, nedokonalý, ale slušný), Pepa
(Albatros: pivo, selfie, cigareta, podání ruky), Radek (Albatros: opilé ráno,
srdíčka Myšce - jediný „zlý“ dospělý vedle Ládi), Týna (Delfín, kamarádská
sousedka), Láďa (stan a patnáctiletá).
Mladší kolem hráče ve společných kartách: Ondra, Matěj a Bára (15), Sára (14),
Myška a Beruška (16), Tonda (17). Jedno jméno má v celém balíčku jeden věk.
Jen Navigamus: malé děti Zuzka a Vítek (10), Anička (9), Kryštof (11).
Jen Obrok: Vojta, Klára a Nela (16), Eliška (15), Adam (17), Dan (19), Šimon,
Ota a Radka (servis tým).
Zoe (krycí jméno, vtip pro zasvěcené): na obou akcích sbírá cizí šátky; tři
nepovinné karty ukazují, že SOS řeší věci v klidu a stranou, bez pranýřování.

## Volby a dopady (revize po testování)

- Žádná volba nesmí být karikatura. Přehnaná volba = reálné přeskočení kroku
  („rovnou to předám SOS“, „pro jistotu je tam nepustím“), podceněná volba =
  pohodlná racionalizace („není to moje posádka“, „řeknu to zítra“). Lži vůči
  SOS a SZT zůstávají - jsou to skutečná dilemata loajality.
- Obě volby krátké (do ~60 znaků), podobně dlouhé, konkrétní akce v 1. osobě.
  Lekce patří do deníku, ne do tlačítka.
- Tři patra dopadů špatné volby: vážné Safe from Harm (jednoznačné karty, jen
  jedna přiměřená volba) 40-50; pravidla akce 15-25; komfort a drobnosti 5-10.
  Přiměřená volba bezpečí/důvěru skoro nezvedá a něco stojí (Parta, Energie).
- Simulace po revizi: hráč s přiměřenými volbami padá ~0,1× za hru, náhodný
  hráč ~16× a půlka náhodných her se zasekne (to je v pořádku, je to jen
  diagnostika); všech osm pádů potká náhodný hráč aspoň 100× za 2000 her.

## Pravidla Navigamu 2027 (pro texty karet)

Zdroj: [Podmínky účasti](https://navigamus.cz/podminky-akce) + upřesnění od sekce.

- Účastníci jsou v **posádkách**, vede je **vedoucí posádky** (ne „oddíl“, „patrola“).
- Platí skautský zákon, Kodex jednání dospělých, zákony ČR, předpisy Junáka,
  pokyny pořadatele. Ohleduplnost i k personálu areálu a veřejnosti.
- **Alkohol: zakázaný všem**, v areálu nikdo pod vlivem alkoholu ani jiných látek.
- **Kouření**: jen na vyhrazených místech a jen kdo smí podle zákona. Nezletilí
  kuřáci: správný postup je řešit přes jejich vedoucího posádky (ne rovnou vyloučení).
- **Noční klid od 22:00.**
- **Oheň povolený pod dozorem.**
- **Šátek a identifikační pásek povinné.**
- **Služby na akci: Uši pro duši, SOS (Skautská ochranná služba), SZT (Skautský
  záchranný tým), infostan, registrace** (+ handbook, servis tým). Registrace
  běží celou akci (návštěvy, náhradní pásky). Infostan = informace a handbook.
- **Kam karty posílají:** zdraví → SZT; bezpečí, cizí lidé, pravidla a jejich
  porušení dospělými → SOS; Safe from Harm (svěření dítěte, hranice, nevhodné
  zprávy) → **Uši pro duši jako první**, SOS jen když je třeba zasáhnout hned
  (Láďa ve tmě, opilý vedoucí u vody). Každá karta odkazuje na jeden tým,
  nikdy „A nebo B“. Po akci → Skautská krizová linka 737 205 520,
  poradna@skaut.cz (Uši pro duši jsou tým akce).
- **Focení povolené**, ale: zveřejňovat jen se souhlasem (cizí děti ne, svoje
  posádka dle souhlasů rodičů), citlivé situace (plavky, převlékání, sprchy,
  spaní, pláč, zranění) nikdy, a když se někdo ohradí, respektuješ to.
  Cizí dospělý bez šátku a pásku, který fotí děti → SOS.
- Vedoucí posádek a servis od 15 let dokládají dětský certifikát.
- Sankce: vyloučení z akce bez vrácení poplatku.

## Prostředí a tón

Realistický Navigamus (místa, služby, pravidla) s „bountyovským“ kabátem jen
v grafice a názvech. Žádné spoilery celotáborového příběhu. Lehké karty
s humorem, vážné bez vtipů.

## Technika

- Statický web, mobil na prvním místě, bez instalace a přihlášení.
- Čisté HTML + CSS + JS, bez frameworku, bez build kroku, bez externích závislostí.
- Kód (identifikátory, komentáře, JSON klíče) anglicky, texty pro hráče česky.
- Karty v JSON. `check.html` zobrazí karty jako scénář a validuje
  (povinné karty dosažitelné, konce dosažitelné, příznaky navazujících karet existují,
  každá karta může padnout: v jednom čase smí být nejvýš dvě povinné karty, jinak se
  nepovinné karty toho času nikdy nevylosují).
- Postup v `localStorage`, uložený zvlášť pro každou osobu podle odkazu z registrace.
- Upozornění na obsah na začátku hry.

### Card schema (`data/cards.json`)

Code, JSON keys and comments in English; player-facing texts in Czech.

```json
{
  "id": "confide-promise",
  "day": 3,
  "slot": "evening",
  "required": true,
  "topic": "confiding",
  "character": "Bára (12)",
  "text": "„Můžu ti něco říct? Ale musíš slíbit, že to nikomu neřekneš.“",
  "left":  { "label": "Slibuju, neboj.", "effect": { "trust": 10, "safety": -30 } },
  "right": { "label": "„Neslíbím, ale pomůžu ti. Poslouchám.“", "effect": { "trust": 5, "safety": 10 } },
  "log": "Mlčení neslibuj, pomoc možná budeš muset hledat jinde. Kam: Uši pro duši, SOS."
}
```

- `day`: 1 = čtvrtek … 4 = neděle; `slot`: `morning | afternoon | evening | night`.
- `required`: povinná karta - vždy se zamíchá do svého dne.
- `effect` keys: `safety` 🛡️, `trust` 🤝, `crew` 👥, `energy` 🔋 (−50…+50).
- Optional on a choice: `"set": ["flag"]`, `"logChoice": "…"` (text do deníku pro tuto volbu).
- Optional on a card: `"requires": ["flag"]`, `"excludes": ["flag"]` (navazující karty),
  `"log"` (text do večerního deníku),
  `"events": ["navigamus"]` (karta jen pro vyjmenované akce; bez `events` patří
  do všech), `"twin": "id"` (dvojče karty v druhé akci, viz níž). Příznak, který
  navazující karta vyžaduje, musí nastavovat karta ze stejného balíčku.
- Každá akce hraje 103 karet: 65 společných + 38 vlastních. Počet není pevný
  (rozmezí 95-110), ale obě akce musí hrát stejně karet.
- **Dvojčata.** Každá karta jen pro jednu akci má v druhé akci dvojče (`twin`,
  oboustranně): stejný den, čas, `required`, `intended`, stejné dopady obou
  voleb a stejný řetěz příznaků - jiný je jen příběh, postava, téma a texty
  do deníku. Vyvážení obou balíčků je tak stejné a ladí se jednou. Kdo změní
  čísla jedné karty z dvojice, změní je i u druhé; rozdíl ohlásí `check.html`
  jako chybu a neprojde test.
  - Navigamus: voda (téma `water`), Kodex jednání dospělých a péče vedoucího
    o malé děti (noční latrína, stesk, rodiče, přestup, předání na nádraží).
  - Obrok: sekera, lana a závod místo vody; mezi staršími souhlas a věkový
    rozdíl, fotka poslaná dál, víno v batohu, hospoda, panická ataka,
    sebepoškozování, protekce a krytí v servis týmu. Dvě z nich jsou povinné
    (`age-gap-invite`, `self-harm-secret`).
  - Citlivá témata se jmenují rovnou („ubližuju si“, „fotka bez trička“), ale
    nikdy se nepopisuje způsob, tělo ani čin. Zápis do deníku vždy říká, kdo
    na akci nebo po ní pomůže.
- **Slova podle akce.** Jednotka hráče je na Navigamu „posádka“, na Obroku
  „skupina“. Společné karty ji píší v závorkách: `{posádka}`, `{posádky}`,
  `{Posádka}` (velké písmeno se zachová). Když se s jiným slovem mění
  i předložka, patří do závorek taky: `{s posádkou}` → „se skupinou“,
  `{z posádky}`, `{k posádce}`, `{v posádce}`. Seznam tvarů je v `js/events.js`
  (`UNIT_WORDS`), doplňuje je `fillWords` v `js/engine.js`. Karty jen pro jednu
  akci píší slovo své akce rovnou.
- Karty Obroku nemluví o „dětech“ ani o „posádce“ a společné karty
  nepoužívají námořnické vtipy - ty patří do karet Navigamu.
- Texty nejmenují místo konání ani města cestou (žádné „jezero“, „v Hlučíně“,
  „v Praze“), aby šly použít pro další ročníky. Společné karty říkají „na akci“,
  jméno akce smí být jen v kartách a koncích té akce. Hlídá to
  `tests/engine.test.js`.
- `intended`: `left | right | both | neither` - přiměřená volba; používá ji
  simulace v `check.html` a tajný konec. Hra strany náhodně prohazuje.
- `topic` values: `alcohol, one-on-one, boundaries, photos, bullying, confiding,
  adult-misconduct, where-to-turn, water, night-quiet, fire, stranger, smoking,
  self-care, code-of-conduct, respect, activity-safety` (bezpečnost při programu
  - obroková obdoba tématu `water`).

### Vyvážení ukazatelů

- Přiměřená volba bezpečí/důvěru převážně nezvyšuje (0 až +5), jen brání pádu,
  a něco stojí (parta, energie). Podceněná volba tlačí k 0, přehnaná k 100.
- Přes noc se vrací +15 energie (`NIGHT_REST`).
- Cíl simulace v `check.html`: hráč se zamýšlenými volbami doplouvá (≥ 90 %),
  náhodný hráč padá.

## Proces

První verzi karet píšeme společně, sekce odpovědnosti ji kontroluje
(vážné karty a texty deníku schvaluje doslova).

## Otevřené body

- Anonymní statistiky (které konce padají) jako podklad pro brífink na místě.
- Karty jen pro Obrok (38) a tři karty se Zoe jsou návrh: čekají na schválení
  sekcí odpovědnosti a na ověření proti pravidlům Obroku (noční hlídky
  dobrovolníků, odchod z areálu, lanové překážky, linky pomoci v zápisech).
- Termíny.
- Volitelné rozšíření: volba „jak jedeš“ (oddíl/servis) přimíchá pár karet;
  třetí gesto „obrátím se na někoho“.

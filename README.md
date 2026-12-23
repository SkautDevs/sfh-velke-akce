# Bezpečný Navigamus

Tréninková swipe hra o bezpečí a pravidlech na Navigamu 2027. Nahrazuje povinný
test „Bezpečný Navigamus“.

**Hrát:** https://skautdevs.github.io/bezpecny-navigamus/

## Spuštění lokálně

Hra je čisté HTML, CSS a JS bez buildu a závislostí. Potřebuje jen lokální web
server, protože z `file://` prohlížeč nenačte JS moduly ani karty.

```sh
python3 -m http.server 8000
```

Pak otevři http://localhost:8000/ (výběr akce), konkrétní akci jako
http://localhost:8000/navigamus/ nebo http://localhost:8000/obrok/, případně
http://localhost:8000/check.html (kontrola karet).

## Veřejná verze

Běží na GitHub Pages z větve `main`. Každý push na `main` hru do pár minut
aktualizuje, nic dalšího se nespouští.

## Propojení s registrací (KISSJ)

Odkaz z registrace má tvar `<adresa akce>#token=<token>&api=<adresa KISSJ>`.
Trénink si podle něj načte, komu odkaz patří, přes `GET <api>/v3/deal/<token>` a splnění
zapíše přes `POST <api>/v3/deal/<token>/completion`. Adresa `api` musí být
jedna z `ALLOWED_APIS` v `js/kissj.js`. Zařízení si poslední odkaz pamatuje
pro každou akci, takže když tentýž člověk později otevře veřejnou adresu,
pokračuje jako on a splnění se zapíše. Jen ukázka je běh na zařízení, které
odkaz nikdy neotevřelo. Když se zápis nepovede, trénink ho pošle znovu sám,
až ten člověk trénink příště otevře. Tlačítko „Otevřít registraci“ otevře
registraci na tom KISSJ, odkud odkaz přišel (jeho `api`), a bez platného
odkazu na ostrém KISSJ. Po úspěšném zápisu se na konci zvýrazní rámeček
„Zapsáno“ a stejné tlačítko, tentokrát jako „Zkontrolovat v registraci“, vede
zpět do registrace, aby si člověk zápis ověřil.

Větev vyzkoušíš tak, že ji spustíš lokálně, vezmeš odkaz z lokální nebo
staging nástěnky a jeho adresu nahradíš za `http://localhost:8000/<akce>/`;
část za `#` ponech. Testy: `node --test tests/*.test.js`.

## Kde se co najde

| Soubor | Co v něm je |
| --- | --- |
| `data/cards.json` | Všech 141 karet: texty, volby, dopady, zápisy do deníku. Každá akce hraje 103: 65 společných a 38 vlastních (pole `events`), každá vlastní karta má v druhé akci dvojče se stejnými dopady (pole `twin`). Texty nejmenují místo konání; slovo „posádka“ se ve společných kartách píše jako `{posádka}` a na Obroku se zobrazí „skupina“ |
| `data/endings.json` | Konce hry: pády, dobré konce, tajný Kormidelník |
| `index.html`, `js/hub.js` | Rozcestník akcí v kořeni projektu |
| `navigamus/`, `obrok/` | Samostatné cesty pro jednotlivé akce |
| `style.css`, `themes/` | Základní vzhled a motivy jednotlivých akcí |
| `js/engine.js` | Pravidla hry bez UI: ukazatele, balíček, konce |
| `js/game.js`, `js/events.js` | Ovládání, vykreslování hry a konfigurace akcí (včetně slov, která se mezi akcemi liší) |
| `js/kissj.js` | Odkaz z registrace, volání KISSJ, úložiště podle osoby, texty o zápisu |
| `tests/kissj.test.js` | Testy pro `js/kissj.js` |
| `tests/engine.test.js` | Testy pro balíček podle akce, slova podle akce a dvojčata (`js/engine.js`) a kontrola `data/cards.json` (včetně toho, že každá karta může padnout) |
| `check.html`, `js/check.js` | Validace karet, simulace 2000 her a čitelný scénář pro sekci |
| `DESIGN.md` | Návrh hry, pravidla psaní karet, schéma karty, otevřené body |

Kartu upravíš v `data/cards.json`. Pak otevři `check.html` a zkontroluj, že
nehlásí chyby a simulace je vyvážená.

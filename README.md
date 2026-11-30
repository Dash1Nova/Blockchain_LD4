# Blockchain_LD4

# Automobilių draudimo DApp dujų sąnaudų analizė

Bandymas atliktas naudojant lokalią Hardhat blokų grandinę. Prieš bandymą iš naujo paleistas Hardhat mazgas ir iš naujo įdiegta išmanioji sutartis.

## Bandymo aplinka

- **Tinklas:** Hardhat Local Network
- **Chain ID:** `31337` (`0x7a69`)
- **RPC adresas:** `http://127.0.0.1:8545`
- **Išmaniųjų sutarčių biblioteka:** Solidity
- **JavaScript biblioteka:** ethers.js `6.13.5`
- **Bandymo scenarijus:** draudikas sukuria draudimo polisą, klientas jį įsigyja, o vėliau klientas pateikia draudimo išmokos prašymą.
- **Rezultatų šaltinis:** patvirtintų transakcijų kvitai (`transaction receipts`), kuriuose pateikiami `gasUsed` ir `effectiveGasPrice`.

## Transakcijų rezultatai

| Veiksmas / sutarties funkcija              | Kokius duomenis keičia                                                                                                                                                             | Faktiškai sunaudotas gas (`gasUsed`) |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -----------------------------------: |
| Poliso sukūrimas – `createPolicy()`        | Sukuriamas naujas draudimo polisas, įrašomi kliento ir žalos vertintojo adresai, automobilio informacija, draudimo įmoka ir draudimo apsaugos suma. Padidinamas polisų skaitiklis. |                          **177 175** |
| Poliso įsigijimas – `buyPolicy()`          | Atnaujinama poliso būsena – jis pažymimas kaip įsigytas. Į sutartį pervedama nustatyta ETH suma.                                                                                   |                           **54 442** |
| Žalos prašymo pateikimas – `submitClaim()` | Poliso įraše išsaugoma prašoma išmokos suma ir žalos priežastis, atnaujinama prašymo būsena.                                                                                       |                           **84 803** |

## Transakcijų mokesčio apskaičiavimas

Transakcijos tinklo mokestis apskaičiuojamas pagal formulę:

`Mokestis = gasUsed × effectiveGasPrice`

Poliso sukūrimo transakcijos duomenys:

- `gasUsed`: 177 175
- `effectiveGasPrice`: 1 520 545 758 wei
- Apskaičiuotas mokestis: **0,00026940269467365 ETH**

Skaičiavimas:

`177175 × 1520545758 = 269402694673650 wei`

Svarbu atskirti tinklo mokestį nuo pačios transakcijos metu pervedamos ETH sumos. Poliso sukūrimo transakcijoje papildomai į sutartį buvo pervesta **1 ETH** (`value`), o tinklo mokestis sudarė **0,00026940269467365 ETH**. Šios sumos turi skirtingą paskirtį: 1 ETH yra sutarties funkcijai perduodama suma, o tinklo mokestis sumokamas už transakcijos vykdymą.

## Rezultatų palyginimas ir paaiškinimas

- Daugiausiai dujų sunaudojo `createPolicy()` funkcija – **177 175 gas**. Taip yra todėl, kad kuriant polisą reikia įrašyti kelis naujus duomenis į išmaniosios sutarties saugyklą: adresus, automobilio informaciją, draudimo įmoką, draudimo apsaugos sumą ir kitus poliso laukus. Taip pat atnaujinamas polisų skaitiklis.

- `submitClaim()` sunaudojo **84 803 gas**. Šios funkcijos metu atnaujinami jau egzistuojančio poliso duomenys – įrašoma prašoma išmoka, jos priežastis ir prašymo būsena. Tai yra mažiau duomenų nei kuriant visą naują polisą, todėl sunaudojama mažiau gas.

- Mažiausiai dujų sunaudojo `buyPolicy()` – **54 442 gas**. Šios funkcijos metu daugiausia pakeičiama poliso būsena ir apdorojamas ETH pervedimas. Jai nereikia įrašyti tiek daug naujų duomenų kaip poliso kūrimo funkcijai.

Taigi rezultatų skirtumus galima paaiškinti atliekamų veiksmų sudėtingumu ir išmaniosios sutarties saugyklos pakeitimų kiekiu. Naujo poliso sukūrimas reikalauja daugiau skaičiavimo ir saugyklos operacijų nei esamo poliso būsenos pakeitimas.

## Duomenų skaitymas naudojant `eth_call`

DApp taip pat gali nuskaityti išmaniosios sutarties duomenis nenaudodama būseną keičiančios transakcijos. Pavyzdžiui, galima nuskaityti bendrą sukurtų polisų skaičių, iškviečiant `policyCount()` funkciją.

Naudotas skaitymo veiksmas:

```javascript
const data = contract.interface.encodeFunctionData("policyCount");

const result = await provider.call({
  to: contractAddress,
  data,
});

const decoded = contract.interface.decodeFunctionResult("policyCount", result);

console.log("Polisų skaičius:", decoded[0].toString());
```

Šis kvietimas naudoja `eth_call`. Mazgas vykdo išmaniosios sutarties funkciją ir grąžina rezultatą, tačiau pakeitimai nėra išsaugomi blokų grandinėje. Dėl to nesukuriama nauja transakcija, ji neįtraukiama į bloką ir vartotojui nereikia mokėti tinklo transakcijos mokesčio. Nors mazgas atlieka skaičiavimą, `eth_call` yra tik duomenų skaitymo užklausa, ji nekeičia sutarties būsenos. Ji neturi tokio paties poveikio blokų grandinės būsenai kaip, pavyzdžiui, `createPolicy()`, `buyPolicy()` ar `submitClaim()`.

**Palyginimas:**

- `eth_call` – nuskaito duomenis, nekeičia sutarties būsenos, nesukuria transakcijos ir vartotojas nemoka tinklo transakcijos mokesčio.
- Būseną keičianti transakcija – vykdo sutarties funkciją, pakeičia blokų grandinės būseną, yra patvirtinama bloke ir turi `gasUsed` bei tinklo mokestį.

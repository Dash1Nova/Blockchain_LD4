# Blockchain_LD4

## GUI veiksmų sąsaja su išmaniosios sutarties funkcijomis

Vartotojo sąsajoje (GUI) atliekami veiksmai yra susieti su atitinkamomis išmaniosios sutarties funkcijomis:

- Piniginės prijungimas – prisijungiama prie „MetaMask“ ir nustatoma vartotojo paskyra.
- Draudimo poliso sukūrimas – kviečiama sutarties funkcija createPolicy().
- Polisų peržiūra – funkcijos getPolicy() ir getPolicyCount().
- Žalos prašymo pateikimas – kviečiama submitClaim().
- Žalos prašymo patvirtinimas arba atmetimas – naudojama approveClaim() arba rejectClaim().
- Išmokos išmokėjimas – kviečiama payClaim().
- Operacijų istorijos peržiūra – nuskaitomi sutarties įvykiai (events) ir operacijų duomenys.

## v0.3

V0.3 versijoje pasirinkau dvi tobulinimo kryptis: `Automatizuotų testų išplėtimas` (todėl, kad v0.2 versijoje jau buvo pagrindiniai testai, tikrinantys įprastą draudimo proceso eigą, dalyvių teises, neteisingus duomenis ir poliso atšaukimą, tačiau norėjau patikrinti ir rečiau pasitaikančius (pvz., kaip sutartis elgiasi susidūrusi su nepakankamu pinigų kiekiu bei dar vienu neautorizuotu veiksmu, taip pat tikrinamos įgalioto draudiko teises situacijoje, kai sutarties balanso nepakanka visai išmokai atlikti.) scenarijus.) ir `DApp klaidų apdorojimo bei naudotojo informavimo tobulinimas` (todėl, kad svarbu ne tik užtikrinti, jog nepavykusios transakcijos nepakeistų išmaniosios sutarties būsenos, bet ir aiškiai informuoti naudotoją apie nesėkmės priežastį).

### Automatizuotų testų papildymas

v0.2 versijoje buvo 20 automatizuotų testų. v0.3 versijoje testų rinkinys papildytas trimis naujais testais.

**Nepakankamas kliento ETH kiekis įmokai ir gas mokesčiui**

Pridėtas testas, kuris dirbtinai nustato kliento piniginės balansą lygų poliso įmokai. Tokiu atveju klientui nebelieka ETH transakcijos gas mokesčiui padengti. Tikrinama, ar poliso įsigijimo transakcija nepavyksta, poliso būsena lieka `Created`, o išmaniosios sutarties balansas nepasikeičia.

**Nepakankamas išmaniosios sutarties balansas žalos išmokai**

Pridėtas testas, kuris po žalos prašymo pateikimo dirbtinai sumažina išmaniosios sutarties ETH balansą iki 0,5 ETH. Šios sumos nepakanka visai žalos išmokai atlikti. Tikrinama, ar žalos patvirtinimo transakcija atmetama, poliso būsena lieka `ClaimSubmitted`, o kliento balansas nepasikeičia. Taip pat patikrinama, ar nepavykus transakcijai neįvyksta dalinis lėšų pervedimas. Šiame teste naudojamas „Hardhat“ metodas `hardhat_setBalance`, todėl tai yra dirbtinai sukurta testavimo situacija, o ne įprastas naudotojo veiksmas.

**Neįgalioto asmens bandymas sukurti polisą**

Pridėtas testas, kuris patikrina, ar asmuo, neturintis įgalioto draudiko teisių, gali sukurti naują polisą.
Tikrinama, ar transakcija atmetama ir ar poliso skaitiklis `policyCount` nepasikeičia. Taip patvirtinama, kad poliso kūrimą kontroliuoja ne tik naudotojo sąsaja, bet ir pati išmanioji sutartis.

**Nauji testai sėkmingai praėjo.**

### DApp klaidų apdorojimo bei naudotojo informavimo tobulinimas

Keli ekranvaizdžiai patobulintų pranešimų pateikimo:

**Transakcijos būsenos atvaizdavimas**: Naudotojui aiškiau parodomas sėkmingos transakcijos pranešimas, kada ji yra patvirtinta MetaMask piniginėje.

**MetaMask transakcijos atšaukimas**: Papildytas klaidų apdorojimas, kad naudotojui būtų pateikiamas aiškus pranešimas, kai jis pats atšaukia transakciją piniginėje.

**Nepakankamas ETH balansas**: Pridėtas atskiras pranešimas, informuojantis naudotoją, kai piniginėje nepakanka ETH transakcijai atlikti.

**Išmaniosios sutarties klaidos**: Apdorojamos sutarties grąžinamos klaidos, pavyzdžiui, kai polisas yra netinkamos būsenos.

- Taip pat taikomas minimalaus sąsajos turinio principas – naudotojui rodomi tik jo vaidmeniui aktualūs veiksmai ir įvesties laukai. Vis dėlto mygtukų slėpimas nėra saugumo priemonė: teisės atlikti veiksmus papildomai tikrinamos pačioje išmaniojoje sutartyje.

### v0.2 ir v0.3 versijų palyginimas

| Sritis                                      | v0.2 versija                                                                                                                      | v0.3 versija                                                                                                           |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Išmaniosios sutarties logika                | Įgyvendintas pagrindinis draudimo procesas: poliso kūrimas, įsigijimas, žalos pateikimas, patvirtinimas, atmetimas ir atšaukimas. | Pagrindinė draudimo proceso logika iš esmės nepakeista. Daugiausia dėmesio skirta testų ir DApp patobulinimams.        |
| Automatizuoti testai                        | 20 testų, tikrinančių pagrindinį procesą, dalyvių teises, neteisingus duomenis ir atšaukimus.                                     | 23 testai. Pridėti 3 nauji testai, tikrinantys papildomus nesėkmės scenarijus.                                         |
| Nepakankamas kliento ETH balansas           | Atskirai netikrinta situacija, kai klientui nepakanka ETH įmokai ir gas mokesčiui.                                                | Pridėtas testas, tikrinantis, ar transakcija atmetama ir poliso būsena nepasikeičia.                                   |
| Nepakankamas išmaniosios sutarties balansas | Atskirai netikrinta situacija, kai sutarties balanso nepakanka visai žalos išmokai.                                               | Pridėtas testas, tikrinantis, ar žalos išmokos transakcija atmetama ir neįvyksta dalinis lėšų pervedimas.              |
| Klaidų apdorojimas                          | Įgyvendintas pagrindinis klaidų apdorojimas.                                                                                      | Patobulinti pranešimai apie MetaMask atšauktas transakcijas, nepakankamą ETH balansą ir išmaniosios sutarties klaidas. |
| Pagrindinis tikslas                         | Įgyvendinti veikiantį draudimo procesą ir pagrindinius jo testus.                                                                 | Padidinti projekto patikimumą, išplėsti testavimą ir pagerinti naudotojo informavimą.                                  |

### DI naudojimas ir pasiūlymų vertinimas

Kuriant sprendimus, buvo naudotas „ChatGPT“ (GPT-6). Taip pat buvo prašoma pasiūlyti projekto tobulinimo kryptis, automatizuotus testus ir geresnį klaidų apdorojimą. DI pasiūlymai buvo vertinami pagal tai, ar jie atitinka užduoties reikalavimus, ar pagerina projekto patikimumą.

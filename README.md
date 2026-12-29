# De Laatste Ronde

Een Nederlandstalige oudjaarsquiz voor een groot scherm en maximaal acht telefoons.

## Speel mee

Open [de quiz](https://sander0345.github.io/de-laatste-ronde/) op de laptop en kies Spel hosten. Zet de laptop op de tv. Laat dit tabblad tijdens het spel open en houd de laptop wakker. Met Proefspelen kun je de show in je eentje doorlopen.

Scan op elke telefoon de QR-code of open dezelfde site. Vul de zes tekens van de tv in en kies een vrij personage. Wie de pagina opnieuw opent kan met dezelfde code en browser terugkomen. Vanaf de intro kunnen geen nieuwe spelers instappen.

## Voor de host

Gebruik Instellingen in de wachtkamer om de tijd, het voorlezen en de slokken aan te passen. Je kunt op de host eigen meerkeuzevragen toevoegen. Doe dit vóór je je scherm deelt. Ze staan in de lokale browseropslag van de host en komen aan het begin van de quiz. Een goed antwoord of een ontvangen stem levert 100 punten op. De slotvraag telt dubbel.

GitHub Pages levert de bestanden. De host berekent de punten en bewaart de kamer in het geheugen. Voor de verbinding wordt PeerJS Cloud gebruikt. Speel bij voorkeur op dezelfde wifi zonder gastisolatie. De kamercode is nodig om mee te spelen. Het is geen bescherming van de openbare bronbestanden. Zet dus geen privéfoto’s of persoonlijke vragen in deze repository.

## Aanpassen

De testnamen en spelregels staan in src/game.js. De bron van de acht testfiguren staat in src/puppet.py. Gebruik npm ci en npm run build om index.html opnieuw te maken. De HTML bevat de afbeeldingen, muziekcode, lettertypen en scripts. Voor GitHub Pages kan het bestand direct vanaf main worden gepubliceerd.

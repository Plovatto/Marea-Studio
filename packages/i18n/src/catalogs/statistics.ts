import { defineCatalog } from '../catalog.ts';

export const statistics = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      name: 'Estatísticas de visitas',
      summary:
        'Conta quantas vezes o site foi aberto e quantos cliques os botões principais receberam, por dia. Sem cookies e sem identificar ninguém.',
      step1: 'Ligue o app.',
      step2: 'Publique o site.',
      step3: 'Veja os números no painel.',
      settings: 'Sobre a contagem',
      privacy:
        'Cada abertura da página conta como uma visita e cada clique em um botão principal (menu do topo, destaque e chamada para ação) conta uma vez por abertura. Não usa cookie, não guarda nada no navegador, não guarda o IP e não identifica quem visita. Por isso não existem "visitantes únicos": a mesma pessoa pode contar mais de uma vez.',
      limitNote:
        'Para o serviço continuar gratuito, cada site conta até {max} eventos por dia. Depois disso, nada é contado até o dia seguinte (UTC).',
      afterPublish:
        'Só conta o que acontece no site publicado, depois de publicar com o app ligado. A prévia do editor não conta, mas as suas próprias visitas ao site publicado contam.',
      openNumbers: 'Ver os números no painel',
      chartTitle: 'Visitas e cliques por dia',
      visits: 'Visitas',
      clicks: 'Cliques nos botões',
      chartMax: 'Maior valor: {max}',
      chartLabel: 'Gráfico de visitas e cliques por dia, de {from} a {to}',
      tableToggle: 'Ver os números em tabela',
      tableLabel: 'Visitas e cliques por dia',
      dayColumn: 'Dia',
      rangeLabel: 'Período',
      rangeOption: 'Últimos {duration}',
      paused:
        'A contagem de hoje parou porque o limite diário foi atingido. Ela volta à meia-noite (UTC).',
      utcNote:
        'Os dias começam à meia-noite UTC. Cada abertura da página é uma visita, e a mesma pessoa pode contar mais de uma vez. Sem cookies, sem IP e sem identificar quem visita.',
      empty:
        'Nenhuma visita contada neste período. A contagem começa depois de publicar o site com o app ligado.',
      buttonsTitle: 'Cliques por botão',
      buttonsEmpty: 'Nenhum clique nos botões principais neste período.',
      buttonNav: 'Botão do menu do topo',
      buttonRemoved: 'Botão que não está mais na página',
      buttonClicks: 'Cliques: {count}',
      homeVisits: 'Visitas, últimos 7 dias',
      homeClicks: 'Cliques, últimos 7 dias',
    },
    en: {
      name: 'Visit statistics',
      summary:
        'Counts how many times the site was opened and how many clicks the main buttons got, per day. No cookies and nobody is identified.',
      step1: 'Turn the app on.',
      step2: 'Publish the site.',
      step3: 'See the numbers in the panel.',
      settings: 'About the count',
      privacy:
        'Each page opening counts as one visit, and each click on a main button (top menu, highlight and call to action) counts once per opening. It uses no cookie, stores nothing in the browser, does not keep the IP address and does not identify visitors. That is why there are no "unique visitors": the same person can be counted more than once.',
      limitNote:
        'To keep the service free, each site counts up to {max} events a day. After that, nothing is counted until the next day (UTC).',
      afterPublish:
        'Only what happens on the published site is counted, after you publish with the app on. The editor preview is not counted, but your own visits to the published site are.',
      openNumbers: 'See the numbers in the panel',
      chartTitle: 'Visits and clicks per day',
      visits: 'Visits',
      clicks: 'Button clicks',
      chartMax: 'Highest value: {max}',
      chartLabel: 'Chart of visits and clicks per day, from {from} to {to}',
      tableToggle: 'Show the numbers as a table',
      tableLabel: 'Visits and clicks per day',
      dayColumn: 'Day',
      rangeLabel: 'Period',
      rangeOption: 'Last {duration}',
      paused:
        'Counting stopped for today because the daily limit was reached. It starts again at midnight (UTC).',
      utcNote:
        'Days start at midnight UTC. Each page opening is a visit, and the same person can be counted more than once. No cookies, no IP address and no way to identify visitors.',
      empty:
        'No visits counted in this period. Counting starts after you publish the site with the app on.',
      buttonsTitle: 'Clicks per button',
      buttonsEmpty: 'No clicks on the main buttons in this period.',
      buttonNav: 'Top menu button',
      buttonRemoved: 'Button no longer on the page',
      buttonClicks: 'Clicks: {count}',
      homeVisits: 'Visits, last 7 days',
      homeClicks: 'Clicks, last 7 days',
    },
    es: {
      name: 'Estadísticas de visitas',
      summary:
        'Cuenta cuántas veces se abrió el sitio y cuántos clics recibieron los botones principales, por día. Sin cookies y sin identificar a nadie.',
      step1: 'Activa la app.',
      step2: 'Publica el sitio.',
      step3: 'Mira los números en el panel.',
      settings: 'Sobre el conteo',
      privacy:
        'Cada apertura de la página cuenta como una visita y cada clic en un botón principal (menú superior, destacado y llamada a la acción) cuenta una vez por apertura. No usa cookies, no guarda nada en el navegador, no guarda la IP y no identifica a quien visita. Por eso no hay "visitantes únicos": la misma persona puede contarse más de una vez.',
      limitNote:
        'Para que el servicio siga siendo gratuito, cada sitio cuenta hasta {max} eventos al día. Después, no se cuenta nada hasta el día siguiente (UTC).',
      afterPublish:
        'Solo cuenta lo que ocurre en el sitio publicado, después de publicar con la app activada. La vista previa del editor no cuenta, pero tus propias visitas al sitio publicado sí.',
      openNumbers: 'Ver los números en el panel',
      chartTitle: 'Visitas y clics por día',
      visits: 'Visitas',
      clicks: 'Clics en botones',
      chartMax: 'Valor más alto: {max}',
      chartLabel: 'Gráfico de visitas y clics por día, del {from} al {to}',
      tableToggle: 'Ver los números en una tabla',
      tableLabel: 'Visitas y clics por día',
      dayColumn: 'Día',
      rangeLabel: 'Periodo',
      rangeOption: 'Últimos {duration}',
      paused:
        'El conteo de hoy se detuvo porque se alcanzó el límite diario. Vuelve a medianoche (UTC).',
      utcNote:
        'Los días empiezan a medianoche UTC. Cada apertura de la página es una visita y la misma persona puede contarse más de una vez. Sin cookies, sin IP y sin identificar a los visitantes.',
      empty:
        'No hay visitas contadas en este periodo. El conteo empieza después de publicar el sitio con la app activada.',
      buttonsTitle: 'Clics por botón',
      buttonsEmpty: 'No hay clics en los botones principales en este periodo.',
      buttonNav: 'Botón del menú superior',
      buttonRemoved: 'Botón que ya no está en la página',
      buttonClicks: 'Clics: {count}',
      homeVisits: 'Visitas, últimos 7 días',
      homeClicks: 'Clics, últimos 7 días',
    },
    fr: {
      name: 'Statistiques de visites',
      summary:
        'Compte combien de fois le site a été ouvert et combien de clics les boutons principaux ont reçus, par jour. Sans cookies et sans identifier personne.',
      step1: 'Activez l’app.',
      step2: 'Publiez le site.',
      step3: 'Consultez les chiffres dans le panneau.',
      settings: 'À propos du comptage',
      privacy:
        'Chaque ouverture de la page compte pour une visite et chaque clic sur un bouton principal (menu du haut, mise en avant et appel à l’action) compte une fois par ouverture. Aucun cookie, rien n’est stocké dans le navigateur, l’adresse IP n’est pas conservée et les visiteurs ne sont pas identifiés. C’est pourquoi il n’y a pas de « visiteurs uniques » : une même personne peut être comptée plusieurs fois.',
      limitNote:
        'Pour que le service reste gratuit, chaque site compte jusqu’à {max} événements par jour. Ensuite, plus rien n’est compté jusqu’au lendemain (UTC).',
      afterPublish:
        'Seul ce qui se passe sur le site publié est compté, après publication avec l’app activée. L’aperçu de l’éditeur n’est pas compté, mais vos propres visites sur le site publié le sont.',
      openNumbers: 'Voir les chiffres dans le panneau',
      chartTitle: 'Visites et clics par jour',
      visits: 'Visites',
      clicks: 'Clics sur les boutons',
      chartMax: 'Valeur maximale : {max}',
      chartLabel: 'Graphique des visites et des clics par jour, du {from} au {to}',
      tableToggle: 'Afficher les chiffres en tableau',
      tableLabel: 'Visites et clics par jour',
      dayColumn: 'Jour',
      rangeLabel: 'Période',
      rangeOption: 'Sur {duration}',
      paused:
        'Le comptage d’aujourd’hui s’est arrêté car la limite quotidienne a été atteinte. Il reprend à minuit (UTC).',
      utcNote:
        'Les jours commencent à minuit UTC. Chaque ouverture de la page est une visite et une même personne peut être comptée plusieurs fois. Sans cookies, sans adresse IP et sans identifier les visiteurs.',
      empty:
        'Aucune visite comptée sur cette période. Le comptage commence après la publication du site avec l’app activée.',
      buttonsTitle: 'Clics par bouton',
      buttonsEmpty: 'Aucun clic sur les boutons principaux sur cette période.',
      buttonNav: 'Bouton du menu du haut',
      buttonRemoved: 'Bouton qui n’est plus sur la page',
      buttonClicks: 'Clics : {count}',
      homeVisits: 'Visites, 7 derniers jours',
      homeClicks: 'Clics, 7 derniers jours',
    },
    de: {
      name: 'Besuchsstatistik',
      summary:
        'Zählt pro Tag, wie oft die Seite geöffnet wurde und wie viele Klicks die Hauptbuttons bekamen. Ohne Cookies und ohne jemanden zu identifizieren.',
      step1: 'Schalten Sie die App ein.',
      step2: 'Veröffentlichen Sie die Seite.',
      step3: 'Sehen Sie sich die Zahlen im Panel an.',
      settings: 'Zur Zählung',
      privacy:
        'Jedes Öffnen der Seite zählt als ein Besuch, und jeder Klick auf einen Hauptbutton (Menü oben, Hervorhebung und Handlungsaufforderung) zählt einmal pro Öffnen. Es werden keine Cookies verwendet, nichts im Browser gespeichert, keine IP-Adresse behalten und Besucher nicht identifiziert. Deshalb gibt es keine „eindeutigen Besucher“: Dieselbe Person kann mehrfach gezählt werden.',
      limitNote:
        'Damit der Dienst kostenlos bleibt, zählt jede Seite bis zu {max} Ereignisse pro Tag. Danach wird bis zum nächsten Tag (UTC) nichts mehr gezählt.',
      afterPublish:
        'Gezählt wird nur, was auf der veröffentlichten Seite passiert, nachdem Sie mit eingeschalteter App veröffentlicht haben. Die Vorschau im Editor zählt nicht, Ihre eigenen Besuche auf der veröffentlichten Seite aber schon.',
      openNumbers: 'Zahlen im Panel ansehen',
      chartTitle: 'Besuche und Klicks pro Tag',
      visits: 'Besuche',
      clicks: 'Button-Klicks',
      chartMax: 'Höchster Wert: {max}',
      chartLabel: 'Diagramm der Besuche und Klicks pro Tag, vom {from} bis zum {to}',
      tableToggle: 'Zahlen als Tabelle anzeigen',
      tableLabel: 'Besuche und Klicks pro Tag',
      dayColumn: 'Tag',
      rangeLabel: 'Zeitraum',
      rangeOption: 'Letzte {duration}',
      paused:
        'Die Zählung für heute wurde angehalten, weil das Tageslimit erreicht ist. Sie läuft um Mitternacht (UTC) weiter.',
      utcNote:
        'Die Tage beginnen um Mitternacht UTC. Jedes Öffnen der Seite ist ein Besuch, und dieselbe Person kann mehrfach gezählt werden. Keine Cookies, keine IP-Adresse und keine Identifizierung von Besuchern.',
      empty:
        'In diesem Zeitraum wurden keine Besuche gezählt. Die Zählung beginnt, nachdem Sie die Seite mit eingeschalteter App veröffentlicht haben.',
      buttonsTitle: 'Klicks pro Button',
      buttonsEmpty: 'In diesem Zeitraum gab es keine Klicks auf die Hauptbuttons.',
      buttonNav: 'Button im Menü oben',
      buttonRemoved: 'Button, der nicht mehr auf der Seite ist',
      buttonClicks: 'Klicks: {count}',
      homeVisits: 'Besuche, letzte 7 Tage',
      homeClicks: 'Klicks, letzte 7 Tage',
    },
    it: {
      name: 'Statistiche delle visite',
      summary:
        'Conta quante volte il sito è stato aperto e quanti clic hanno ricevuto i pulsanti principali, al giorno. Senza cookie e senza identificare nessuno.',
      step1: 'Attiva l’app.',
      step2: 'Pubblica il sito.',
      step3: 'Guarda i numeri nel pannello.',
      settings: 'Sul conteggio',
      privacy:
        'Ogni apertura della pagina conta come una visita e ogni clic su un pulsante principale (menu in alto, in evidenza e invito all’azione) conta una volta per apertura. Non usa cookie, non salva nulla nel browser, non conserva l’IP e non identifica chi visita. Per questo non esistono “visitatori unici”: la stessa persona può essere contata più di una volta.',
      limitNote:
        'Perché il servizio resti gratuito, ogni sito conta fino a {max} eventi al giorno. Dopo, non si conta più nulla fino al giorno successivo (UTC).',
      afterPublish:
        'Si conta solo ciò che accade sul sito pubblicato, dopo aver pubblicato con l’app attiva. L’anteprima dell’editor non conta, ma le tue visite al sito pubblicato sì.',
      openNumbers: 'Vedi i numeri nel pannello',
      chartTitle: 'Visite e clic al giorno',
      visits: 'Visite',
      clicks: 'Clic sui pulsanti',
      chartMax: 'Valore massimo: {max}',
      chartLabel: 'Grafico delle visite e dei clic al giorno, dal {from} al {to}',
      tableToggle: 'Mostra i numeri in una tabella',
      tableLabel: 'Visite e clic al giorno',
      dayColumn: 'Giorno',
      rangeLabel: 'Periodo',
      rangeOption: 'Ultimi {duration}',
      paused:
        'Il conteggio di oggi si è fermato perché è stato raggiunto il limite giornaliero. Riparte a mezzanotte (UTC).',
      utcNote:
        'I giorni iniziano a mezzanotte UTC. Ogni apertura della pagina è una visita e la stessa persona può essere contata più di una volta. Senza cookie, senza IP e senza identificare i visitatori.',
      empty:
        'Nessuna visita conteggiata in questo periodo. Il conteggio inizia dopo aver pubblicato il sito con l’app attiva.',
      buttonsTitle: 'Clic per pulsante',
      buttonsEmpty: 'Nessun clic sui pulsanti principali in questo periodo.',
      buttonNav: 'Pulsante del menu in alto',
      buttonRemoved: 'Pulsante non più nella pagina',
      buttonClicks: 'Clic: {count}',
      homeVisits: 'Visite, ultimi 7 giorni',
      homeClicks: 'Clic, ultimi 7 giorni',
    },
    nl: {
      name: 'Bezoekstatistieken',
      summary:
        'Telt per dag hoe vaak de site is geopend en hoeveel klikken de hoofdknoppen kregen. Zonder cookies en zonder iemand te identificeren.',
      step1: 'Zet de app aan.',
      step2: 'Publiceer de site.',
      step3: 'Bekijk de cijfers in het paneel.',
      settings: 'Over het tellen',
      privacy:
        'Elke keer dat de pagina wordt geopend telt als een bezoek en elke klik op een hoofdknop (menu bovenaan, uitgelicht en call-to-action) telt één keer per opening. Er worden geen cookies gebruikt, er wordt niets in de browser opgeslagen, het IP-adres wordt niet bewaard en bezoekers worden niet geïdentificeerd. Daarom bestaan er geen “unieke bezoekers”: dezelfde persoon kan meer dan eens worden geteld.',
      limitNote:
        'Om de dienst gratis te houden telt elke site tot {max} gebeurtenissen per dag. Daarna wordt er niets meer geteld tot de volgende dag (UTC).',
      afterPublish:
        'Alleen wat er op de gepubliceerde site gebeurt wordt geteld, nadat je met de app aan hebt gepubliceerd. De voorvertoning in de editor telt niet, je eigen bezoeken aan de gepubliceerde site wel.',
      openNumbers: 'Bekijk de cijfers in het paneel',
      chartTitle: 'Bezoeken en klikken per dag',
      visits: 'Bezoeken',
      clicks: 'Klikken op knoppen',
      chartMax: 'Hoogste waarde: {max}',
      chartLabel: 'Grafiek van bezoeken en klikken per dag, van {from} tot {to}',
      tableToggle: 'Toon de cijfers als tabel',
      tableLabel: 'Bezoeken en klikken per dag',
      dayColumn: 'Dag',
      rangeLabel: 'Periode',
      rangeOption: 'Laatste {duration}',
      paused:
        'Het tellen van vandaag is gestopt omdat de daglimiet is bereikt. Het gaat om middernacht (UTC) weer verder.',
      utcNote:
        'Dagen beginnen om middernacht UTC. Elke opening van de pagina is een bezoek en dezelfde persoon kan meer dan eens worden geteld. Geen cookies, geen IP-adres en geen identificatie van bezoekers.',
      empty:
        'Geen bezoeken geteld in deze periode. Het tellen begint nadat je de site met de app aan hebt gepubliceerd.',
      buttonsTitle: 'Klikken per knop',
      buttonsEmpty: 'Geen klikken op de hoofdknoppen in deze periode.',
      buttonNav: 'Knop in het menu bovenaan',
      buttonRemoved: 'Knop die niet meer op de pagina staat',
      buttonClicks: 'Klikken: {count}',
      homeVisits: 'Bezoeken, laatste 7 dagen',
      homeClicks: 'Klikken, laatste 7 dagen',
    },
    pl: {
      name: 'Statystyki odwiedzin',
      summary:
        'Liczy, ile razy strona została otwarta i ile kliknięć dostały główne przyciski, dzień po dniu. Bez plików cookie i bez identyfikowania kogokolwiek.',
      step1: 'Włącz aplikację.',
      step2: 'Opublikuj stronę.',
      step3: 'Zobacz liczby w panelu.',
      settings: 'O liczeniu',
      privacy:
        'Każde otwarcie strony liczy się jako jedna wizyta, a każde kliknięcie głównego przycisku (menu na górze, wyróżnienie i wezwanie do działania) liczy się raz na otwarcie. Nie używa plików cookie, niczego nie zapisuje w przeglądarce, nie zachowuje adresu IP i nie identyfikuje odwiedzających. Dlatego nie ma „unikalnych użytkowników”: ta sama osoba może zostać policzona więcej niż raz.',
      limitNote:
        'Aby usługa pozostała darmowa, każda strona liczy do {max} zdarzeń dziennie. Potem nic nie jest liczone do następnego dnia (UTC).',
      afterPublish:
        'Liczy się tylko to, co dzieje się na opublikowanej stronie, po publikacji z włączoną aplikacją. Podgląd w edytorze nie jest liczony, ale Twoje własne wizyty na opublikowanej stronie tak.',
      openNumbers: 'Zobacz liczby w panelu',
      chartTitle: 'Wizyty i kliknięcia dziennie',
      visits: 'Wizyty',
      clicks: 'Kliknięcia przycisków',
      chartMax: 'Największa wartość: {max}',
      chartLabel: 'Wykres wizyt i kliknięć dziennie, od {from} do {to}',
      tableToggle: 'Pokaż liczby w tabeli',
      tableLabel: 'Wizyty i kliknięcia dziennie',
      dayColumn: 'Dzień',
      rangeLabel: 'Okres',
      rangeOption: 'Ostatnie {duration}',
      paused:
        'Liczenie na dziś zostało zatrzymane, bo osiągnięto dzienny limit. Wznowi się o północy (UTC).',
      utcNote:
        'Dni zaczynają się o północy UTC. Każde otwarcie strony to wizyta, a ta sama osoba może zostać policzona więcej niż raz. Bez plików cookie, bez adresu IP i bez identyfikowania odwiedzających.',
      empty:
        'W tym okresie nie policzono żadnych wizyt. Liczenie zaczyna się po opublikowaniu strony z włączoną aplikacją.',
      buttonsTitle: 'Kliknięcia według przycisku',
      buttonsEmpty: 'W tym okresie nie było kliknięć głównych przycisków.',
      buttonNav: 'Przycisk w menu na górze',
      buttonRemoved: 'Przycisk, którego nie ma już na stronie',
      buttonClicks: 'Kliknięcia: {count}',
      homeVisits: 'Wizyty, ostatnie 7 dni',
      homeClicks: 'Kliknięcia, ostatnie 7 dni',
    },
    tr: {
      name: 'Ziyaret istatistikleri',
      summary:
        'Sitenin günde kaç kez açıldığını ve ana düğmelerin kaç tıklama aldığını sayar. Çerez yok, kimse tanımlanmaz.',
      step1: 'Uygulamayı aç.',
      step2: 'Siteyi yayınla.',
      step3: 'Sayıları panelde gör.',
      settings: 'Sayım hakkında',
      privacy:
        'Sayfanın her açılışı bir ziyaret sayılır; bir ana düğmeye (üst menü, öne çıkan alan ve harekete geçirici çağrı) her tıklama, açılış başına bir kez sayılır. Çerez kullanmaz, tarayıcıda hiçbir şey saklamaz, IP adresini tutmaz ve ziyaretçileri tanımlamaz. Bu yüzden “tekil ziyaretçi” yoktur: aynı kişi birden fazla kez sayılabilir.',
      limitNote:
        'Hizmetin ücretsiz kalması için her site günde en fazla {max} olay sayar. Bundan sonra ertesi güne (UTC) kadar hiçbir şey sayılmaz.',
      afterPublish:
        'Yalnızca yayınlanmış sitede olanlar sayılır; uygulama açıkken yayınladıktan sonra başlar. Düzenleyici önizlemesi sayılmaz, ancak yayınlanmış siteye kendi ziyaretlerin sayılır.',
      openNumbers: 'Sayıları panelde gör',
      chartTitle: 'Günlük ziyaret ve tıklamalar',
      visits: 'Ziyaretler',
      clicks: 'Düğme tıklamaları',
      chartMax: 'En yüksek değer: {max}',
      chartLabel: '{from} ile {to} arasında günlük ziyaret ve tıklama grafiği',
      tableToggle: 'Sayıları tablo olarak göster',
      tableLabel: 'Günlük ziyaret ve tıklamalar',
      dayColumn: 'Gün',
      rangeLabel: 'Dönem',
      rangeOption: 'Son {duration}',
      paused:
        'Günlük sınıra ulaşıldığı için bugünün sayımı durdu. Gece yarısı (UTC) yeniden başlar.',
      utcNote:
        'Günler UTC gece yarısı başlar. Sayfanın her açılışı bir ziyarettir ve aynı kişi birden fazla kez sayılabilir. Çerez yok, IP adresi yok, ziyaretçiler tanımlanmaz.',
      empty:
        'Bu dönemde sayılan ziyaret yok. Sayım, siteyi uygulama açıkken yayınladıktan sonra başlar.',
      buttonsTitle: 'Düğme başına tıklama',
      buttonsEmpty: 'Bu dönemde ana düğmelere tıklama olmadı.',
      buttonNav: 'Üst menü düğmesi',
      buttonRemoved: 'Artık sayfada olmayan düğme',
      buttonClicks: 'Tıklama: {count}',
      homeVisits: 'Ziyaretler, son 7 gün',
      homeClicks: 'Tıklamalar, son 7 gün',
    },
    ja: {
      name: '訪問統計',
      summary:
        'サイトが開かれた回数とメインボタンのクリック数を日ごとに数えます。Cookieは使わず、誰も特定しません。',
      step1: 'アプリをオンにします。',
      step2: 'サイトを公開します。',
      step3: 'パネルで数字を確認します。',
      settings: '集計について',
      privacy:
        'ページが開かれるたびに1回の訪問として数え、メインボタン（上部メニュー、注目エリア、行動を促すボタン）のクリックは1回の表示につき1回だけ数えます。Cookieは使わず、ブラウザには何も保存せず、IPアドレスも保持せず、訪問者を特定しません。そのため「ユニーク訪問者」はありません。同じ人が複数回数えられることがあります。',
      limitNote:
        'サービスを無料で続けるため、1つのサイトは1日に最大{max}件のイベントまで数えます。それ以降は翌日（UTC）まで何も数えません。',
      afterPublish:
        '数えるのは公開したサイトで起きたことだけで、アプリをオンにして公開した後から始まります。エディターのプレビューは数えませんが、公開サイトへのあなた自身の訪問は数えられます。',
      openNumbers: 'パネルで数字を見る',
      chartTitle: '日ごとの訪問とクリック',
      visits: '訪問',
      clicks: 'ボタンのクリック',
      chartMax: '最大値：{max}',
      chartLabel: '{from}から{to}までの日ごとの訪問とクリックのグラフ',
      tableToggle: '数字を表で見る',
      tableLabel: '日ごとの訪問とクリック',
      dayColumn: '日',
      rangeLabel: '期間',
      rangeOption: '直近{duration}',
      paused: '1日の上限に達したため、今日の集計は止まっています。UTCの午前0時に再開します。',
      utcNote:
        '日付はUTCの午前0時に切り替わります。ページが開かれるたびに1回の訪問で、同じ人が複数回数えられることがあります。Cookieなし、IPアドレスなし、訪問者の特定もしません。',
      empty:
        'この期間に数えられた訪問はありません。集計は、アプリをオンにしてサイトを公開した後に始まります。',
      buttonsTitle: 'ボタンごとのクリック',
      buttonsEmpty: 'この期間にメインボタンのクリックはありません。',
      buttonNav: '上部メニューのボタン',
      buttonRemoved: 'ページからなくなったボタン',
      buttonClicks: 'クリック：{count}',
      homeVisits: '訪問、直近7日間',
      homeClicks: 'クリック、直近7日間',
    },
    ko: {
      name: '방문 통계',
      summary:
        '사이트가 열린 횟수와 주요 버튼이 받은 클릭 수를 하루 단위로 셉니다. 쿠키를 쓰지 않고 누구도 식별하지 않습니다.',
      step1: '앱을 켭니다.',
      step2: '사이트를 게시합니다.',
      step3: '패널에서 숫자를 확인합니다.',
      settings: '집계 안내',
      privacy:
        '페이지를 열 때마다 방문 1회로 세고, 주요 버튼(상단 메뉴, 강조 영역, 행동 유도 버튼)의 클릭은 한 번 열 때마다 한 번만 셉니다. 쿠키를 쓰지 않고, 브라우저에 아무것도 저장하지 않으며, IP 주소를 보관하지 않고, 방문자를 식별하지 않습니다. 그래서 "순 방문자"는 없습니다. 같은 사람이 여러 번 집계될 수 있습니다.',
      limitNote:
        '서비스를 계속 무료로 유지하기 위해 사이트당 하루 최대 {max}건의 이벤트만 셉니다. 그 이후에는 다음 날(UTC)까지 아무것도 세지 않습니다.',
      afterPublish:
        '게시된 사이트에서 일어난 일만 세며, 앱을 켠 상태로 게시한 뒤부터 시작됩니다. 편집기 미리보기는 세지 않지만, 게시된 사이트에 대한 본인의 방문은 집계됩니다.',
      openNumbers: '패널에서 숫자 보기',
      chartTitle: '일별 방문과 클릭',
      visits: '방문',
      clicks: '버튼 클릭',
      chartMax: '최댓값: {max}',
      chartLabel: '{from}부터 {to}까지 일별 방문 및 클릭 그래프',
      tableToggle: '숫자를 표로 보기',
      tableLabel: '일별 방문과 클릭',
      dayColumn: '날짜',
      rangeLabel: '기간',
      rangeOption: '최근 {duration}',
      paused: '일일 한도에 도달해 오늘의 집계가 멈췄습니다. 자정(UTC)에 다시 시작합니다.',
      utcNote:
        '날짜는 UTC 자정에 바뀝니다. 페이지를 열 때마다 방문 1회이며, 같은 사람이 여러 번 집계될 수 있습니다. 쿠키도, IP 주소도 없고 방문자를 식별하지 않습니다.',
      empty:
        '이 기간에 집계된 방문이 없습니다. 집계는 앱을 켠 상태로 사이트를 게시한 뒤에 시작됩니다.',
      buttonsTitle: '버튼별 클릭',
      buttonsEmpty: '이 기간에 주요 버튼 클릭이 없습니다.',
      buttonNav: '상단 메뉴 버튼',
      buttonRemoved: '더 이상 페이지에 없는 버튼',
      buttonClicks: '클릭: {count}',
      homeVisits: '방문, 최근 7일',
      homeClicks: '클릭, 최근 7일',
    },
    'zh-Hans': {
      name: '访问统计',
      summary: '按天统计网站被打开的次数和主要按钮收到的点击数。不使用 Cookie，也不识别任何人。',
      step1: '打开此应用。',
      step2: '发布网站。',
      step3: '在面板中查看数字。',
      settings: '关于统计',
      privacy:
        '每次打开页面算一次访问；每次点击主要按钮（顶部菜单、突出区域和行动号召按钮）在每次打开中只算一次。不使用 Cookie，不在浏览器中保存任何内容，不保留 IP 地址，也不识别访问者。因此没有“独立访客”：同一个人可能被多次统计。',
      limitNote:
        '为了让服务保持免费，每个网站每天最多统计 {max} 个事件。超过后，到第二天（UTC）之前不再统计。',
      afterPublish:
        '只统计已发布网站上发生的事，且要在开启应用后发布才开始。编辑器预览不计入，但你自己对已发布网站的访问会计入。',
      openNumbers: '在面板中查看数字',
      chartTitle: '每日访问和点击',
      visits: '访问',
      clicks: '按钮点击',
      chartMax: '最大值：{max}',
      chartLabel: '{from} 至 {to} 的每日访问和点击图表',
      tableToggle: '以表格显示数字',
      tableLabel: '每日访问和点击',
      dayColumn: '日期',
      rangeLabel: '时间范围',
      rangeOption: '最近 {duration}',
      paused: '已达到每日上限，今天的统计已暂停。将在午夜（UTC）恢复。',
      utcNote:
        '日期在 UTC 午夜切换。每次打开页面算一次访问，同一个人可能被多次统计。没有 Cookie，没有 IP 地址，也不识别访问者。',
      empty: '此时间范围内没有统计到访问。开启应用并发布网站后才开始统计。',
      buttonsTitle: '各按钮的点击',
      buttonsEmpty: '此时间范围内主要按钮没有点击。',
      buttonNav: '顶部菜单按钮',
      buttonRemoved: '已不在页面上的按钮',
      buttonClicks: '点击：{count}',
      homeVisits: '访问，最近 7 天',
      homeClicks: '点击，最近 7 天',
    },
  },
});

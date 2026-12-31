import { defineCatalog } from '../catalog.ts';

export const visitorData = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      title: 'Dados de visitantes',
      intro:
        'Quando um visitante pedir, encontre, baixe ou apague o que o seu site guarda sobre ele. Só o dono do site vê esta página.',
      emailLabel: 'E-mail do visitante',
      phoneLabel: 'Telefone do visitante',
      find: 'Buscar',
      results: 'Encontrado para este visitante',
      mailing: 'Lista de e-mails',
      bookings: 'Agendamentos',
      messages: 'Mensagens',
      testimonials: 'Depoimentos',
      nothing: 'Nada encontrado para este visitante.',
      download: 'Baixar em JSON',
      eraseTitle: 'Apagar estes dados',
      eraseConfirm: 'Confirmo que quero apagar os dados deste visitante.',
      erase: 'Apagar dados',
      retention:
        'As mensagens ficam {messages} dias, os agendamentos {bookings} dias depois da data e as estatísticas {statistics} dias; depois saem sozinhos.',
      homeText: 'Baixe ou apague os dados de um visitante quando ele pedir.',
      scope:
        'A busca olha a lista de e-mails pelo e-mail; a agenda e as mensagens de contato pelo e-mail ou telefone; os assinantes de planos pelo e-mail ou nome completo; e os depoimentos pelo nome completo (sem diferença de maiúsculas e acentos). Uma busca só por telefone não olha a lista de e-mails nem os assinantes de planos. As estatísticas não guardam dados pessoais.',
      nameLabel: 'Nome completo do visitante (depoimentos e assinantes)',
      more: 'Há mais do que o limite de {max} por tipo nesta página. Use a próxima página.',
      eraseWarning:
        'Isto remove de vez as linhas marcadas do seu site e não pode ser desfeito. Os agendamentos saem da agenda e liberam os horários. Só são apagadas as linhas que você marcar.',
      subscribers: 'Assinantes de planos',
      selectNote:
        'Marque as linhas que pertencem a este visitante. Só as marcadas são apagadas; nada vem marcado.',
      selectRow: 'Marcar {title}',
      nextPage: 'Próxima página',
      pageLabel: 'página {page}',
      copyWarning:
        'Um depoimento já copiado para a página continua nela até você tirá-lo no editor e publicar de novo.',
      subscriberKept:
        'Assinatura que não está cancelada: cancele primeiro. Só assinantes cancelados podem ser apagados.',
      asaasNote:
        'O Asaas guarda a sua própria cópia dos assinantes e das cobranças; apague lá também, se for o caso.',
      resultTitle: 'Resultado',
      resultDeleted: 'Linhas apagadas: {count}.',
      resultKept: 'Assinantes mantidos por não estarem cancelados: {count}.',
      resultMore: 'Ainda há linhas nesta busca: busque de novo.',
      scanLimited: 'A busca por nome parou no limite de assinantes lidos; use também o e-mail.',
    },
    en: {
      title: 'Visitor data',
      intro:
        'When a visitor asks, find, download or delete what your site holds about that person. Only the site owner sees this page.',
      emailLabel: 'Visitor e-mail',
      phoneLabel: 'Visitor phone',
      find: 'Search',
      results: 'Found for this visitor',
      mailing: 'E-mail list',
      bookings: 'Bookings',
      messages: 'Messages',
      testimonials: 'Testimonials',
      nothing: 'Nothing found for this visitor.',
      download: 'Download as JSON',
      eraseTitle: 'Delete this data',
      eraseConfirm: "I confirm I want to delete this visitor's data.",
      erase: 'Delete data',
      retention:
        'Messages are kept {messages} days, bookings {bookings} days after their date and statistics {statistics} days; then they are removed automatically.',
      homeText: 'Download or delete the data of one visitor when they ask.',
      scope:
        'The search looks in the e-mail list by e-mail; in the booking agenda and the contact messages by e-mail or phone; in the plan subscribers by e-mail or full name; and in testimonials by the full name (ignoring case and accents). A phone-only search does not look in the e-mail list or the plan subscribers. Statistics hold no personal data.',
      nameLabel: 'Visitor full name (testimonials and subscribers)',
      more: 'There is more than the limit of {max} per kind on this page. Use the next page.',
      eraseWarning:
        'This removes the checked rows from your site for good and cannot be undone. Bookings leave the agenda and free their times. Only the rows you check are deleted.',
      subscribers: 'Plan subscribers',
      selectNote:
        'Check the rows that belong to this visitor. Only checked rows are deleted; nothing is checked for you.',
      selectRow: 'Select {title}',
      nextPage: 'Next page',
      pageLabel: 'page {page}',
      copyWarning:
        'A testimonial already copied into the page stays there until you remove it in the editor and publish again.',
      subscriberKept:
        'A subscription that is not canceled: cancel it first. Only canceled subscribers can be deleted.',
      asaasNote:
        'Asaas keeps its own copy of subscribers and charges; delete it there too if needed.',
      resultTitle: 'Result',
      resultDeleted: 'Rows deleted: {count}.',
      resultKept: 'Subscribers kept because they are not canceled: {count}.',
      resultMore: 'There are still rows for this search: search again.',
      scanLimited: 'The name search stopped at its limit of subscribers read; use the e-mail too.',
    },
    es: {
      title: 'Datos de visitantes',
      intro:
        'Cuando un visitante lo pida, busca, descarga o borra lo que tu sitio guarda sobre esa persona. Solo el dueño del sitio ve esta página.',
      emailLabel: 'Correo del visitante',
      phoneLabel: 'Teléfono del visitante',
      find: 'Buscar',
      results: 'Encontrado para este visitante',
      mailing: 'Lista de correos',
      bookings: 'Reservas',
      messages: 'Mensajes',
      testimonials: 'Testimonios',
      nothing: 'No se encontró nada para este visitante.',
      download: 'Descargar en JSON',
      eraseTitle: 'Borrar estos datos',
      eraseConfirm: 'Confirmo que quiero borrar los datos de este visitante.',
      erase: 'Borrar datos',
      retention:
        'Los mensajes se guardan {messages} días, las reservas {bookings} días después de su fecha y las estadísticas {statistics} días; luego se eliminan solos.',
      homeText: 'Descarga o borra los datos de un visitante cuando lo pida.',
      scope:
        'La búsqueda mira la lista de correos por el correo; la agenda y los mensajes de contacto por correo o teléfono; los suscriptores de planes por correo o nombre completo; y los testimonios por el nombre completo (sin distinguir mayúsculas ni acentos). Una búsqueda solo por teléfono no mira la lista de correos ni los suscriptores de planes. Las estadísticas no guardan datos personales.',
      nameLabel: 'Nombre completo del visitante (testimonios y suscriptores)',
      more: 'Hay más del límite de {max} por tipo en esta página. Usa la página siguiente.',
      eraseWarning:
        'Esto elimina para siempre las filas marcadas de tu sitio y no se puede deshacer. Las reservas salen de la agenda y liberan sus horarios. Solo se borran las filas que marques.',
      subscribers: 'Suscriptores de planes',
      selectNote:
        'Marca las filas que pertenecen a este visitante. Solo se borran las marcadas; nada viene marcado.',
      selectRow: 'Marcar {title}',
      nextPage: 'Página siguiente',
      pageLabel: 'página {page}',
      copyWarning:
        'Un testimonio ya copiado en la página sigue en ella hasta que lo quites en el editor y publiques de nuevo.',
      subscriberKept:
        'Suscripción que no está cancelada: cancélala primero. Solo se pueden borrar suscriptores cancelados.',
      asaasNote:
        'Asaas guarda su propia copia de los suscriptores y los cobros; bórrala allí también si hace falta.',
      resultTitle: 'Resultado',
      resultDeleted: 'Filas borradas: {count}.',
      resultKept: 'Suscriptores conservados por no estar cancelados: {count}.',
      resultMore: 'Todavía hay filas en esta búsqueda: busca de nuevo.',
      scanLimited:
        'La búsqueda por nombre se detuvo en el límite de suscriptores leídos; usa también el correo.',
    },
    fr: {
      title: 'Données des visiteurs',
      intro:
        'Quand un visiteur le demande, trouvez, téléchargez ou supprimez ce que votre site conserve sur lui. Seul le propriétaire du site voit cette page.',
      emailLabel: 'E-mail du visiteur',
      phoneLabel: 'Téléphone du visiteur',
      find: 'Rechercher',
      results: 'Trouvé pour ce visiteur',
      mailing: "Liste d'e-mails",
      bookings: 'Réservations',
      messages: 'Messages',
      testimonials: 'Témoignages',
      nothing: 'Rien trouvé pour ce visiteur.',
      download: 'Télécharger en JSON',
      eraseTitle: 'Supprimer ces données',
      eraseConfirm: 'Je confirme vouloir supprimer les données de ce visiteur.',
      erase: 'Supprimer les données',
      retention:
        'Les messages sont gardés {messages} jours, les réservations {bookings} jours après leur date et les statistiques {statistics} jours, puis supprimés automatiquement.',
      homeText: "Téléchargez ou supprimez les données d'un visiteur quand il le demande.",
      scope:
        "La recherche porte sur la liste d'e-mails par e-mail ; l'agenda et les messages de contact par e-mail ou téléphone ; les abonnés aux offres par e-mail ou nom complet ; et les témoignages par le nom complet (sans tenir compte de la casse ni des accents). Une recherche par téléphone seul ne porte ni sur la liste d'e-mails ni sur les abonnés aux offres. Les statistiques ne contiennent aucune donnée personnelle.",
      nameLabel: 'Nom complet du visiteur (témoignages et abonnés)',
      more: 'Il y en a plus que la limite de {max} par type sur cette page. Utilisez la page suivante.',
      eraseWarning:
        "Cela retire définitivement les lignes cochées de votre site et ne peut pas être annulé. Les réservations quittent l'agenda et libèrent leurs créneaux. Seules les lignes que vous cochez sont supprimées.",
      subscribers: 'Abonnés aux offres',
      selectNote:
        "Cochez les lignes qui appartiennent à ce visiteur. Seules les lignes cochées sont supprimées ; rien n'est coché pour vous.",
      selectRow: 'Sélectionner {title}',
      nextPage: 'Page suivante',
      pageLabel: 'page {page}',
      copyWarning:
        "Un témoignage déjà copié dans la page y reste jusqu'à ce que vous le retiriez dans l'éditeur et publiiez de nouveau.",
      subscriberKept:
        "Abonnement non résilié : résiliez-le d'abord. Seuls les abonnés résiliés peuvent être supprimés.",
      asaasNote:
        'Asaas conserve sa propre copie des abonnés et des paiements ; supprimez-la aussi là-bas si nécessaire.',
      resultTitle: 'Résultat',
      resultDeleted: 'Lignes supprimées : {count}.',
      resultKept: 'Abonnés conservés car non résiliés : {count}.',
      resultMore: 'Il reste des lignes pour cette recherche : cherchez à nouveau.',
      scanLimited:
        "La recherche par nom s'est arrêtée à sa limite d'abonnés lus ; utilisez aussi l'e-mail.",
    },
    de: {
      title: 'Besucherdaten',
      intro:
        'Wenn ein Besucher es verlangt, finden, laden oder löschen Sie, was Ihre Website über ihn speichert. Nur der Websitebesitzer sieht diese Seite.',
      emailLabel: 'E-Mail des Besuchers',
      phoneLabel: 'Telefon des Besuchers',
      find: 'Suchen',
      results: 'Für diesen Besucher gefunden',
      mailing: 'E-Mail-Liste',
      bookings: 'Buchungen',
      messages: 'Nachrichten',
      testimonials: 'Erfahrungsberichte',
      nothing: 'Für diesen Besucher wurde nichts gefunden.',
      download: 'Als JSON herunterladen',
      eraseTitle: 'Diese Daten löschen',
      eraseConfirm: 'Ich bestätige, dass ich die Daten dieses Besuchers löschen möchte.',
      erase: 'Daten löschen',
      retention:
        'Nachrichten bleiben {messages} Tage, Buchungen {bookings} Tage nach ihrem Datum und Statistiken {statistics} Tage; danach werden sie automatisch entfernt.',
      homeText: 'Laden oder löschen Sie die Daten eines Besuchers auf dessen Wunsch.',
      scope:
        'Die Suche durchsucht die E-Mail-Liste nach E-Mail; den Terminkalender und die Kontaktnachrichten nach E-Mail oder Telefon; die Abonnenten der Tarife nach E-Mail oder vollständigem Namen; und die Erfahrungsberichte nach dem vollständigen Namen (ohne Groß-/Kleinschreibung und Akzente). Eine Suche nur nach Telefon durchsucht weder die E-Mail-Liste noch die Abonnenten der Tarife. Statistiken enthalten keine personenbezogenen Daten.',
      nameLabel: 'Vollständiger Name des Besuchers (Erfahrungsberichte und Abonnenten)',
      more: 'Auf dieser Seite gibt es mehr als die Grenze von {max} pro Art. Nutzen Sie die nächste Seite.',
      eraseWarning:
        'Dies entfernt die markierten Zeilen endgültig aus Ihrer Website und kann nicht rückgängig gemacht werden. Buchungen verlassen den Kalender und geben ihre Zeiten frei. Gelöscht werden nur die Zeilen, die Sie markieren.',
      subscribers: 'Tarif-Abonnenten',
      selectNote:
        'Markieren Sie die Zeilen, die zu diesem Besucher gehören. Nur markierte Zeilen werden gelöscht; nichts ist vorausgewählt.',
      selectRow: '{title} auswählen',
      nextPage: 'Nächste Seite',
      pageLabel: 'Seite {page}',
      copyWarning:
        'Ein bereits in die Seite kopierter Erfahrungsbericht bleibt dort, bis Sie ihn im Editor entfernen und erneut veröffentlichen.',
      subscriberKept:
        'Ein nicht gekündigtes Abonnement: kündigen Sie es zuerst. Nur gekündigte Abonnenten können gelöscht werden.',
      asaasNote:
        'Asaas speichert eine eigene Kopie der Abonnenten und Zahlungen; löschen Sie sie bei Bedarf auch dort.',
      resultTitle: 'Ergebnis',
      resultDeleted: 'Gelöschte Zeilen: {count}.',
      resultKept: 'Abonnenten, die nicht gekündigt sind und deshalb bleiben: {count}.',
      resultMore: 'Zu dieser Suche gibt es noch Zeilen: suchen Sie erneut.',
      scanLimited:
        'Die Namenssuche hat ihre Grenze gelesener Abonnenten erreicht; nutzen Sie auch die E-Mail.',
    },
    it: {
      title: 'Dati dei visitatori',
      intro:
        'Quando un visitatore lo chiede, trova, scarica o elimina ciò che il tuo sito conserva su di lui. Solo il proprietario del sito vede questa pagina.',
      emailLabel: 'E-mail del visitatore',
      phoneLabel: 'Telefono del visitatore',
      find: 'Cerca',
      results: 'Trovato per questo visitatore',
      mailing: 'Elenco e-mail',
      bookings: 'Prenotazioni',
      messages: 'Messaggi',
      testimonials: 'Testimonianze',
      nothing: 'Nessun risultato per questo visitatore.',
      download: 'Scarica in JSON',
      eraseTitle: 'Elimina questi dati',
      eraseConfirm: 'Confermo di voler eliminare i dati di questo visitatore.',
      erase: 'Elimina dati',
      retention:
        'I messaggi restano {messages} giorni, le prenotazioni {bookings} giorni dopo la data e le statistiche {statistics} giorni; poi vengono rimossi automaticamente.',
      homeText: 'Scarica o elimina i dati di un visitatore quando lo chiede.',
      scope:
        "La ricerca guarda l'elenco e-mail per e-mail; l'agenda e i messaggi di contatto per e-mail o telefono; gli abbonati ai piani per e-mail o nome completo; e le testimonianze per nome completo (senza distinguere maiuscole e accenti). Una ricerca solo per telefono non guarda né l'elenco e-mail né gli abbonati ai piani. Le statistiche non contengono dati personali.",
      nameLabel: 'Nome completo del visitatore (testimonianze e abbonati)',
      more: 'In questa pagina ce ne sono più del limite di {max} per tipo. Usa la pagina successiva.',
      eraseWarning:
        "Questo rimuove definitivamente le righe selezionate dal tuo sito e non si può annullare. Le prenotazioni escono dall'agenda e liberano i loro orari. Vengono eliminate solo le righe che selezioni.",
      subscribers: 'Abbonati ai piani',
      selectNote:
        'Seleziona le righe che appartengono a questo visitatore. Solo quelle selezionate vengono eliminate; nulla è preselezionato.',
      selectRow: 'Seleziona {title}',
      nextPage: 'Pagina successiva',
      pageLabel: 'pagina {page}',
      copyWarning:
        "Una testimonianza già copiata nella pagina resta lì finché non la rimuovi nell'editor e pubblichi di nuovo.",
      subscriberKept:
        'Abbonamento non annullato: annullalo prima. Si possono eliminare solo gli abbonati annullati.',
      asaasNote:
        'Asaas conserva una propria copia di abbonati e addebiti; eliminala anche lì se serve.',
      resultTitle: 'Risultato',
      resultDeleted: 'Righe eliminate: {count}.',
      resultKept: 'Abbonati mantenuti perché non annullati: {count}.',
      resultMore: 'Ci sono ancora righe per questa ricerca: cerca di nuovo.',
      scanLimited:
        "La ricerca per nome si è fermata al limite di abbonati letti; usa anche l'e-mail.",
    },
    nl: {
      title: 'Bezoekersgegevens',
      intro:
        'Wanneer een bezoeker erom vraagt, zoek, download of verwijder wat uw site over die persoon bewaart. Alleen de eigenaar van de site ziet deze pagina.',
      emailLabel: 'E-mail van de bezoeker',
      phoneLabel: 'Telefoon van de bezoeker',
      find: 'Zoeken',
      results: 'Gevonden voor deze bezoeker',
      mailing: 'E-maillijst',
      bookings: 'Boekingen',
      messages: 'Berichten',
      testimonials: 'Getuigenissen',
      nothing: 'Niets gevonden voor deze bezoeker.',
      download: 'Downloaden als JSON',
      eraseTitle: 'Deze gegevens verwijderen',
      eraseConfirm: 'Ik bevestig dat ik de gegevens van deze bezoeker wil verwijderen.',
      erase: 'Gegevens verwijderen',
      retention:
        'Berichten blijven {messages} dagen, boekingen {bookings} dagen na hun datum en statistieken {statistics} dagen; daarna worden ze automatisch verwijderd.',
      homeText: 'Download of verwijder de gegevens van een bezoeker wanneer die erom vraagt.',
      scope:
        'De zoekopdracht kijkt in de e-maillijst op e-mail; in de agenda en de contactberichten op e-mail of telefoon; bij de abonnees van abonnementen op e-mail of volledige naam; en in getuigenissen op de volledige naam (zonder hoofdletters en accenten). Een zoekopdracht alleen op telefoon kijkt niet in de e-maillijst en niet bij de abonnees van abonnementen. Statistieken bevatten geen persoonsgegevens.',
      nameLabel: 'Volledige naam van de bezoeker (getuigenissen en abonnees)',
      more: 'Er is meer dan de limiet van {max} per soort op deze pagina. Gebruik de volgende pagina.',
      eraseWarning:
        'Dit verwijdert de aangevinkte rijen definitief van uw site en kan niet ongedaan worden gemaakt. Boekingen verdwijnen uit de agenda en geven hun tijden vrij. Alleen de rijen die u aanvinkt worden verwijderd.',
      subscribers: 'Abonnees',
      selectNote:
        'Vink de rijen aan die bij deze bezoeker horen. Alleen aangevinkte rijen worden verwijderd; er is niets voor u aangevinkt.',
      selectRow: '{title} selecteren',
      nextPage: 'Volgende pagina',
      pageLabel: 'pagina {page}',
      copyWarning:
        'Een getuigenis die al in de pagina is gekopieerd, blijft daar staan tot u hem in de editor verwijdert en opnieuw publiceert.',
      subscriberKept:
        'Een abonnement dat niet is opgezegd: zeg het eerst op. Alleen opgezegde abonnees kunnen worden verwijderd.',
      asaasNote:
        'Asaas bewaart een eigen kopie van abonnees en betalingen; verwijder die daar ook als dat nodig is.',
      resultTitle: 'Resultaat',
      resultDeleted: 'Verwijderde rijen: {count}.',
      resultKept: 'Abonnees die blijven omdat ze niet zijn opgezegd: {count}.',
      resultMore: 'Er zijn nog rijen voor deze zoekopdracht: zoek opnieuw.',
      scanLimited:
        'De naamzoekopdracht stopte bij de limiet van gelezen abonnees; gebruik ook de e-mail.',
    },
    pl: {
      title: 'Dane odwiedzających',
      intro:
        'Gdy odwiedzający o to poprosi, znajdź, pobierz lub usuń to, co Twoja strona o nim przechowuje. Tę stronę widzi tylko właściciel witryny.',
      emailLabel: 'E-mail odwiedzającego',
      phoneLabel: 'Telefon odwiedzającego',
      find: 'Szukaj',
      results: 'Znaleziono dla tego odwiedzającego',
      mailing: 'Lista e-mail',
      bookings: 'Rezerwacje',
      messages: 'Wiadomości',
      testimonials: 'Opinie',
      nothing: 'Nic nie znaleziono dla tego odwiedzającego.',
      download: 'Pobierz jako JSON',
      eraseTitle: 'Usuń te dane',
      eraseConfirm: 'Potwierdzam, że chcę usunąć dane tego odwiedzającego.',
      erase: 'Usuń dane',
      retention:
        'Wiadomości są przechowywane {messages} dni, rezerwacje {bookings} dni po terminie, a statystyki {statistics} dni; potem są usuwane automatycznie.',
      homeText: 'Pobierz lub usuń dane odwiedzającego na jego prośbę.',
      scope:
        'Wyszukiwanie obejmuje listę e-mail według e-maila; kalendarz i wiadomości kontaktowe według e-maila lub telefonu; subskrybentów planów według e-maila lub pełnego imienia i nazwiska; oraz opinie według pełnego imienia i nazwiska (bez względu na wielkość liter i akcenty). Wyszukiwanie samym telefonem nie obejmuje listy e-mail ani subskrybentów planów. Statystyki nie zawierają danych osobowych.',
      nameLabel: 'Pełne imię i nazwisko odwiedzającego (opinie i subskrybenci)',
      more: 'Na tej stronie jest więcej niż limit {max} na rodzaj. Użyj następnej strony.',
      eraseWarning:
        'To trwale usuwa zaznaczone wiersze z Twojej strony i nie można tego cofnąć. Rezerwacje znikają z kalendarza i zwalniają terminy. Usuwane są tylko wiersze, które zaznaczysz.',
      subscribers: 'Subskrybenci planów',
      selectNote:
        'Zaznacz wiersze należące do tego odwiedzającego. Usuwane są tylko zaznaczone; nic nie jest zaznaczone za Ciebie.',
      selectRow: 'Zaznacz {title}',
      nextPage: 'Następna strona',
      pageLabel: 'strona {page}',
      copyWarning:
        'Opinia już skopiowana na stronę zostaje na niej, dopóki jej nie usuniesz w edytorze i nie opublikujesz ponownie.',
      subscriberKept:
        'Subskrypcja, która nie jest anulowana: najpierw ją anuluj. Usunąć można tylko anulowanych subskrybentów.',
      asaasNote:
        'Asaas przechowuje własną kopię subskrybentów i płatności; w razie potrzeby usuń ją także tam.',
      resultTitle: 'Wynik',
      resultDeleted: 'Usunięte wiersze: {count}.',
      resultKept: 'Subskrybenci zachowani, bo nie są anulowani: {count}.',
      resultMore: 'Dla tego wyszukiwania są jeszcze wiersze: wyszukaj ponownie.',
      scanLimited:
        'Wyszukiwanie po imieniu i nazwisku zatrzymało się na limicie odczytanych subskrybentów; użyj też e-maila.',
    },
    tr: {
      title: 'Ziyaretçi verileri',
      intro:
        'Bir ziyaretçi istediğinde, sitenizin onun hakkında sakladıklarını bulun, indirin veya silin. Bu sayfayı yalnızca site sahibi görür.',
      emailLabel: 'Ziyaretçinin e-postası',
      phoneLabel: 'Ziyaretçinin telefonu',
      find: 'Ara',
      results: 'Bu ziyaretçi için bulundu',
      mailing: 'E-posta listesi',
      bookings: 'Randevular',
      messages: 'Mesajlar',
      testimonials: 'Referanslar',
      nothing: 'Bu ziyaretçi için hiçbir şey bulunamadı.',
      download: 'JSON olarak indir',
      eraseTitle: 'Bu verileri sil',
      eraseConfirm: 'Bu ziyaretçinin verilerini silmek istediğimi onaylıyorum.',
      erase: 'Verileri sil',
      retention:
        'Mesajlar {messages} gün, randevular tarihlerinden sonra {bookings} gün, istatistikler {statistics} gün saklanır; sonra otomatik olarak silinir.',
      homeText: 'Bir ziyaretçi istediğinde verilerini indirin veya silin.',
      scope:
        'Arama, e-posta listesine e-postaya göre; randevu takvimine ve iletişim mesajlarına e-posta veya telefona göre; plan abonelerine e-posta veya tam ada göre; referanslara ise tam ada göre (büyük/küçük harf ve aksan farkı gözetmeden) bakar. Yalnızca telefonla yapılan arama e-posta listesine ve plan abonelerine bakmaz. İstatistikler kişisel veri tutmaz.',
      nameLabel: 'Ziyaretçinin tam adı (referanslar ve aboneler)',
      more: 'Bu sayfada tür başına {max} sınırından fazlası var. Sonraki sayfayı kullanın.',
      eraseWarning:
        'Bu, işaretlenen satırları sitenizden kalıcı olarak kaldırır ve geri alınamaz. Randevular takvimden çıkar ve saatlerini boşaltır. Yalnızca işaretlediğiniz satırlar silinir.',
      subscribers: 'Plan aboneleri',
      selectNote:
        'Bu ziyaretçiye ait satırları işaretleyin. Yalnızca işaretliler silinir; sizin yerinize hiçbir şey işaretlenmez.',
      selectRow: '{title} seç',
      nextPage: 'Sonraki sayfa',
      pageLabel: 'sayfa {page}',
      copyWarning:
        'Sayfaya zaten kopyalanmış bir referans, düzenleyicide kaldırıp yeniden yayımlayana kadar orada kalır.',
      subscriberKept:
        'İptal edilmemiş bir abonelik: önce iptal edin. Yalnızca iptal edilmiş aboneler silinebilir.',
      asaasNote:
        'Asaas, aboneler ve tahsilatlar için kendi kopyasını saklar; gerekirse orada da silin.',
      resultTitle: 'Sonuç',
      resultDeleted: 'Silinen satırlar: {count}.',
      resultKept: 'İptal edilmediği için tutulan aboneler: {count}.',
      resultMore: 'Bu arama için hâlâ satırlar var: yeniden arayın.',
      scanLimited: 'Ad araması okunan abone sınırında durdu; e-postayı da kullanın.',
    },
    ja: {
      title: '訪問者のデータ',
      intro:
        '訪問者から求められたら、サイトが保管するその人のデータを検索、ダウンロード、削除できます。このページはサイトの所有者だけが見られます。',
      emailLabel: '訪問者のメール',
      phoneLabel: '訪問者の電話番号',
      find: '検索',
      results: 'この訪問者について見つかったもの',
      mailing: 'メールリスト',
      bookings: '予約',
      messages: 'メッセージ',
      testimonials: 'お客様の声',
      nothing: 'この訪問者のデータは見つかりませんでした。',
      download: 'JSONでダウンロード',
      eraseTitle: 'このデータを削除',
      eraseConfirm: 'この訪問者のデータを削除することを確認します。',
      erase: 'データを削除',
      retention:
        'メッセージは {messages} 日、予約は日付から {bookings} 日、統計は {statistics} 日保管され、その後自動的に削除されます。',
      homeText: '訪問者から求められたら、そのデータをダウンロードまたは削除します。',
      scope:
        '検索の対象は、メールリスト（メールで検索）、予約と問い合わせメッセージ（メールまたは電話番号で検索）、プランの購読者（メールまたは氏名で検索）、お客様の声（氏名で検索）です。氏名は大文字小文字・アクセントの違いを無視した完全一致です。電話番号だけの検索では、メールリストとプランの購読者は対象になりません。統計に個人データは含まれません。',
      nameLabel: '訪問者の氏名（お客様の声と購読者）',
      more: 'このページでは種類ごとの上限 {max} 件を超えています。次のページを使ってください。',
      eraseWarning:
        'チェックした行をサイトから完全に削除します。元に戻せません。予約は予約表から消え、その時間は空きになります。チェックした行だけが削除されます。',
      subscribers: 'プランの購読者',
      selectNote:
        'この訪問者のものにチェックを入れてください。チェックした行だけが削除され、最初はどれもチェックされていません。',
      selectRow: '{title} を選択',
      nextPage: '次のページ',
      pageLabel: '{page} ページ目',
      copyWarning:
        'すでにページにコピーされたお客様の声は、エディタで削除して再公開するまでページに残ります。',
      subscriberKept:
        '解約されていない購読です。先に解約してください。解約済みの購読者だけを削除できます。',
      asaasNote:
        'Asaas は購読者と請求の独自のコピーを保管しています。必要ならそちらでも削除してください。',
      resultTitle: '結果',
      resultDeleted: '削除した行: {count}。',
      resultKept: '解約されていないため残した購読者: {count}。',
      resultMore: 'この検索にはまだ行があります。もう一度検索してください。',
      scanLimited: '氏名検索は読み取る購読者の上限で止まりました。メールも使ってください。',
    },
    ko: {
      title: '방문자 데이터',
      intro:
        '방문자가 요청하면 사이트가 보관한 그 사람의 데이터를 찾고, 내려받고, 삭제하세요. 이 페이지는 사이트 소유자만 볼 수 있습니다.',
      emailLabel: '방문자 이메일',
      phoneLabel: '방문자 전화번호',
      find: '검색',
      results: '이 방문자에 대해 찾은 항목',
      mailing: '이메일 목록',
      bookings: '예약',
      messages: '메시지',
      testimonials: '후기',
      nothing: '이 방문자에 대해 찾은 것이 없습니다.',
      download: 'JSON으로 내려받기',
      eraseTitle: '이 데이터 삭제',
      eraseConfirm: '이 방문자의 데이터를 삭제하는 것을 확인합니다.',
      erase: '데이터 삭제',
      retention:
        '메시지는 {messages}일, 예약은 날짜로부터 {bookings}일, 통계는 {statistics}일 보관된 뒤 자동으로 삭제됩니다.',
      homeText: '방문자가 요청하면 그 데이터를 내려받거나 삭제하세요.',
      scope:
        '검색은 이메일 목록은 이메일로, 예약과 문의 메시지는 이메일 또는 전화번호로, 요금제 구독자는 이메일 또는 전체 이름으로, 후기는 전체 이름(대소문자와 악센트 무시)으로 찾습니다. 전화번호만으로 검색하면 이메일 목록과 요금제 구독자는 찾지 않습니다. 통계에는 개인 데이터가 없습니다.',
      nameLabel: '방문자 전체 이름(후기와 구독자)',
      more: '이 페이지에는 종류별 한도 {max}개를 넘는 항목이 있습니다. 다음 페이지를 사용하세요.',
      eraseWarning:
        '체크한 항목을 사이트에서 영구적으로 삭제하며 되돌릴 수 없습니다. 예약은 일정에서 빠지고 시간이 비워집니다. 체크한 항목만 삭제됩니다.',
      subscribers: '요금제 구독자',
      selectNote:
        '이 방문자에게 속한 항목에 체크하세요. 체크한 항목만 삭제되며, 처음에는 아무것도 체크되어 있지 않습니다.',
      selectRow: '{title} 선택',
      nextPage: '다음 페이지',
      pageLabel: '{page}페이지',
      copyWarning:
        '이미 페이지에 복사된 후기는 편집기에서 제거하고 다시 게시할 때까지 그대로 남습니다.',
      subscriberKept:
        '취소되지 않은 구독입니다. 먼저 취소하세요. 취소된 구독자만 삭제할 수 있습니다.',
      asaasNote:
        'Asaas는 구독자와 청구에 대한 자체 사본을 보관합니다. 필요하면 그곳에서도 삭제하세요.',
      resultTitle: '결과',
      resultDeleted: '삭제한 항목: {count}.',
      resultKept: '취소되지 않아 남긴 구독자: {count}.',
      resultMore: '이 검색에 아직 항목이 있습니다. 다시 검색하세요.',
      scanLimited: '이름 검색이 읽을 수 있는 구독자 한도에서 멈췄습니다. 이메일도 사용하세요.',
    },
    'zh-Hans': {
      title: '访客数据',
      intro:
        '当访客提出请求时，查找、下载或删除您的网站保存的该访客的数据。只有网站所有者能看到此页面。',
      emailLabel: '访客的电子邮件',
      phoneLabel: '访客的电话',
      find: '搜索',
      results: '为该访客找到的内容',
      mailing: '邮件列表',
      bookings: '预约',
      messages: '消息',
      testimonials: '评价',
      nothing: '没有找到该访客的数据。',
      download: '下载 JSON',
      eraseTitle: '删除这些数据',
      eraseConfirm: '我确认要删除该访客的数据。',
      erase: '删除数据',
      retention:
        '消息保存 {messages} 天，预约在日期后保存 {bookings} 天，统计保存 {statistics} 天，之后会自动删除。',
      homeText: '访客提出请求时，下载或删除其数据。',
      scope:
        '搜索会按电子邮件查找邮件列表；按电子邮件或电话查找预约和联系消息；按电子邮件或完整姓名查找方案订阅者；按完整姓名（不区分大小写和重音）查找评价。仅按电话搜索时，不会查找邮件列表和方案订阅者。统计数据不包含个人数据。',
      nameLabel: '访客完整姓名（评价和订阅者）',
      more: '此页每类数据超过了 {max} 条的上限。请使用下一页。',
      eraseWarning:
        '这会从您的网站永久删除已勾选的数据，无法撤销。预约会从日程中移除并释放时间。只会删除您勾选的行。',
      subscribers: '方案订阅者',
      selectNote: '勾选属于该访客的行。只有勾选的行会被删除，默认不勾选任何行。',
      selectRow: '选择 {title}',
      nextPage: '下一页',
      pageLabel: '第 {page} 页',
      copyWarning: '已复制到页面中的评价会一直留在页面上，直到您在编辑器中移除并重新发布。',
      subscriberKept: '未取消的订阅：请先取消。只有已取消的订阅者可以删除。',
      asaasNote: 'Asaas 保存着订阅者和扣款的独立副本；如有需要，请也在那里删除。',
      resultTitle: '结果',
      resultDeleted: '已删除的行：{count}。',
      resultKept: '因未取消而保留的订阅者：{count}。',
      resultMore: '此搜索仍有数据：请重新搜索。',
      scanLimited: '姓名搜索已达到可读取订阅者的上限；请同时使用电子邮件。',
    },
  },
});

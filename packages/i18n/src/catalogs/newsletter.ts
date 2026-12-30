import { defineCatalog } from '../catalog.ts';

export const newsletter = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      name: 'Lista de e-mails',
      summary: 'Reúna e-mails de interessados.',
      step1: 'Ligue o app: usa a seção de inscrição.',
      step2: 'Escreva o consentimento.',
      step3: 'Baixe a lista no painel.',
      settings: 'Ajustes da lista',
      hint: 'Esta seção de inscrição mostra só o título. O formulário aparece quando o app Lista de e-mails está ligado e usa esta seção.',
      hintOpen: 'Abrir o app Lista de e-mails',
      noSend:
        'A Marea não envia e-mails para esta lista. Baixe a lista no painel e use a sua própria ferramenta de e-mail.',
      consentHint:
        'O visitante precisa marcar o texto de consentimento para se inscrever. Mudar o texto pede ao visitante que recarregue a página, e o texto vigente é guardado em cada nova inscrição.',
    },
    en: {
      name: 'Mailing list',
      summary: 'Collect e-mails from visitors who want news.',
      step1: 'Turn the app on: it uses the sign-up section.',
      step2: 'Write the consent text.',
      step3: 'See and download the list in the panel.',
      settings: 'List settings',
      hint: 'This sign-up section shows only its title. The form appears when the Mailing list app is on and uses this section.',
      hintOpen: 'Open the Mailing list app',
      noSend:
        'Marea does not send e-mails to this list. Download it from the panel and use your own e-mail tool.',
      consentHint:
        'Visitors must tick the consent text before signing up. Changing the text asks visitors to reload the page, and the text in force is saved with each new sign-up.',
    },
    es: {
      name: 'Lista de correos',
      summary: 'Reúne correos de quien quiere novedades.',
      step1: 'Activa la app: usa la sección de suscripción.',
      step2: 'Escribe el consentimiento.',
      step3: 'Mira y descarga la lista en el panel.',
      settings: 'Ajustes de la lista',
      hint: 'Esta sección de suscripción muestra solo el título. El formulario aparece cuando la app Lista de correos está activada y usa esta sección.',
      hintOpen: 'Abrir la app Lista de correos',
      noSend:
        'Marea no envía correos a esta lista. Descárgala desde el panel y usa tu propia herramienta de correo.',
      consentHint:
        'El visitante debe marcar el texto de consentimiento para suscribirse. Cambiar el texto pide al visitante que recargue la página, y el texto vigente se guarda con cada nueva suscripción.',
    },
    fr: {
      name: 'Liste de diffusion',
      summary: 'Recueillez les e-mails des visiteurs qui veulent des nouvelles.',
      step1: 'Activez l’app : elle utilise la section d’inscription.',
      step2: 'Rédigez le texte de consentement.',
      step3: 'Voyez et téléchargez la liste dans le panneau.',
      settings: 'Réglages de la liste',
      hint: 'Cette section d’inscription n’affiche que son titre. Le formulaire apparaît quand l’app Liste de diffusion est activée et utilise cette section.',
      hintOpen: 'Ouvrir l’app Liste de diffusion',
      noSend:
        'Marea n’envoie pas d’e-mails à cette liste. Téléchargez-la depuis le panneau et utilisez votre propre outil d’e-mail.',
      consentHint:
        'Le visiteur doit cocher le texte de consentement pour s’inscrire. Modifier le texte demande au visiteur de recharger la page, et le texte en vigueur est enregistré à chaque nouvelle inscription.',
    },
    de: {
      name: 'Mailingliste',
      summary: 'Sammeln Sie E-Mails von Besuchern, die Neuigkeiten wollen.',
      step1: 'Schalten Sie die App ein: Sie nutzt den Anmeldebereich.',
      step2: 'Schreiben Sie den Einwilligungstext.',
      step3: 'Sehen Sie die Liste im Panel ein und laden Sie sie herunter.',
      settings: 'Einstellungen der Liste',
      hint: 'Dieser Anmeldebereich zeigt nur seinen Titel. Das Formular erscheint, wenn die App Mailingliste eingeschaltet ist und diesen Bereich nutzt.',
      hintOpen: 'App Mailingliste öffnen',
      noSend:
        'Marea sendet keine E-Mails an diese Liste. Laden Sie sie im Panel herunter und nutzen Sie Ihr eigenes E-Mail-Tool.',
      consentHint:
        'Besucher müssen den Einwilligungstext ankreuzen, um sich anzumelden. Eine Änderung des Textes fordert Besucher auf, die Seite neu zu laden, und der gültige Text wird bei jeder neuen Anmeldung gespeichert.',
    },
    it: {
      name: 'Lista e-mail',
      summary: 'Raccogli le e-mail di chi vuole novità.',
      step1: 'Attiva l’app: usa la sezione di iscrizione.',
      step2: 'Scrivi il testo di consenso.',
      step3: 'Vedi e scarica la lista nel pannello.',
      settings: 'Impostazioni della lista',
      hint: 'Questa sezione di iscrizione mostra solo il titolo. Il modulo compare quando l’app Lista e-mail è attiva e usa questa sezione.',
      hintOpen: 'Apri l’app Lista e-mail',
      noSend:
        'Marea non invia e-mail a questa lista. Scaricala dal pannello e usa il tuo strumento di posta.',
      consentHint:
        'Il visitatore deve spuntare il testo di consenso per iscriversi. Cambiare il testo chiede al visitatore di ricaricare la pagina e il testo in vigore viene salvato a ogni nuova iscrizione.',
    },
    nl: {
      name: 'Mailinglijst',
      summary: 'Verzamel e-mails van bezoekers die nieuws willen.',
      step1: 'Zet de app aan: ze gebruikt het aanmeldgedeelte.',
      step2: 'Schrijf de toestemmingstekst.',
      step3: 'Bekijk en download de lijst in het paneel.',
      settings: 'Instellingen van de lijst',
      hint: 'Dit aanmeldgedeelte toont alleen de titel. Het formulier verschijnt als de app Mailinglijst aanstaat en dit gedeelte gebruikt.',
      hintOpen: 'App Mailinglijst openen',
      noSend:
        'Marea stuurt geen e-mails naar deze lijst. Download haar in het paneel en gebruik je eigen e-mailprogramma.',
      consentHint:
        'Bezoekers moeten de toestemmingstekst aanvinken om zich aan te melden. Als je de tekst wijzigt, moeten bezoekers de pagina opnieuw laden, en de geldende tekst wordt bij elke nieuwe aanmelding bewaard.',
    },
    pl: {
      name: 'Lista e-mail',
      summary: 'Zbieraj e-maile osób, które chcą nowości.',
      step1: 'Włącz aplikację: używa sekcji zapisu.',
      step2: 'Napisz tekst zgody.',
      step3: 'Zobacz i pobierz listę w panelu.',
      settings: 'Ustawienia listy',
      hint: 'Ta sekcja zapisu pokazuje tylko tytuł. Formularz pojawia się, gdy aplikacja Lista e-mail jest włączona i korzysta z tej sekcji.',
      hintOpen: 'Otwórz aplikację Lista e-mail',
      noSend:
        'Marea nie wysyła e-maili na tę listę. Pobierz ją w panelu i użyj własnego narzędzia do poczty.',
      consentHint:
        'Odwiedzający musi zaznaczyć tekst zgody, aby się zapisać. Zmiana tekstu prosi odwiedzających o odświeżenie strony, a obowiązujący tekst jest zapisywany przy każdym nowym zapisie.',
    },
    tr: {
      name: 'E-posta listesi',
      summary: 'Haber isteyen ziyaretçilerin e-postalarını toplayın.',
      step1: 'Uygulamayı açın: kayıt bölümünü kullanır.',
      step2: 'Onay metnini yazın.',
      step3: 'Listeyi panelde görün ve indirin.',
      settings: 'Liste ayarları',
      hint: 'Bu kayıt bölümü yalnızca başlığını gösterir. Form, E-posta listesi uygulaması açıkken ve bu bölümü kullanırken görünür.',
      hintOpen: 'E-posta listesi uygulamasını aç',
      noSend:
        'Marea bu listeye e-posta göndermez. Listeyi panelden indirin ve kendi e-posta aracınızı kullanın.',
      consentHint:
        'Ziyaretçi kaydolmak için onay metnini işaretlemelidir. Metni değiştirmek ziyaretçilerden sayfayı yenilemesini ister; geçerli metin her yeni kayıtla birlikte saklanır.',
    },
    ja: {
      name: 'メールリスト',
      summary: 'お知らせを希望する訪問者のメールを集めます。',
      step1: 'アプリをオンにすると登録セクションを使います。',
      step2: '同意の文面を書きます。',
      step3: 'パネルでリストを見てダウンロードします。',
      settings: 'リストの設定',
      hint: 'この登録セクションにはタイトルだけが表示されます。メールリストアプリがオンでこのセクションを使っているときにフォームが表示されます。',
      hintOpen: 'メールリストアプリを開く',
      noSend:
        'Marea はこのリストにメールを送信しません。パネルからダウンロードして、お使いのメールツールで使ってください。',
      consentHint:
        '訪問者は登録するために同意の文面にチェックを入れる必要があります。文面を変えると訪問者にページの再読み込みをお願いすることになり、有効な文面は新しい登録ごとに保存されます。',
    },
    ko: {
      name: '이메일 목록',
      summary: '소식을 원하는 방문자의 이메일을 모읍니다.',
      step1: '앱을 켜면 가입 섹션을 사용합니다.',
      step2: '동의 문구를 작성하세요.',
      step3: '패널에서 목록을 보고 내려받습니다.',
      settings: '목록 설정',
      hint: '이 가입 섹션에는 제목만 표시됩니다. 이메일 목록 앱이 켜져 있고 이 섹션을 사용할 때 양식이 나타납니다.',
      hintOpen: '이메일 목록 앱 열기',
      noSend:
        'Marea는 이 목록에 이메일을 보내지 않습니다. 패널에서 내려받아 사용하는 이메일 도구로 보내세요.',
      consentHint:
        '방문자는 가입하려면 동의 문구에 체크해야 합니다. 문구를 바꾸면 방문자에게 페이지를 새로고침하도록 안내하며, 적용 중인 문구는 새 가입마다 함께 저장됩니다.',
    },
    'zh-Hans': {
      name: '邮件列表',
      summary: '收集想获取消息的访客邮箱。',
      step1: '开启应用：使用订阅区块。',
      step2: '写下授权文字。',
      step3: '在面板中查看并下载名单。',
      settings: '名单设置',
      hint: '此订阅区块只显示标题。当“邮件列表”应用开启并使用此区块时，表单才会出现。',
      hintOpen: '打开“邮件列表”应用',
      noSend: 'Marea 不会向此名单发送邮件。请在面板中下载名单，并使用你自己的邮件工具。',
      consentHint:
        '访客必须勾选授权文字才能订阅。修改文字会要求访客刷新页面，当前生效的文字会随每次新订阅一并保存。',
    },
  },
});

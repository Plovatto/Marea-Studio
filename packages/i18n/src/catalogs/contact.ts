import { defineCatalog } from '../catalog.ts';

export const contact = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      name: 'Formulário de contato',
      summary:
        'Deixe os visitantes escreverem para você pela página, com os campos que você escolher.',
      step1: 'Ligue o app: ele usa a seção de contato da página.',
      step2: 'Escolha os campos e o texto do botão na seção.',
      step3: 'Os visitantes enviam a mensagem e você a recebe no painel.',
      settings: 'Ajustes do formulário',
      hint: 'Esta seção de contato mostra só o título. O formulário aparece quando o app Formulário de contato está ligado e usa esta seção.',
      hintOpen: 'Abrir o app Formulário de contato',
      notifyLabel: 'Avisar por e-mail quando chegar uma mensagem',
      notifyHint:
        'No máximo um aviso por dia, com a quantidade de mensagens novas e um link para o painel.',
      notSent:
        'Os visitantes já podem enviar mensagens pela página publicada. A lista das mensagens no painel ainda não está disponível.',
    },
    en: {
      name: 'Contact form',
      summary: 'Let visitors write to you from the page, with the fields you choose.',
      step1: 'Turn the app on: it uses the contact section of the page.',
      step2: 'Choose the fields and the button text in the section.',
      step3: 'Visitors send a message and you receive it in your panel.',
      settings: 'Form settings',
      hint: 'This contact section shows only its title. The form appears when the Contact form app is on and uses this section.',
      hintOpen: 'Open the Contact form app',
      notifyLabel: 'E-mail me when a message arrives',
      notifyHint:
        'At most one notice per day, with the number of new messages and a link to the panel.',
      notSent:
        'Visitors can already send messages from the published page. The message list in the panel is not available yet.',
    },
    es: {
      name: 'Formulario de contacto',
      summary: 'Deja que los visitantes te escriban desde la página, con los campos que elijas.',
      step1: 'Activa la app: usa la sección de contacto de la página.',
      step2: 'Elige los campos y el texto del botón en la sección.',
      step3: 'Los visitantes envían un mensaje y lo recibes en tu panel.',
      settings: 'Ajustes del formulario',
      hint: 'Esta sección de contacto muestra solo el título. El formulario aparece cuando la app Formulario de contacto está activada y usa esta sección.',
      hintOpen: 'Abrir la app Formulario de contacto',
      notifyLabel: 'Avisarme por correo cuando llegue un mensaje',
      notifyHint:
        'Como máximo un aviso al día, con el número de mensajes nuevos y un enlace al panel.',
      notSent:
        'Los visitantes ya pueden enviar mensajes desde la página publicada. La lista de mensajes en el panel aún no está disponible.',
    },
    fr: {
      name: 'Formulaire de contact',
      summary:
        'Laissez les visiteurs vous écrire depuis la page, avec les champs que vous choisissez.',
      step1: "Activez l'app : elle utilise la section de contact de la page.",
      step2: 'Choisissez les champs et le texte du bouton dans la section.',
      step3: 'Les visiteurs envoient un message et vous le recevez dans votre panneau.',
      settings: 'Réglages du formulaire',
      hint: "Cette section de contact n'affiche que son titre. Le formulaire apparaît quand l'app Formulaire de contact est activée et utilise cette section.",
      hintOpen: "Ouvrir l'app Formulaire de contact",
      notifyLabel: 'Me prévenir par e-mail quand un message arrive',
      notifyHint:
        'Au plus un avis par jour, avec le nombre de nouveaux messages et un lien vers le panneau.',
      notSent:
        'Les visiteurs peuvent déjà envoyer des messages depuis la page publiée. La liste des messages dans le panneau n’est pas encore disponible.',
    },
    de: {
      name: 'Kontaktformular',
      summary: 'Lassen Sie Besucher Ihnen über die Seite schreiben, mit den Feldern Ihrer Wahl.',
      step1: 'Schalten Sie die App ein: Sie nutzt den Kontaktbereich der Seite.',
      step2: 'Wählen Sie im Bereich die Felder und den Text der Schaltfläche.',
      step3: 'Besucher senden eine Nachricht und Sie erhalten sie in Ihrem Panel.',
      settings: 'Formulareinstellungen',
      hint: 'Dieser Kontaktbereich zeigt nur seinen Titel. Das Formular erscheint, wenn die App Kontaktformular eingeschaltet ist und diesen Bereich nutzt.',
      hintOpen: 'App Kontaktformular öffnen',
      notifyLabel: 'Per E-Mail benachrichtigen, wenn eine Nachricht eintrifft',
      notifyHint:
        'Höchstens eine Benachrichtigung pro Tag, mit der Zahl neuer Nachrichten und einem Link zum Panel.',
      notSent:
        'Besucher können über die veröffentlichte Seite bereits Nachrichten senden. Die Nachrichtenliste im Bereich ist noch nicht verfügbar.',
    },
    it: {
      name: 'Modulo di contatto',
      summary: 'Lascia che i visitatori ti scrivano dalla pagina, con i campi che scegli.',
      step1: "Attiva l'app: usa la sezione di contatto della pagina.",
      step2: 'Scegli i campi e il testo del pulsante nella sezione.',
      step3: 'I visitatori inviano un messaggio e tu lo ricevi nel pannello.',
      settings: 'Impostazioni del modulo',
      hint: "Questa sezione di contatto mostra solo il titolo. Il modulo compare quando l'app Modulo di contatto è attiva e usa questa sezione.",
      hintOpen: "Apri l'app Modulo di contatto",
      notifyLabel: 'Avvisami per e-mail quando arriva un messaggio',
      notifyHint:
        'Al massimo un avviso al giorno, con il numero di nuovi messaggi e un link al pannello.',
      notSent:
        'I visitatori possono già inviare messaggi dalla pagina pubblicata. L’elenco dei messaggi nel pannello non è ancora disponibile.',
    },
    nl: {
      name: 'Contactformulier',
      summary: 'Laat bezoekers je via de pagina schrijven, met de velden die je kiest.',
      step1: 'Zet de app aan: ze gebruikt de contactsectie van de pagina.',
      step2: 'Kies de velden en de knoptekst in de sectie.',
      step3: 'Bezoekers sturen een bericht en jij ontvangt het in je paneel.',
      settings: 'Formulierinstellingen',
      hint: 'Deze contactsectie toont alleen de titel. Het formulier verschijnt als de app Contactformulier aan staat en deze sectie gebruikt.',
      hintOpen: 'App Contactformulier openen',
      notifyLabel: 'Mail me als er een bericht binnenkomt',
      notifyHint:
        'Hooguit één melding per dag, met het aantal nieuwe berichten en een link naar het paneel.',
      notSent:
        'Bezoekers kunnen al berichten sturen via de gepubliceerde pagina. De berichtenlijst in het paneel is nog niet beschikbaar.',
    },
    pl: {
      name: 'Formularz kontaktowy',
      summary: 'Pozwól odwiedzającym pisać do Ciebie ze strony, w polach, które wybierzesz.',
      step1: 'Włącz aplikację: używa sekcji kontaktowej strony.',
      step2: 'Wybierz pola i tekst przycisku w sekcji.',
      step3: 'Odwiedzający wysyłają wiadomość, a Ty odbierasz ją w panelu.',
      settings: 'Ustawienia formularza',
      hint: 'Ta sekcja kontaktowa pokazuje tylko tytuł. Formularz pojawia się, gdy aplikacja Formularz kontaktowy jest włączona i używa tej sekcji.',
      hintOpen: 'Otwórz aplikację Formularz kontaktowy',
      notifyLabel: 'Powiadom mnie e-mailem o nowej wiadomości',
      notifyHint:
        'Najwyżej jedno powiadomienie dziennie, z liczbą nowych wiadomości i linkiem do panelu.',
      notSent:
        'Odwiedzający mogą już wysyłać wiadomości z opublikowanej strony. Lista wiadomości w panelu nie jest jeszcze dostępna.',
    },
    tr: {
      name: 'İletişim formu',
      summary: 'Ziyaretçilerin, seçtiğiniz alanlarla sayfadan size yazmasına izin verin.',
      step1: 'Uygulamayı açın: sayfanın iletişim bölümünü kullanır.',
      step2: 'Bölümde alanları ve düğme metnini seçin.',
      step3: 'Ziyaretçiler mesaj gönderir, siz de panelinizde alırsınız.',
      settings: 'Form ayarları',
      hint: 'Bu iletişim bölümü yalnızca başlığını gösterir. Form, İletişim formu uygulaması açıkken ve bu bölümü kullanırken görünür.',
      hintOpen: 'İletişim formu uygulamasını aç',
      notifyLabel: 'Mesaj geldiğinde bana e-posta gönder',
      notifyHint: 'Günde en fazla bir bildirim; yeni mesaj sayısını ve panele bir bağlantı içerir.',
      notSent:
        'Ziyaretçiler yayınlanan sayfadan şimdiden mesaj gönderebilir. Panelde mesaj listesi henüz kullanılamıyor.',
    },
    ja: {
      name: 'お問い合わせフォーム',
      summary: '選んだ項目で、訪問者がページからメッセージを送れるようにします。',
      step1: 'アプリをオンにします。ページのお問い合わせセクションを使います。',
      step2: 'セクションで項目とボタンの文言を選びます。',
      step3: '訪問者がメッセージを送ると、パネルで受け取れます。',
      settings: 'フォームの設定',
      hint: 'このお問い合わせセクションにはタイトルだけが表示されます。お問い合わせフォームのアプリをオンにしてこのセクションを使うと、フォームが表示されます。',
      hintOpen: 'お問い合わせフォームのアプリを開く',
      notifyLabel: 'メッセージが届いたらメールで知らせる',
      notifyHint: '通知は1日に最大1回で、新着メッセージの数とパネルへのリンクが入ります。',
      notSent:
        '訪問者は公開済みのページからすでにメッセージを送れます。パネルのメッセージ一覧はまだ利用できません。',
    },
    ko: {
      name: '문의 양식',
      summary: '선택한 항목으로 방문자가 페이지에서 메시지를 보낼 수 있게 합니다.',
      step1: '앱을 켜세요. 페이지의 문의 섹션을 사용합니다.',
      step2: '섹션에서 항목과 버튼 문구를 고르세요.',
      step3: '방문자가 메시지를 보내면 패널에서 받습니다.',
      settings: '양식 설정',
      hint: '이 문의 섹션에는 제목만 표시됩니다. 문의 양식 앱을 켜고 이 섹션을 사용하면 양식이 나타납니다.',
      hintOpen: '문의 양식 앱 열기',
      notifyLabel: '메시지가 오면 이메일로 알림',
      notifyHint: '하루 최대 한 번, 새 메시지 수와 패널 링크가 담깁니다.',
      notSent:
        '방문자는 이미 게시된 페이지에서 메시지를 보낼 수 있습니다. 패널의 메시지 목록은 아직 사용할 수 없습니다.',
    },
    'zh-Hans': {
      name: '联系表单',
      summary: '让访客通过页面给你留言，字段由你选择。',
      step1: '打开应用：它会使用页面的联系区块。',
      step2: '在区块中选择字段和按钮文字。',
      step3: '访客发送消息，你在面板中接收。',
      settings: '表单设置',
      hint: '此联系区块只显示标题。开启“联系表单”应用并使用此区块后，才会显示表单。',
      hintOpen: '打开“联系表单”应用',
      notifyLabel: '收到消息时通过邮件通知我',
      notifyHint: '每天最多一次通知，包含新消息数量和面板链接。',
      notSent: '访客现在已可以在已发布的页面上发送消息。面板中的消息列表暂时还不可用。',
    },
  },
});

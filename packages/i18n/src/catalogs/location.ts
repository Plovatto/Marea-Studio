import { defineCatalog } from '../catalog.ts';

export const location = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      hint: 'Esta seção de mapa mostra só o título. O endereço e o horário vêm do app Endereço e horário e aparecem na seção que o app usa.',
      hintOpen: 'Abrir o app Endereço e horário',
      name: 'Endereço e horário',
      summary:
        'Mostre onde você fica, o horário de atendimento e o telefone, com um botão para abrir o trajeto no Google Maps.',
      step1: 'Ligue o app: ele usa a seção de endereço da página.',
      step2: 'Preencha o endereço, o horário e o telefone.',
      step3: 'Os visitantes tocam no botão para ver como chegar.',
      settings: 'Ajustes do endereço',
      addressLabel: 'Endereço',
      addressHint: 'Até {max} caracteres. É usado no botão "Como chegar" e não é traduzido.',
      hoursLabel: 'Horário de atendimento',
      hoursHint:
        'Texto livre, até {max} caracteres e {lines} linhas. Exemplo: Seg a sex, 9h às 18h.',
      phoneLabel: 'Telefone',
      phoneHint:
        'Com DDD e, se quiser, o código do país ({min} a {max} números). Exemplo: (11) 91234-5678.',
      phoneInvalid:
        'Telefone inválido: use de {min} a {max} números, com no máximo parênteses, espaços, pontos e hifens.',
      textInvalid: 'Texto inválido (máximo de {max} caracteres).',
      hoursInvalid: 'Horário inválido (máximo de {max} caracteres e {lines} linhas).',
      empty: 'Sem endereço, horário nem telefone, a seção mostra só o título.',
      noAddress: 'Sem o endereço, o botão "Como chegar" não aparece.',
    },
    en: {
      hint: 'This map section shows only its title. The address and hours come from the Address and hours app and appear in the section the app uses.',
      hintOpen: 'Open the Address and hours app',
      name: 'Address and hours',
      summary:
        'Show where you are, your opening hours and your phone, with a button that opens directions in Google Maps.',
      step1: 'Turn the app on: it uses the address section of the page.',
      step2: 'Fill in the address, the hours and the phone.',
      step3: 'Visitors tap the button to see how to get there.',
      settings: 'Address settings',
      addressLabel: 'Address',
      addressHint:
        'Up to {max} characters. It is used for the "Get directions" button and is not translated.',
      hoursLabel: 'Opening hours',
      hoursHint:
        'Free text, up to {max} characters and {lines} lines. Example: Mon to Fri, 9am to 6pm.',
      phoneLabel: 'Phone',
      phoneHint:
        'With the area code and, if you like, the country code ({min} to {max} digits). Example: (555) 123-4567.',
      phoneInvalid:
        'Invalid phone: use {min} to {max} digits, with only parentheses, spaces, dots and hyphens besides.',
      textInvalid: 'Invalid text (maximum of {max} characters).',
      hoursInvalid: 'Invalid hours (maximum of {max} characters and {lines} lines).',
      empty: 'Without an address, hours or phone, the section shows only its title.',
      noAddress: 'Without the address, the "Get directions" button does not show.',
    },
    es: {
      hint: 'Esta sección de mapa muestra solo el título. La dirección y el horario vienen de la app Dirección y horario y aparecen en la sección que usa la app.',
      hintOpen: 'Abrir la app Dirección y horario',
      name: 'Dirección y horario',
      summary:
        'Muestra dónde estás, tu horario de atención y tu teléfono, con un botón que abre la ruta en Google Maps.',
      step1: 'Activa la app: usa la sección de dirección de la página.',
      step2: 'Completa la dirección, el horario y el teléfono.',
      step3: 'Los visitantes tocan el botón para ver cómo llegar.',
      settings: 'Ajustes de la dirección',
      addressLabel: 'Dirección',
      addressHint: 'Hasta {max} caracteres. Se usa en el botón "Cómo llegar" y no se traduce.',
      hoursLabel: 'Horario de atención',
      hoursHint:
        'Texto libre, hasta {max} caracteres y {lines} líneas. Ejemplo: Lun a vie, de 9 a 18 h.',
      phoneLabel: 'Teléfono',
      phoneHint:
        'Con el prefijo y, si quieres, el código del país ({min} a {max} dígitos). Ejemplo: 612 345 678.',
      phoneInvalid:
        'Teléfono no válido: usa de {min} a {max} dígitos, solo con paréntesis, espacios, puntos y guiones además.',
      textInvalid: 'Texto no válido (máximo de {max} caracteres).',
      hoursInvalid: 'Horario no válido (máximo de {max} caracteres y {lines} líneas).',
      empty: 'Sin dirección, horario ni teléfono, la sección muestra solo el título.',
      noAddress: 'Sin la dirección, el botón "Cómo llegar" no aparece.',
    },
    fr: {
      hint: 'Cette section de carte n’affiche que son titre. L’adresse et les horaires viennent de l’app Adresse et horaires et apparaissent dans la section qu’elle utilise.',
      hintOpen: 'Ouvrir l’app Adresse et horaires',
      name: 'Adresse et horaires',
      summary:
        'Montrez où vous êtes, vos horaires et votre téléphone, avec un bouton qui ouvre l’itinéraire dans Google Maps.',
      step1: 'Activez l’app : elle utilise la section adresse de la page.',
      step2: 'Renseignez l’adresse, les horaires et le téléphone.',
      step3: 'Les visiteurs touchent le bouton pour voir comment s’y rendre.',
      settings: 'Réglages de l’adresse',
      addressLabel: 'Adresse',
      addressHint:
        'Jusqu’à {max} caractères. Elle sert au bouton « Itinéraire » et n’est pas traduite.',
      hoursLabel: 'Horaires d’ouverture',
      hoursHint:
        'Texte libre, jusqu’à {max} caractères et {lines} lignes. Exemple : lun. au ven., 9 h à 18 h.',
      phoneLabel: 'Téléphone',
      phoneHint:
        'Avec l’indicatif et, si vous voulez, le code du pays ({min} à {max} chiffres). Exemple : 01 23 45 67 89.',
      phoneInvalid:
        'Téléphone invalide : utilisez de {min} à {max} chiffres, avec seulement parenthèses, espaces, points et tirets en plus.',
      textInvalid: 'Texte invalide (maximum {max} caractères).',
      hoursInvalid: 'Horaires invalides (maximum {max} caractères et {lines} lignes).',
      empty: 'Sans adresse, horaires ni téléphone, la section n’affiche que son titre.',
      noAddress: 'Sans l’adresse, le bouton « Itinéraire » n’apparaît pas.',
    },
    de: {
      hint: 'Dieser Karten-Abschnitt zeigt nur seinen Titel. Adresse und Öffnungszeiten kommen aus der App Adresse und Öffnungszeiten und erscheinen im Abschnitt, den die App nutzt.',
      hintOpen: 'App Adresse und Öffnungszeiten öffnen',
      name: 'Adresse und Öffnungszeiten',
      summary:
        'Zeigen Sie, wo Sie sind, Ihre Öffnungszeiten und Ihre Telefonnummer, mit einem Button, der die Route in Google Maps öffnet.',
      step1: 'Schalten Sie die App ein: Sie nutzt den Adressbereich der Seite.',
      step2: 'Tragen Sie Adresse, Öffnungszeiten und Telefonnummer ein.',
      step3: 'Besucher tippen auf den Button, um die Route zu sehen.',
      settings: 'Adresseinstellungen',
      addressLabel: 'Adresse',
      addressHint:
        'Bis zu {max} Zeichen. Sie wird für den Button „Route anzeigen“ genutzt und nicht übersetzt.',
      hoursLabel: 'Öffnungszeiten',
      hoursHint:
        'Freitext, bis zu {max} Zeichen und {lines} Zeilen. Beispiel: Mo bis Fr, 9 bis 18 Uhr.',
      phoneLabel: 'Telefon',
      phoneHint:
        'Mit Vorwahl und, wenn Sie möchten, Ländercode ({min} bis {max} Ziffern). Beispiel: 030 1234567.',
      phoneInvalid:
        'Ungültige Telefonnummer: Nutzen Sie {min} bis {max} Ziffern, dazu nur Klammern, Leerzeichen, Punkte und Bindestriche.',
      textInvalid: 'Ungültiger Text (höchstens {max} Zeichen).',
      hoursInvalid: 'Ungültige Öffnungszeiten (höchstens {max} Zeichen und {lines} Zeilen).',
      empty: 'Ohne Adresse, Öffnungszeiten und Telefonnummer zeigt der Bereich nur seinen Titel.',
      noAddress: 'Ohne die Adresse erscheint der Button „Route anzeigen“ nicht.',
    },
    it: {
      hint: 'Questa sezione mappa mostra solo il titolo. Indirizzo e orari arrivano dall’app Indirizzo e orari e compaiono nella sezione che l’app usa.',
      hintOpen: 'Apri l’app Indirizzo e orari',
      name: 'Indirizzo e orari',
      summary:
        'Mostra dove sei, i tuoi orari e il telefono, con un pulsante che apre le indicazioni su Google Maps.',
      step1: 'Attiva l’app: usa la sezione indirizzo della pagina.',
      step2: 'Compila indirizzo, orari e telefono.',
      step3: 'I visitatori toccano il pulsante per vedere come arrivare.',
      settings: 'Impostazioni dell’indirizzo',
      addressLabel: 'Indirizzo',
      addressHint:
        'Fino a {max} caratteri. Serve al pulsante “Indicazioni stradali” e non viene tradotto.',
      hoursLabel: 'Orari di apertura',
      hoursHint: 'Testo libero, fino a {max} caratteri e {lines} righe. Esempio: lun-ven, 9-18.',
      phoneLabel: 'Telefono',
      phoneHint:
        'Con il prefisso e, se vuoi, il codice del paese ({min} a {max} cifre). Esempio: 06 1234 5678.',
      phoneInvalid:
        'Telefono non valido: usa da {min} a {max} cifre, con in più solo parentesi, spazi, punti e trattini.',
      textInvalid: 'Testo non valido (massimo {max} caratteri).',
      hoursInvalid: 'Orari non validi (massimo {max} caratteri e {lines} righe).',
      empty: 'Senza indirizzo, orari né telefono, la sezione mostra solo il titolo.',
      noAddress: 'Senza l’indirizzo, il pulsante “Indicazioni stradali” non compare.',
    },
    nl: {
      hint: 'Deze kaartsectie toont alleen de titel. Het adres en de openingstijden komen uit de app Adres en openingstijden en verschijnen in de sectie die de app gebruikt.',
      hintOpen: 'App Adres en openingstijden openen',
      name: 'Adres en openingstijden',
      summary:
        'Laat zien waar je zit, je openingstijden en je telefoonnummer, met een knop die de route in Google Maps opent.',
      step1: 'Zet de app aan: ze gebruikt de adressectie van de pagina.',
      step2: 'Vul het adres, de openingstijden en het telefoonnummer in.',
      step3: 'Bezoekers tikken op de knop om te zien hoe ze er komen.',
      settings: 'Adresinstellingen',
      addressLabel: 'Adres',
      addressHint:
        'Maximaal {max} tekens. Het wordt gebruikt voor de knop “Route” en wordt niet vertaald.',
      hoursLabel: 'Openingstijden',
      hoursHint:
        'Vrije tekst, maximaal {max} tekens en {lines} regels. Voorbeeld: ma t/m vr, 9 tot 18 uur.',
      phoneLabel: 'Telefoon',
      phoneHint:
        'Met netnummer en, als je wilt, landcode ({min} tot {max} cijfers). Voorbeeld: 020 123 4567.',
      phoneInvalid:
        'Ongeldig telefoonnummer: gebruik {min} tot {max} cijfers, met daarnaast alleen haakjes, spaties, punten en streepjes.',
      textInvalid: 'Ongeldige tekst (maximaal {max} tekens).',
      hoursInvalid: 'Ongeldige openingstijden (maximaal {max} tekens en {lines} regels).',
      empty: 'Zonder adres, openingstijden of telefoonnummer toont de sectie alleen haar titel.',
      noAddress: 'Zonder het adres verschijnt de knop “Route” niet.',
    },
    pl: {
      hint: 'Ta sekcja mapy pokazuje tylko tytuł. Adres i godziny pochodzą z aplikacji Adres i godziny i pojawiają się w sekcji, której aplikacja używa.',
      hintOpen: 'Otwórz aplikację Adres i godziny',
      name: 'Adres i godziny',
      summary:
        'Pokaż, gdzie jesteś, godziny otwarcia i telefon, z przyciskiem otwierającym trasę w Mapach Google.',
      step1: 'Włącz aplikację: korzysta z sekcji adresu na stronie.',
      step2: 'Uzupełnij adres, godziny i telefon.',
      step3: 'Odwiedzający dotykają przycisku, aby zobaczyć dojazd.',
      settings: 'Ustawienia adresu',
      addressLabel: 'Adres',
      addressHint: 'Do {max} znaków. Służy do przycisku „Wyznacz trasę” i nie jest tłumaczony.',
      hoursLabel: 'Godziny otwarcia',
      hoursHint:
        'Dowolny tekst, do {max} znaków i {lines} wierszy. Przykład: pon.–pt., 9:00–18:00.',
      phoneLabel: 'Telefon',
      phoneHint:
        'Z numerem kierunkowym i, jeśli chcesz, kodem kraju (od {min} do {max} cyfr). Przykład: 22 123 45 67.',
      phoneInvalid:
        'Nieprawidłowy telefon: użyj od {min} do {max} cyfr, a oprócz nich tylko nawiasów, spacji, kropek i myślników.',
      textInvalid: 'Nieprawidłowy tekst (maksymalnie {max} znaków).',
      hoursInvalid: 'Nieprawidłowe godziny (maksymalnie {max} znaków i {lines} wierszy).',
      empty: 'Bez adresu, godzin i telefonu sekcja pokazuje tylko tytuł.',
      noAddress: 'Bez adresu przycisk „Wyznacz trasę” się nie pojawia.',
    },
    tr: {
      hint: 'Bu harita bölümü yalnızca başlığını gösterir. Adres ve saatler Adres ve saatler uygulamasından gelir ve uygulamanın kullandığı bölümde görünür.',
      hintOpen: 'Adres ve saatler uygulamasını aç',
      name: 'Adres ve saatler',
      summary:
        'Nerede olduğunuzu, çalışma saatlerinizi ve telefonunuzu, Google Haritalar’da yol tarifini açan bir düğmeyle gösterin.',
      step1: 'Uygulamayı açın: sayfadaki adres bölümünü kullanır.',
      step2: 'Adresi, saatleri ve telefonu doldurun.',
      step3: 'Ziyaretçiler nasıl gidileceğini görmek için düğmeye dokunur.',
      settings: 'Adres ayarları',
      addressLabel: 'Adres',
      addressHint: 'En fazla {max} karakter. “Yol tarifi al” düğmesi için kullanılır ve çevrilmez.',
      hoursLabel: 'Çalışma saatleri',
      hoursHint:
        'Serbest metin, en fazla {max} karakter ve {lines} satır. Örnek: Pzt-Cum, 09.00-18.00.',
      phoneLabel: 'Telefon',
      phoneHint:
        'Alan koduyla ve isterseniz ülke koduyla ({min} ile {max} rakam arası). Örnek: 0212 123 45 67.',
      phoneInvalid:
        'Geçersiz telefon: {min} ile {max} arasında rakam kullanın; bunun dışında yalnızca parantez, boşluk, nokta ve tire olabilir.',
      textInvalid: 'Geçersiz metin (en fazla {max} karakter).',
      hoursInvalid: 'Geçersiz saatler (en fazla {max} karakter ve {lines} satır).',
      empty: 'Adres, saat ve telefon yoksa bölüm yalnızca başlığını gösterir.',
      noAddress: 'Adres olmadan “Yol tarifi al” düğmesi görünmez.',
    },
    ja: {
      hint: 'この地図セクションにはタイトルだけが表示されます。住所と営業時間は「住所と営業時間」アプリから取得され、アプリが使うセクションに表示されます。',
      hintOpen: '「住所と営業時間」アプリを開く',
      name: '住所と営業時間',
      summary: '所在地、営業時間、電話番号を表示し、Google マップで道順を開くボタンを付けます。',
      step1: 'アプリをオンにします。ページの住所セクションを使います。',
      step2: '住所、営業時間、電話番号を入力します。',
      step3: '訪問者はボタンをタップして行き方を確認できます。',
      settings: '住所の設定',
      addressLabel: '住所',
      addressHint: '{max}文字まで。「道順を見る」ボタンに使われ、翻訳されません。',
      hoursLabel: '営業時間',
      hoursHint: '自由入力、{max}文字・{lines}行まで。例：月〜金 9:00〜18:00',
      phoneLabel: '電話番号',
      phoneHint: '市外局番付きで、必要なら国番号も（{min}〜{max}桁）。例：03-1234-5678',
      phoneInvalid:
        '電話番号が正しくありません。{min}〜{max}桁の数字を使い、そのほかは丸かっこ、スペース、ピリオド、ハイフンのみ使えます。',
      textInvalid: 'テキストが正しくありません（最大{max}文字）。',
      hoursInvalid: '営業時間が正しくありません（最大{max}文字・{lines}行）。',
      empty: '住所、営業時間、電話番号がどれもないと、セクションにはタイトルだけが表示されます。',
      noAddress: '住所がないと、「道順を見る」ボタンは表示されません。',
    },
    ko: {
      hint: '이 지도 섹션에는 제목만 표시됩니다. 주소와 영업시간은 “주소와 영업시간” 앱에서 가져오며 앱이 사용하는 섹션에 나타납니다.',
      hintOpen: '“주소와 영업시간” 앱 열기',
      name: '주소와 영업시간',
      summary:
        '위치, 영업시간, 전화번호를 보여 주고 Google 지도에서 길찾기를 여는 버튼을 제공합니다.',
      step1: '앱을 켜세요. 페이지의 주소 섹션을 사용합니다.',
      step2: '주소, 영업시간, 전화번호를 입력하세요.',
      step3: '방문자는 버튼을 눌러 오시는 길을 확인합니다.',
      settings: '주소 설정',
      addressLabel: '주소',
      addressHint: '최대 {max}자. “길찾기” 버튼에 사용되며 번역되지 않습니다.',
      hoursLabel: '영업시간',
      hoursHint: '자유 입력, 최대 {max}자와 {lines}줄. 예: 월~금 9시~18시',
      phoneLabel: '전화번호',
      phoneHint: '지역번호와 필요하면 국가번호 포함 ({min}~{max}자리). 예: 02-1234-5678',
      phoneInvalid:
        '전화번호가 올바르지 않습니다. 숫자 {min}~{max}자리를 쓰고, 그 외에는 괄호, 공백, 마침표, 하이픈만 쓸 수 있습니다.',
      textInvalid: '올바르지 않은 텍스트입니다(최대 {max}자).',
      hoursInvalid: '올바르지 않은 영업시간입니다(최대 {max}자, {lines}줄).',
      empty: '주소, 영업시간, 전화번호가 없으면 섹션에는 제목만 표시됩니다.',
      noAddress: '주소가 없으면 “길찾기” 버튼이 표시되지 않습니다.',
    },
    'zh-Hans': {
      hint: '此地图版块只显示标题。地址和营业时间来自“地址和营业时间”应用，并显示在该应用所用的版块中。',
      hintOpen: '打开“地址和营业时间”应用',
      name: '地址和营业时间',
      summary: '展示您的位置、营业时间和电话，并提供在谷歌地图中打开路线的按钮。',
      step1: '打开应用：它会使用页面中的地址区块。',
      step2: '填写地址、营业时间和电话。',
      step3: '访客点按按钮即可查看如何前往。',
      settings: '地址设置',
      addressLabel: '地址',
      addressHint: '最多 {max} 个字符。用于“导航”按钮，不会被翻译。',
      hoursLabel: '营业时间',
      hoursHint: '自由文本，最多 {max} 个字符、{lines} 行。示例：周一至周五 9:00–18:00。',
      phoneLabel: '电话',
      phoneHint: '含区号，也可加国家代码（{min} 到 {max} 位数字）。示例：010 1234 5678。',
      phoneInvalid: '电话无效：请使用 {min} 到 {max} 位数字，此外只能有括号、空格、句点和连字符。',
      textInvalid: '文本无效（最多 {max} 个字符）。',
      hoursInvalid: '营业时间无效（最多 {max} 个字符、{lines} 行）。',
      empty: '没有地址、营业时间和电话时，该区块只显示标题。',
      noAddress: '没有地址时，不会显示“导航”按钮。',
    },
  },
});

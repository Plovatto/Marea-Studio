import { defineCatalog } from '../catalog.ts';

export const coupon = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      name: 'Cupom de desconto',
      summary:
        'Uma janela com um código de desconto, que aparece uma vez para cada pessoa que visita o site.',
      step1: 'Ligue o app.',
      step2: 'Escolha o desconto e escreva o código.',
      step3: 'Escolha quando a janela aparece.',
      settings: 'Ajustes do cupom',
      percentLabel: 'Desconto',
      codeLabel: 'Código do cupom',
      codeHint:
        'De {min} a {max} caracteres: letras sem acento, números e hífen. As letras viram maiúsculas.',
      codeInvalid:
        'Código inválido: use de {min} a {max} letras sem acento, números ou hífen, sem começar nem terminar com hífen.',
      noCode: 'Sem o código, o cupom não aparece no site.',
      triggerLabel: 'Quando aparece',
      triggerDelay: 'Depois de {seconds} segundos',
      triggerExit: 'Ao sair da página',
      triggerScroll: 'No meio da página',
      triggerHint:
        'Ao sair da página vale para o mouse saindo pelo topo; no celular, aparece quando a pessoa rola até o meio da página (ou depois de {seconds} segundos, se a página não rola). Cada pessoa vê o cupom uma vez; se você mudar o desconto, o código ou o momento, ele volta a aparecer.',
      displayOnly:
        'O cupom só mostra o código: nada aplica o desconto sozinho. Você aplica o desconto na hora do pagamento.',
    },
    en: {
      name: 'Discount coupon',
      summary: 'A pop-up with a discount code, shown once to each person who visits the site.',
      step1: 'Turn the app on.',
      step2: 'Pick the discount and type the code.',
      step3: 'Choose when the pop-up appears.',
      settings: 'Coupon settings',
      percentLabel: 'Discount',
      codeLabel: 'Coupon code',
      codeHint:
        '{min} to {max} characters: letters without accents, numbers and hyphens. Letters become capitals.',
      codeInvalid:
        'Invalid code: use {min} to {max} letters without accents, numbers or hyphens, and do not start or end with a hyphen.',
      noCode: 'Without the code, the coupon does not show on the site.',
      triggerLabel: 'When it appears',
      triggerDelay: 'After {seconds} seconds',
      triggerExit: 'When leaving the page',
      triggerScroll: 'Halfway down the page',
      triggerHint:
        'Leaving the page works when the mouse leaves through the top; on a phone it appears when the visitor scrolls halfway down (or after {seconds} seconds if the page does not scroll). Each person sees the coupon once; if you change the discount, the code or the moment, it shows again.',
      displayOnly:
        'The coupon only shows the code: nothing applies the discount by itself. You apply the discount when the customer pays.',
    },
    es: {
      name: 'Cupón de descuento',
      summary:
        'Una ventana con un código de descuento, que aparece una vez a cada persona que visita el sitio.',
      step1: 'Activa la app.',
      step2: 'Elige el descuento y escribe el código.',
      step3: 'Elige cuándo aparece la ventana.',
      settings: 'Ajustes del cupón',
      percentLabel: 'Descuento',
      codeLabel: 'Código del cupón',
      codeHint:
        'De {min} a {max} caracteres: letras sin tildes, números y guiones. Las letras pasan a mayúsculas.',
      codeInvalid:
        'Código no válido: usa de {min} a {max} letras sin tildes, números o guiones, sin empezar ni terminar con guion.',
      noCode: 'Sin el código, el cupón no aparece en el sitio.',
      triggerLabel: 'Cuándo aparece',
      triggerDelay: 'Después de {seconds} segundos',
      triggerExit: 'Al salir de la página',
      triggerScroll: 'A mitad de la página',
      triggerHint:
        'Al salir de la página vale cuando el ratón sale por arriba; en el móvil aparece al bajar hasta la mitad de la página (o después de {seconds} segundos si la página no se desplaza). Cada persona ve el cupón una vez; si cambias el descuento, el código o el momento, vuelve a aparecer.',
      displayOnly:
        'El cupón solo muestra el código: nada aplica el descuento por sí solo. Tú aplicas el descuento al cobrar.',
    },
    fr: {
      name: 'Coupon de réduction',
      summary:
        'Une fenêtre avec un code de réduction, affichée une seule fois à chaque personne qui visite le site.',
      step1: 'Activez l’app.',
      step2: 'Choisissez la réduction et saisissez le code.',
      step3: 'Choisissez quand la fenêtre apparaît.',
      settings: 'Réglages du coupon',
      percentLabel: 'Réduction',
      codeLabel: 'Code du coupon',
      codeHint:
        'De {min} à {max} caractères : lettres sans accent, chiffres et tirets. Les lettres passent en majuscules.',
      codeInvalid:
        'Code invalide : utilisez de {min} à {max} lettres sans accent, chiffres ou tirets, sans commencer ni finir par un tiret.',
      noCode: 'Sans le code, le coupon n’apparaît pas sur le site.',
      triggerLabel: 'Quand il apparaît',
      triggerDelay: 'Après {seconds} secondes',
      triggerExit: 'En quittant la page',
      triggerScroll: 'À mi-page',
      triggerHint:
        'En quittant la page vaut pour la souris qui sort par le haut ; sur mobile, il apparaît quand la personne fait défiler jusqu’à mi-page (ou après {seconds} secondes si la page ne défile pas). Chaque personne voit le coupon une fois ; si vous changez la réduction, le code ou le moment, il réapparaît.',
      displayOnly:
        'Le coupon affiche seulement le code : rien n’applique la réduction tout seul. Vous appliquez la réduction au moment du paiement.',
    },
    de: {
      name: 'Rabattgutschein',
      summary:
        'Ein Fenster mit einem Rabattcode, das jeder Person, die die Website besucht, einmal angezeigt wird.',
      step1: 'Schalten Sie die App ein.',
      step2: 'Wählen Sie den Rabatt und geben Sie den Code ein.',
      step3: 'Wählen Sie, wann das Fenster erscheint.',
      settings: 'Gutschein-Einstellungen',
      percentLabel: 'Rabatt',
      codeLabel: 'Gutscheincode',
      codeHint:
        '{min} bis {max} Zeichen: Buchstaben ohne Akzente, Ziffern und Bindestriche. Buchstaben werden zu Großbuchstaben.',
      codeInvalid:
        'Ungültiger Code: Verwenden Sie {min} bis {max} Buchstaben ohne Akzente, Ziffern oder Bindestriche, ohne Bindestrich am Anfang oder Ende.',
      noCode: 'Ohne den Code erscheint der Gutschein nicht auf der Website.',
      triggerLabel: 'Wann er erscheint',
      triggerDelay: 'Nach {seconds} Sekunden',
      triggerExit: 'Beim Verlassen der Seite',
      triggerScroll: 'Auf halber Seite',
      triggerHint:
        'Beim Verlassen der Seite gilt, wenn die Maus oben hinausfährt; auf dem Handy erscheint er, sobald bis zur Seitenmitte gescrollt wird (oder nach {seconds} Sekunden, wenn die Seite nicht scrollt). Jede Person sieht den Gutschein einmal; ändern Sie Rabatt, Code oder Zeitpunkt, erscheint er erneut.',
      displayOnly:
        'Der Gutschein zeigt nur den Code: nichts wendet den Rabatt automatisch an. Sie gewähren den Rabatt beim Bezahlen.',
    },
    it: {
      name: 'Coupon sconto',
      summary:
        'Una finestra con un codice sconto, mostrata una sola volta a ogni persona che visita il sito.',
      step1: 'Attiva l’app.',
      step2: 'Scegli lo sconto e scrivi il codice.',
      step3: 'Scegli quando compare la finestra.',
      settings: 'Impostazioni del coupon',
      percentLabel: 'Sconto',
      codeLabel: 'Codice del coupon',
      codeHint:
        'Da {min} a {max} caratteri: lettere senza accenti, numeri e trattini. Le lettere diventano maiuscole.',
      codeInvalid:
        'Codice non valido: usa da {min} a {max} lettere senza accenti, numeri o trattini, senza iniziare né finire con un trattino.',
      noCode: 'Senza il codice, il coupon non compare sul sito.',
      triggerLabel: 'Quando compare',
      triggerDelay: 'Dopo {seconds} secondi',
      triggerExit: 'Quando si lascia la pagina',
      triggerScroll: 'A metà pagina',
      triggerHint:
        'Lasciando la pagina vale quando il mouse esce dall’alto; sul telefono compare quando si scorre fino a metà pagina (o dopo {seconds} secondi se la pagina non scorre). Ogni persona vede il coupon una volta; se cambi sconto, codice o momento, compare di nuovo.',
      displayOnly:
        'Il coupon mostra solo il codice: niente applica lo sconto da solo. Lo sconto lo applichi tu al momento del pagamento.',
    },
    nl: {
      name: 'Kortingsbon',
      summary:
        'Een venster met een kortingscode, dat één keer wordt getoond aan iedereen die de site bezoekt.',
      step1: 'Zet de app aan.',
      step2: 'Kies de korting en typ de code.',
      step3: 'Kies wanneer het venster verschijnt.',
      settings: 'Instellingen van de kortingsbon',
      percentLabel: 'Korting',
      codeLabel: 'Kortingscode',
      codeHint:
        '{min} tot {max} tekens: letters zonder accenten, cijfers en streepjes. Letters worden hoofdletters.',
      codeInvalid:
        'Ongeldige code: gebruik {min} tot {max} letters zonder accenten, cijfers of streepjes, zonder streepje aan het begin of einde.',
      noCode: 'Zonder de code verschijnt de kortingsbon niet op de site.',
      triggerLabel: 'Wanneer hij verschijnt',
      triggerDelay: 'Na {seconds} seconden',
      triggerExit: 'Bij het verlaten van de pagina',
      triggerScroll: 'Halverwege de pagina',
      triggerHint:
        'Bij het verlaten van de pagina geldt als de muis aan de bovenkant naar buiten gaat; op een telefoon verschijnt hij zodra tot halverwege de pagina is gescrold (of na {seconds} seconden als de pagina niet scrolt). Iedereen ziet de kortingsbon één keer; verander je de korting, de code of het moment, dan verschijnt hij opnieuw.',
      displayOnly:
        'De kortingsbon toont alleen de code: niets past de korting vanzelf toe. Jij past de korting toe bij het betalen.',
    },
    pl: {
      name: 'Kupon rabatowy',
      summary: 'Okno z kodem rabatowym, pokazywane raz każdej osobie odwiedzającej stronę.',
      step1: 'Włącz aplikację.',
      step2: 'Wybierz rabat i wpisz kod.',
      step3: 'Wybierz, kiedy okno się pojawia.',
      settings: 'Ustawienia kuponu',
      percentLabel: 'Rabat',
      codeLabel: 'Kod kuponu',
      codeHint:
        'Od {min} do {max} znaków: litery bez znaków diakrytycznych, cyfry i myślniki. Litery zamieniają się w wielkie.',
      codeInvalid:
        'Nieprawidłowy kod: użyj od {min} do {max} liter bez znaków diakrytycznych, cyfr lub myślników, bez myślnika na początku i na końcu.',
      noCode: 'Bez kodu kupon nie pojawia się na stronie.',
      triggerLabel: 'Kiedy się pojawia',
      triggerDelay: 'Po {seconds} sekundach',
      triggerExit: 'Przy opuszczaniu strony',
      triggerScroll: 'W połowie strony',
      triggerHint:
        'Opuszczenie strony działa, gdy mysz wyjeżdża górą; na telefonie kupon pojawia się po przewinięciu do połowy strony (lub po {seconds} sekundach, jeśli strona się nie przewija). Każda osoba widzi kupon raz; jeśli zmienisz rabat, kod lub moment, pojawi się ponownie.',
      displayOnly:
        'Kupon tylko pokazuje kod: nic nie naliczy rabatu samo. Rabat naliczasz Ty przy płatności.',
    },
    tr: {
      name: 'İndirim kuponu',
      summary:
        'Siteyi ziyaret eden her kişiye bir kez gösterilen, indirim kodu içeren bir pencere.',
      step1: 'Uygulamayı açın.',
      step2: 'İndirimi seçin ve kodu yazın.',
      step3: 'Pencerenin ne zaman görüneceğini seçin.',
      settings: 'Kupon ayarları',
      percentLabel: 'İndirim',
      codeLabel: 'Kupon kodu',
      codeHint:
        '{min} ile {max} karakter arası: aksansız harfler, rakamlar ve tire. Harfler büyük harfe dönüşür.',
      codeInvalid:
        'Geçersiz kod: {min} ile {max} arası aksansız harf, rakam veya tire kullanın; tire ile başlamasın ve bitmesin.',
      noCode: 'Kod olmadan kupon sitede görünmez.',
      triggerLabel: 'Ne zaman görünür',
      triggerDelay: '{seconds} saniye sonra',
      triggerExit: 'Sayfadan çıkarken',
      triggerScroll: 'Sayfanın ortasında',
      triggerHint:
        'Sayfadan çıkarken, fare üstten çıktığında geçerlidir; telefonda sayfanın ortasına kadar kaydırınca görünür (sayfa kaymıyorsa {seconds} saniye sonra). Her kişi kuponu bir kez görür; indirimi, kodu veya zamanı değiştirirseniz yeniden görünür.',
      displayOnly:
        'Kupon yalnızca kodu gösterir: hiçbir şey indirimi kendiliğinden uygulamaz. İndirimi ödeme sırasında siz uygularsınız.',
    },
    ja: {
      name: '割引クーポン',
      summary: 'サイトを訪れた人に一度だけ表示される、割引コード入りのウィンドウです。',
      step1: 'アプリをオンにします。',
      step2: '割引率を選び、コードを入力します。',
      step3: 'ウィンドウを表示するタイミングを選びます。',
      settings: 'クーポンの設定',
      percentLabel: '割引',
      codeLabel: 'クーポンコード',
      codeHint:
        '{min}〜{max}文字：アクセント記号のない英字、数字、ハイフン。英字は大文字になります。',
      codeInvalid:
        'コードが正しくありません。アクセント記号のない英字、数字、ハイフンを{min}〜{max}文字で入力してください。ハイフンで始めたり終えたりはできません。',
      noCode: 'コードがないと、クーポンはサイトに表示されません。',
      triggerLabel: '表示するタイミング',
      triggerDelay: '{seconds}秒後',
      triggerExit: 'ページを離れるとき',
      triggerScroll: 'ページの中ほど',
      triggerHint:
        '「ページを離れるとき」は、マウスが上から出たときに働きます。スマートフォンではページの中ほどまでスクロールすると表示されます（ページがスクロールしない場合は{seconds}秒後）。クーポンは一人につき一度だけ表示され、割引率・コード・タイミングを変えると再び表示されます。',
      displayOnly:
        'クーポンはコードを表示するだけで、割引が自動で適用されることはありません。割引はお支払いの際にご自身で適用してください。',
    },
    ko: {
      name: '할인 쿠폰',
      summary: '사이트를 방문한 사람에게 한 번만 보여 주는 할인 코드 창입니다.',
      step1: '앱을 켭니다.',
      step2: '할인율을 고르고 코드를 입력합니다.',
      step3: '창이 나타나는 시점을 고릅니다.',
      settings: '쿠폰 설정',
      percentLabel: '할인',
      codeLabel: '쿠폰 코드',
      codeHint: '{min}~{max}자: 악센트 없는 영문자, 숫자, 하이픈. 영문자는 대문자가 됩니다.',
      codeInvalid:
        '코드가 올바르지 않습니다. 악센트 없는 영문자, 숫자, 하이픈을 {min}~{max}자로 입력하고, 하이픈으로 시작하거나 끝내지 마세요.',
      noCode: '코드가 없으면 쿠폰이 사이트에 나타나지 않습니다.',
      triggerLabel: '나타나는 시점',
      triggerDelay: '{seconds}초 후',
      triggerExit: '페이지를 떠날 때',
      triggerScroll: '페이지 중간',
      triggerHint:
        '페이지를 떠날 때는 마우스가 위쪽으로 나갈 때 작동하며, 휴대폰에서는 페이지 중간까지 스크롤하면 나타납니다(페이지가 스크롤되지 않으면 {seconds}초 후). 쿠폰은 한 사람에게 한 번만 보이고, 할인율·코드·시점을 바꾸면 다시 나타납니다.',
      displayOnly:
        '쿠폰은 코드만 보여 줄 뿐, 할인이 자동으로 적용되지 않습니다. 할인은 결제할 때 직접 적용하세요.',
    },
    'zh-Hans': {
      name: '优惠券',
      summary: '带有优惠码的弹窗，对每位访问网站的人只显示一次。',
      step1: '打开应用。',
      step2: '选择折扣并输入优惠码。',
      step3: '选择弹窗出现的时机。',
      settings: '优惠券设置',
      percentLabel: '折扣',
      codeLabel: '优惠码',
      codeHint: '{min} 到 {max} 个字符：不带重音的字母、数字和连字符。字母会变成大写。',
      codeInvalid:
        '优惠码无效：请使用 {min} 到 {max} 个不带重音的字母、数字或连字符，且不能以连字符开头或结尾。',
      noCode: '没有优惠码，优惠券不会显示在网站上。',
      triggerLabel: '出现时机',
      triggerDelay: '{seconds} 秒后',
      triggerExit: '离开页面时',
      triggerScroll: '页面中部',
      triggerHint:
        '“离开页面时”在鼠标从顶部移出时生效；在手机上，滚动到页面中部时出现（如果页面不能滚动，则在 {seconds} 秒后出现）。每个人只会看到一次优惠券；如果您更改折扣、优惠码或时机，它会再次出现。',
      displayOnly: '优惠券只显示优惠码，不会自动应用折扣。折扣由您在顾客付款时应用。',
    },
  },
});

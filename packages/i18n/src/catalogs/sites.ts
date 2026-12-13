import { defineCatalog } from '../catalog.ts';

export const sites = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      'notFound.title': 'Site não encontrado',
      'notFound.body': 'Confira o endereço. Este site pode ainda não ter sido publicado.',
      'error.title': 'Não foi possível abrir o site',
      'error.body': 'Tente de novo em alguns minutos.',
      noscript: 'Ative o JavaScript para ver este site.',
    },
    en: {
      'notFound.title': 'Site not found',
      'notFound.body': 'Check the address. This site may not be published yet.',
      'error.title': 'The site could not be opened',
      'error.body': 'Try again in a few minutes.',
      noscript: 'Turn on JavaScript to see this site.',
    },
    es: {
      'notFound.title': 'Sitio no encontrado',
      'notFound.body': 'Revisa la dirección. Puede que este sitio aún no esté publicado.',
      'error.title': 'No se pudo abrir el sitio',
      'error.body': 'Inténtalo de nuevo en unos minutos.',
      noscript: 'Activa JavaScript para ver este sitio.',
    },
    fr: {
      'notFound.title': 'Site introuvable',
      'notFound.body': 'Vérifiez l’adresse. Ce site n’est peut-être pas encore publié.',
      'error.title': 'Impossible d’ouvrir le site',
      'error.body': 'Réessayez dans quelques minutes.',
      noscript: 'Activez JavaScript pour voir ce site.',
    },
    de: {
      'notFound.title': 'Website nicht gefunden',
      'notFound.body': 'Prüfe die Adresse. Vielleicht ist diese Website noch nicht veröffentlicht.',
      'error.title': 'Die Website konnte nicht geöffnet werden',
      'error.body': 'Versuche es in ein paar Minuten erneut.',
      noscript: 'Aktiviere JavaScript, um diese Website zu sehen.',
    },
    it: {
      'notFound.title': 'Sito non trovato',
      'notFound.body': 'Controlla l’indirizzo. Questo sito potrebbe non essere ancora pubblicato.',
      'error.title': 'Impossibile aprire il sito',
      'error.body': 'Riprova tra qualche minuto.',
      noscript: 'Attiva JavaScript per vedere questo sito.',
    },
    nl: {
      'notFound.title': 'Site niet gevonden',
      'notFound.body': 'Controleer het adres. Misschien is deze site nog niet gepubliceerd.',
      'error.title': 'De site kon niet worden geopend',
      'error.body': 'Probeer het over een paar minuten opnieuw.',
      noscript: 'Zet JavaScript aan om deze site te zien.',
    },
    pl: {
      'notFound.title': 'Nie znaleziono strony',
      'notFound.body': 'Sprawdź adres. Ta strona może nie być jeszcze opublikowana.',
      'error.title': 'Nie udało się otworzyć strony',
      'error.body': 'Spróbuj ponownie za kilka minut.',
      noscript: 'Włącz JavaScript, aby zobaczyć tę stronę.',
    },
    tr: {
      'notFound.title': 'Site bulunamadı',
      'notFound.body': 'Adresi kontrol edin. Bu site henüz yayımlanmamış olabilir.',
      'error.title': 'Site açılamadı',
      'error.body': 'Birkaç dakika sonra tekrar deneyin.',
      noscript: 'Bu siteyi görmek için JavaScript’i açın.',
    },
    ja: {
      'notFound.title': 'サイトが見つかりません',
      'notFound.body':
        'アドレスを確認してください。このサイトはまだ公開されていない可能性があります。',
      'error.title': 'サイトを開けませんでした',
      'error.body': '数分後にもう一度お試しください。',
      noscript: 'このサイトを表示するには JavaScript を有効にしてください。',
    },
    ko: {
      'notFound.title': '사이트를 찾을 수 없습니다',
      'notFound.body': '주소를 확인해 주세요. 아직 게시되지 않은 사이트일 수 있습니다.',
      'error.title': '사이트를 열 수 없습니다',
      'error.body': '몇 분 후에 다시 시도해 주세요.',
      noscript: '이 사이트를 보려면 JavaScript를 켜 주세요.',
    },
    'zh-Hans': {
      'notFound.title': '找不到网站',
      'notFound.body': '请检查网址。该网站可能尚未发布。',
      'error.title': '无法打开网站',
      'error.body': '请几分钟后再试。',
      noscript: '请启用 JavaScript 以查看此网站。',
    },
  },
});

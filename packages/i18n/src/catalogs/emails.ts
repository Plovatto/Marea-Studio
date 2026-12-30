import { defineCatalog } from '../catalog.ts';

export const emails = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      loginCodeSubject: 'Seu código de acesso ao Marea Studio',
      loginCodeText:
        'Seu código é {code}. Ele vale por 5 minutos. Se você não pediu, ignore este e-mail.',
      invitationSubject: '{inviter} convidou você para o painel de {site}',
      invitationText:
        '{inviter} convidou você para o painel de {site}, como {role}. Abra {url} e entre com este e-mail. O convite vale por 7 dias. Se você não esperava, ignore este e-mail.',
      roleEquipe: 'equipe',
      roleFinanceiro: 'financeiro',
      invitationUnknownInviter: 'Alguém',
      noticeSubject: 'Novas mensagens em {site}',
      noticeText:
        'Mensagens novas no formulário de contato de {site}: {count}. Abra {url} para ler. Você recebe no máximo um aviso por dia.',
    },
    en: {
      loginCodeSubject: 'Your Marea Studio sign-in code',
      loginCodeText:
        'Your code is {code}. It is valid for 5 minutes. If you did not ask for it, ignore this e-mail.',
      invitationSubject: '{inviter} invited you to the {site} panel',
      invitationText:
        '{inviter} invited you to the {site} panel as {role}. Open {url} and sign in with this e-mail. The invitation is valid for 7 days. If you did not expect it, ignore this e-mail.',
      roleEquipe: 'team',
      roleFinanceiro: 'finance',
      invitationUnknownInviter: 'Someone',
      noticeSubject: 'New messages on {site}',
      noticeText:
        'New contact form messages on {site}: {count}. Open {url} to read them. You get at most one notice a day.',
    },
    es: {
      loginCodeSubject: 'Tu código de acceso a Marea Studio',
      loginCodeText:
        'Tu código es {code}. Vale por 5 minutos. Si no lo pediste, ignora este correo.',
      invitationSubject: '{inviter} te invitó al panel de {site}',
      invitationText:
        '{inviter} te invitó al panel de {site} como {role}. Abre {url} e inicia sesión con este correo. La invitación vale por 7 días. Si no la esperabas, ignora este correo.',
      roleEquipe: 'equipo',
      roleFinanceiro: 'finanzas',
      invitationUnknownInviter: 'Alguien',
      noticeSubject: 'Mensajes nuevos en {site}',
      noticeText:
        'Mensajes nuevos en el formulario de contacto de {site}: {count}. Abre {url} para leerlos. Recibes como máximo un aviso al día.',
    },
    fr: {
      loginCodeSubject: 'Votre code de connexion Marea Studio',
      loginCodeText:
        "Votre code est {code}. Il est valable 5 minutes. Si vous ne l'avez pas demandé, ignorez cet e-mail.",
      invitationSubject: '{inviter} vous invite au panneau de {site}',
      invitationText:
        "{inviter} vous invite au panneau de {site} avec le rôle {role}. Ouvrez {url} et connectez-vous avec cet e-mail. L'invitation est valable 7 jours. Si vous ne l'attendiez pas, ignorez cet e-mail.",
      roleEquipe: 'équipe',
      roleFinanceiro: 'finance',
      invitationUnknownInviter: "Quelqu'un",
      noticeSubject: 'Nouveaux messages sur {site}',
      noticeText:
        'Nouveaux messages du formulaire de contact de {site} : {count}. Ouvrez {url} pour les lire. Vous recevez au plus un avis par jour.',
    },
    de: {
      loginCodeSubject: 'Ihr Anmeldecode für Marea Studio',
      loginCodeText:
        'Ihr Code ist {code}. Er ist 5 Minuten gültig. Falls Sie ihn nicht angefordert haben, ignorieren Sie diese E-Mail.',
      invitationSubject: '{inviter} hat Sie zum Bereich von {site} eingeladen',
      invitationText:
        '{inviter} hat Sie als {role} zum Bereich von {site} eingeladen. Öffnen Sie {url} und melden Sie sich mit dieser E-Mail an. Die Einladung ist 7 Tage gültig. Falls Sie sie nicht erwartet haben, ignorieren Sie diese E-Mail.',
      roleEquipe: 'Team',
      roleFinanceiro: 'Finanzen',
      invitationUnknownInviter: 'Jemand',
      noticeSubject: 'Neue Nachrichten auf {site}',
      noticeText:
        'Neue Nachrichten im Kontaktformular von {site}: {count}. Öffnen Sie {url}, um sie zu lesen. Sie erhalten höchstens einen Hinweis pro Tag.',
    },
    it: {
      loginCodeSubject: 'Il tuo codice di accesso a Marea Studio',
      loginCodeText:
        'Il tuo codice è {code}. È valido per 5 minuti. Se non lo hai richiesto, ignora questa e-mail.',
      invitationSubject: '{inviter} ti ha invitato al pannello di {site}',
      invitationText:
        "{inviter} ti ha invitato al pannello di {site} come {role}. Apri {url} e accedi con questa e-mail. L'invito vale 7 giorni. Se non te lo aspettavi, ignora questa e-mail.",
      roleEquipe: 'team',
      roleFinanceiro: 'finanza',
      invitationUnknownInviter: 'Qualcuno',
      noticeSubject: 'Nuovi messaggi su {site}',
      noticeText:
        'Nuovi messaggi nel modulo di contatto di {site}: {count}. Apri {url} per leggerli. Ricevi al massimo un avviso al giorno.',
    },
    nl: {
      loginCodeSubject: 'Je inlogcode voor Marea Studio',
      loginCodeText:
        'Je code is {code}. Hij is 5 minuten geldig. Heb je er niet om gevraagd, negeer dan deze e-mail.',
      invitationSubject: '{inviter} heeft je uitgenodigd voor het paneel van {site}',
      invitationText:
        '{inviter} heeft je uitgenodigd voor het paneel van {site} als {role}. Open {url} en log in met dit e-mailadres. De uitnodiging is 7 dagen geldig. Verwachtte je dit niet, negeer dan deze e-mail.',
      roleEquipe: 'team',
      roleFinanceiro: 'financiën',
      invitationUnknownInviter: 'Iemand',
      noticeSubject: 'Nieuwe berichten op {site}',
      noticeText:
        'Nieuwe berichten via het contactformulier van {site}: {count}. Open {url} om ze te lezen. Je krijgt hooguit één melding per dag.',
    },
    pl: {
      loginCodeSubject: 'Twój kod logowania do Marea Studio',
      loginCodeText:
        'Twój kod to {code}. Jest ważny przez 5 minut. Jeśli nie prosisz o kod, zignoruj tę wiadomość.',
      invitationSubject: '{inviter} zaprasza Cię do panelu {site}',
      invitationText:
        '{inviter} zaprasza Cię do panelu {site} jako {role}. Otwórz {url} i zaloguj się tym adresem e-mail. Zaproszenie jest ważne 7 dni. Jeśli go nie oczekiwano, zignoruj tę wiadomość.',
      roleEquipe: 'zespół',
      roleFinanceiro: 'finanse',
      invitationUnknownInviter: 'Ktoś',
      noticeSubject: 'Nowe wiadomości na {site}',
      noticeText:
        'Nowe wiadomości z formularza kontaktowego {site}: {count}. Otwórz {url}, aby je przeczytać. Dostajesz najwyżej jedno powiadomienie dziennie.',
    },
    tr: {
      loginCodeSubject: 'Marea Studio giriş kodunuz',
      loginCodeText:
        'Kodunuz {code}. 5 dakika geçerlidir. Siz istemediyseniz bu e-postayı dikkate almayın.',
      invitationSubject: '{inviter} sizi {site} paneline davet etti',
      invitationText:
        '{inviter} sizi {site} paneline {role} olarak davet etti. {url} adresini açın ve bu e-postayla giriş yapın. Davet 7 gün geçerlidir. Beklemiyorsanız bu e-postayı yok sayın.',
      roleEquipe: 'ekip',
      roleFinanceiro: 'finans',
      invitationUnknownInviter: 'Biri',
      noticeSubject: '{site} sitesinde yeni mesajlar',
      noticeText:
        '{site} iletişim formunda yeni mesajlar: {count}. Okumak için {url} adresini açın. Günde en fazla bir bildirim alırsınız.',
    },
    ja: {
      loginCodeSubject: 'Marea Studio のログインコード',
      loginCodeText:
        'コードは {code} です。有効期間は5分です。お心当たりがない場合は、このメールを無視してください。',
      invitationSubject: '{inviter} さんが {site} のパネルに招待しました',
      invitationText:
        '{inviter} さんが {site} のパネルに {role} として招待しました。{url} を開き、このメールアドレスでログインしてください。招待は7日間有効です。心当たりがない場合は、このメールを無視してください。',
      roleEquipe: 'チーム',
      roleFinanceiro: '経理',
      invitationUnknownInviter: '担当者',
      noticeSubject: '{site} に新しいメッセージがあります',
      noticeText:
        '{site} のお問い合わせフォームに新しいメッセージが届いています: {count}件。{url} を開いてご確認ください。通知は1日に1回までです。',
    },
    ko: {
      loginCodeSubject: 'Marea Studio 로그인 코드',
      loginCodeText:
        '코드는 {code}입니다. 5분 동안 유효합니다. 요청하지 않았다면 이 이메일을 무시하세요.',
      invitationSubject: '{inviter} 님이 {site} 패널에 초대했습니다',
      invitationText:
        '{inviter} 님이 {site} 패널에 {role} 역할로 초대했습니다. {url} 을 열고 이 이메일로 로그인하세요. 초대는 7일 동안 유효합니다. 예상하지 못했다면 이 이메일을 무시하세요.',
      roleEquipe: '팀',
      roleFinanceiro: '재무',
      invitationUnknownInviter: '담당자',
      noticeSubject: '{site}에 새 메시지가 있습니다',
      noticeText:
        '{site}의 문의 양식에 새 메시지가 도착했습니다: {count}건. {url} 에서 확인하세요. 알림은 하루에 최대 한 번 받습니다.',
    },
    'zh-Hans': {
      loginCodeSubject: '你的 Marea Studio 登录验证码',
      loginCodeText: '你的验证码是 {code}，5 分钟内有效。如果不是你本人操作，请忽略此邮件。',
      invitationSubject: '{inviter} 邀请您加入 {site} 的管理面板',
      invitationText:
        '{inviter} 邀请您以{role}身份加入 {site} 的管理面板。请打开 {url}，并使用此邮箱登录。邀请 7 天内有效。如果您没有预料到，请忽略此邮件。',
      roleEquipe: '团队',
      roleFinanceiro: '财务',
      invitationUnknownInviter: '有人',
      noticeSubject: '{site} 有新留言',
      noticeText:
        '{site} 的联系表单收到新留言：{count} 条。请打开 {url} 查看。每天最多收到一次通知。',
    },
  },
});

import { defineCatalog } from '../catalog.ts';

export const legal = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      back: 'Voltar',
      contactTitle: 'Contato',
      contactBody:
        'E-mail de contato e do encarregado de proteção de dados: marea-studio@plovatto.dev. Pedidos de acesso, exportação e exclusão de dados são respondidos nesse e-mail.',
      termsTitle: 'Termos de uso',
      terms1Title: 'O serviço e a sua conta',
      terms1Body:
        'O Marea Studio permite criar e publicar uma página sem código. Você entra com um código enviado ao seu e-mail ou com uma conta Google e responde pelo que acontece na sua conta e por manter seu e-mail seguro. Ao entrar, você aceita estes termos. O serviço é para pessoas com 13 anos ou mais; quem tem menos de 18 anos precisa da permissão de um responsável, inclusive para qualquer plano pago.',
      terms2Title: 'O seu conteúdo',
      terms2Body:
        'Os textos, as imagens e os dados que você coloca no seu site são seus. Você autoriza o Marea Studio a guardar, tratar e publicar esse conteúdo apenas para prestar o serviço a você. Você precisa ter o direito de usar tudo o que adiciona e não pode publicar nada ilegal, enganoso ou que viole direitos de outras pessoas.',
      terms3Title: 'Dados dos visitantes',
      terms3Body:
        'Se o seu site coleta dados de visitantes (formulário de contato, lista de e-mails, agenda, depoimentos), você é o controlador desses dados e o Marea Studio é o operador que os guarda para você, como descreve a política de privacidade. Você deve informar seus visitantes sobre o que faz com os dados e atender aos pedidos deles; o painel tem ferramentas para exportar e apagar esses dados.',
      terms4Title: 'Inteligência artificial',
      terms4Body:
        'Os recursos de IA usam o Gemini, do Google. No plano grátis do Google, o conteúdo enviado pode ser usado pelo Google para melhorar os produtos dele; por isso, não coloque segredos nem dados pessoais de outras pessoas nos pedidos à IA. Você pode ligar a sua própria chave, que passa a seguir os termos do Google.',
      terms5Title: 'Serviço grátis e limites',
      terms5Body:
        'O serviço é grátis e tem limites de uso, como sites publicados, créditos de IA e mensagens e agendamentos guardados. Limites e recursos podem mudar, e o serviço é oferecido como está, sem promessa de funcionar sem interrupções.',
      terms6Title: 'Encerramento e mudanças',
      terms6Body:
        'Você pode apagar o seu site ou deixar de usar o serviço quando quiser; apagar um site remove os dados dele. Contas que descumprirem estes termos podem ser suspensas. Estes termos podem mudar, e a versão em vigor fica sempre nesta página.',
      privacyTitle: 'Política de privacidade',
      privacy1Title: 'Quem é o responsável',
      privacy1Body:
        'O Marea Studio é o controlador dos dados de quem cria uma conta. Nos dados que visitantes enviam por um site publicado, o controlador é o dono do site e o Marea Studio é o operador, que os trata só para manter o site do dono funcionando. O serviço é para pessoas com 13 anos ou mais; quem tem menos de 18 anos precisa da permissão de um responsável, inclusive para qualquer plano pago.',
      privacy2Title: 'Dados da sua conta',
      privacy2Body:
        'Guardamos seu e-mail, seu nome e sua foto se você entrar com o Google, seu idioma e seu tema, seus sites e as versões deles, as imagens que você envia, sua equipe, contadores de uso como créditos de IA e limites, e registros de segurança como tentativas de entrada. Cada sessão de entrada também registra o endereço de rede (IP) e a identificação do navegador de onde veio, e os limites de uso guardam um hash do endereço. Usamos esses dados para prestar o serviço, mantê-lo seguro e cumprir obrigações legais.',
      privacy3Title: 'Dados dos visitantes',
      privacy3Body:
        'Só quando o dono liga o app, um site publicado pode guardar mensagens de contato, e-mails da lista com o texto e o momento do consentimento, agendamentos com nome, telefone ou e-mail, depoimentos com nome, cargo e texto, e assinantes de planos com nome, e-mail, plano e cobranças (o documento fiscal digitado na assinatura é enviado ao Asaas e não é guardado por nós). As estatísticas de visitas são contadores por dia, sem cookie, sem endereço IP e sem identificador do visitante. Quando um visitante envia um formulário, o Cloudflare Turnstile recebe o endereço IP dele para conferir que não é um robô, e um hash do endereço de rede é usado nos limites de uso.',
      privacy4Title: 'Por quanto tempo guardamos',
      privacy4Body:
        'As mensagens de contato ficam 180 dias. Os agendamentos ficam 180 dias depois da data marcada. As estatísticas de visitas ficam 190 dias. Os e-mails da lista, os depoimentos e os assinantes de planos ficam até o dono removê-los. Quando um site é apagado, os dados dele são apagados, mas cópias nos backups do nosso provedor podem permanecer por um tempo, e o endereço do site fica reservado por 15 dias. Os dados da conta ficam enquanto a conta existir, e pedidos para apagar uma conta são atendidos manualmente pelo contato abaixo.',
      privacy5Title: 'IA e Google',
      privacy5Body:
        'Quando você usa os recursos de IA, o texto que você digita e o conteúdo da página necessário para a resposta, inclusive depoimentos copiados para a página, são enviados à API do Gemini, do Google; o nome de um assinante digitado no assistente do painel também é enviado. No plano grátis do Google, o Google pode usar esse conteúdo para melhorar os produtos dele. Mensagens de visitantes, listas de e-mails e agendamentos não são enviados à IA. Se você ligar a sua própria chave, valem os termos do Google para essa chave.',
      privacy6Title: 'Cookies e armazenamento',
      privacy6Body:
        'O estúdio usa um cookie de sessão para manter você conectado (__Host-marea.session), um cookie com o seu idioma (__Host-marea.locale), um cookie com o seu tema (__Host-marea.theme) e, por 15 minutos, um cookie que lembra para onde voltar depois de entrar (__Host-marea.next). Ao entrar com um código enviado por e-mail, um cookie (__Host-marea.code) liga o código ao seu navegador por 5 minutos; ao entrar com o Google, dois cookies curtos (__Host-marea.state e __Host-marea.oauth_state) protegem o retorno do Google contra falsificação. O editor guarda suas preferências de layout no armazenamento local do navegador. Os sites publicados guardam a escolha de idioma do visitante em um cookie e, no armazenamento local, se um aviso (cookies, cupom) foi dispensado. As estatísticas de visitas não usam nenhum dos dois.',
      privacy7Title: 'Com quem os dados passam',
      privacy7Body:
        'Usamos a Cloudflare para hospedar o estúdio e os sites e para guardar dados e imagens, o Google para entrar e para a IA, o Resend para enviar e-mails e o Cloudflare Turnstile para barrar robôs nos formulários. Os pagamentos dos planos de um site passam pela conta Asaas do próprio dono, não pela nossa.',
      privacy8Title: 'Seus direitos',
      privacy8Body:
        'Pela LGPD e por leis parecidas, você pode pedir a confirmação, o acesso, a correção, a exclusão e a portabilidade dos seus dados, se opor ao uso deles e retirar o consentimento. Visitantes de um site publicado devem pedir ao dono do site, que tem ferramentas no painel para exportar e apagar os dados deles. Para a sua conta, use o contato abaixo.',
    },
    en: {
      back: 'Back',
      contactTitle: 'Contact',
      contactBody:
        'Contact e-mail and data protection contact: marea-studio@plovatto.dev. Requests for access, export and deletion of data are answered at that e-mail.',
      termsTitle: 'Terms of use',
      terms1Title: 'The service and your account',
      terms1Body:
        'Marea Studio lets you build and publish a page without code. You sign in with a code sent to your e-mail or with a Google account, and you are responsible for what happens in your account and for keeping your e-mail safe. By signing in you accept these terms. The service is for people aged 13 or older; people under 18 need the permission of a parent or guardian, including for any paid plan.',
      terms2Title: 'Your content',
      terms2Body:
        'The texts, images and data you add to your site are yours. You allow Marea Studio to store, process and publish that content only to provide the service to you. You must have the right to use everything you add and must not publish anything illegal, misleading or that violates the rights of others.',
      terms3Title: 'Visitor data',
      terms3Body:
        'If your site collects data from visitors (contact form, e-mail list, bookings, testimonials), you are the controller of that data and Marea Studio is the operator that stores it for you, as the privacy policy describes. You must tell your visitors what you do with their data and answer their requests; the panel has tools to export and delete that data.',
      terms4Title: 'Artificial intelligence',
      terms4Body:
        "The AI features use Google's Gemini. On Google's free plan the content sent may be used by Google to improve its products, so do not put secrets or other people's personal data in AI requests. You may connect your own key, which then follows Google's terms.",
      terms5Title: 'Free service and limits',
      terms5Body:
        'The service is free and has usage limits, such as published sites, AI credits and stored messages and bookings. Limits and features may change, and the service is offered as it is, with no promise of uninterrupted availability.',
      terms6Title: 'Ending and changes',
      terms6Body:
        'You can delete your site or stop using the service at any time; deleting a site removes its data. Accounts that break these terms may be suspended. These terms may change, and the current version is always on this page.',
      privacyTitle: 'Privacy policy',
      privacy1Title: 'Who is responsible',
      privacy1Body:
        "Marea Studio is the controller of the data of people who create an account. For data that visitors send through a published site, the site owner is the controller and Marea Studio is the operator, which processes it only to keep the owner's site running. The service is for people aged 13 or older; people under 18 need the permission of a parent or guardian, including for any paid plan.",
      privacy2Title: 'Data of your account',
      privacy2Body:
        'We store your e-mail, your name and picture if you sign in with Google, your language and theme, your sites and their versions, the images you upload, your team, usage counters such as AI credits and limits, and security records such as sign-in attempts. Each sign-in session also records the network address (IP) and the browser identification it came from, and rate limits keep a hash of the address. We use this data to provide the service, keep it safe and meet legal duties.',
      privacy3Title: 'Data of visitors',
      privacy3Body:
        "Only when the owner turns the app on, a published site can store contact messages, e-mail list entries with the consent text and time, bookings with name, phone or e-mail, testimonials with name, role and text, and plan subscribers with name, e-mail, plan and charges (the tax document typed in a subscription is sent to Asaas and is not kept by us). Visit statistics are daily counters with no cookie, no IP address and no visitor identifier. When a visitor sends a form, Cloudflare Turnstile receives the visitor's IP address to check that it is not a bot, and a hash of the network address is used for rate limits.",
      privacy4Title: 'How long we keep it',
      privacy4Body:
        "Contact messages are kept for 180 days. Bookings are kept for 180 days after their date. Visit statistics are kept for 190 days. E-mail list entries, testimonials and plan subscribers are kept until the owner removes them. When a site is deleted its data is deleted, but copies in our provider's backups may remain for a while, and the site address is reserved for 15 days. Account data stays while the account exists, and requests to delete an account are handled by hand through the contact below.",
      privacy5Title: 'AI and Google',
      privacy5Body:
        "When you use the AI features, the text you type and the page content needed for the answer, including testimonials copied into the page, are sent to Google's Gemini API; a subscriber name typed into the panel assistant is sent too. On Google's free plan Google may use that content to improve its products. Visitor messages, e-mail lists and bookings are not sent to AI. If you connect your own key, Google's terms for that key apply.",
      privacy6Title: 'Cookies and storage',
      privacy6Body:
        "The studio uses a session cookie to keep you signed in (__Host-marea.session), a cookie for your language (__Host-marea.locale), a cookie for your theme (__Host-marea.theme) and, for 15 minutes, a cookie that remembers where to return after signing in (__Host-marea.next). When you sign in with an e-mailed code, a cookie (__Host-marea.code) ties the code to your browser for 5 minutes; when you sign in with Google, two short-lived cookies (__Host-marea.state and __Host-marea.oauth_state) protect the return from Google against forgery. The editor keeps your layout preferences in the browser's local storage. Published sites keep a visitor's language choice in a cookie and, in local storage, whether a notice (cookies, coupon) was dismissed. Visit statistics use neither.",
      privacy7Title: 'Who the data passes through',
      privacy7Body:
        "We use Cloudflare to host the studio and the sites and to store data and images, Google for sign-in and AI, Resend to send e-mails and Cloudflare Turnstile to block bots in forms. Payments for a site's plans go through the owner's own Asaas account, not ours.",
      privacy8Title: 'Your rights',
      privacy8Body:
        'Under the LGPD and similar laws you may ask to confirm, access, correct, delete or port your data, object to its use and withdraw consent. Visitors of a published site should ask the site owner, who has tools in the panel to export and delete their data. For your account, use the contact below.',
    },
    es: {
      back: 'Volver',
      contactTitle: 'Contacto',
      contactBody:
        'Correo de contacto y del delegado de protección de datos: marea-studio@plovatto.dev. Las solicitudes de acceso, exportación y eliminación de datos se responden en ese correo.',
      termsTitle: 'Términos de uso',
      terms1Title: 'El servicio y tu cuenta',
      terms1Body:
        'Marea Studio te permite crear y publicar una página sin código. Entras con un código enviado a tu correo o con una cuenta de Google y eres responsable de lo que ocurra en tu cuenta y de mantener seguro tu correo. Al entrar aceptas estos términos. El servicio es para personas de 13 años o más; quienes tienen menos de 18 años necesitan el permiso de un padre, una madre o un tutor, también para cualquier plan de pago.',
      terms2Title: 'Tu contenido',
      terms2Body:
        'Los textos, las imágenes y los datos que añades a tu sitio son tuyos. Autorizas a Marea Studio a guardar, tratar y publicar ese contenido solo para prestarte el servicio. Debes tener derecho a usar todo lo que añades y no puedes publicar nada ilegal, engañoso o que vulnere derechos de otras personas.',
      terms3Title: 'Datos de los visitantes',
      terms3Body:
        'Si tu sitio recoge datos de visitantes (formulario de contacto, lista de correos, reservas, testimonios), eres el responsable de esos datos y Marea Studio es el encargado que los guarda por ti, como describe la política de privacidad. Debes informar a tus visitantes de lo que haces con sus datos y atender sus solicitudes; el panel tiene herramientas para exportar y borrar esos datos.',
      terms4Title: 'Inteligencia artificial',
      terms4Body:
        'Las funciones de IA usan Gemini, de Google. En el plan gratuito de Google, el contenido enviado puede ser usado por Google para mejorar sus productos; por eso no pongas secretos ni datos personales de otras personas en las solicitudes a la IA. Puedes conectar tu propia clave, que pasa a seguir los términos de Google.',
      terms5Title: 'Servicio gratuito y límites',
      terms5Body:
        'El servicio es gratuito y tiene límites de uso, como sitios publicados, créditos de IA y mensajes y reservas guardados. Los límites y las funciones pueden cambiar, y el servicio se ofrece tal como está, sin promesa de funcionar sin interrupciones.',
      terms6Title: 'Fin del servicio y cambios',
      terms6Body:
        'Puedes borrar tu sitio o dejar de usar el servicio cuando quieras; borrar un sitio elimina sus datos. Las cuentas que incumplan estos términos pueden ser suspendidas. Estos términos pueden cambiar, y la versión vigente está siempre en esta página.',
      privacyTitle: 'Política de privacidad',
      privacy1Title: 'Quién es el responsable',
      privacy1Body:
        'Marea Studio es el responsable de los datos de quien crea una cuenta. En los datos que los visitantes envían por un sitio publicado, el responsable es el dueño del sitio y Marea Studio es el encargado, que los trata solo para mantener en funcionamiento el sitio del dueño. El servicio es para personas de 13 años o más; quienes tienen menos de 18 años necesitan el permiso de un padre, una madre o un tutor, también para cualquier plan de pago.',
      privacy2Title: 'Datos de tu cuenta',
      privacy2Body:
        'Guardamos tu correo, tu nombre y tu foto si entras con Google, tu idioma y tu tema, tus sitios y sus versiones, las imágenes que subes, tu equipo, contadores de uso como créditos de IA y límites, y registros de seguridad como los intentos de entrada. Cada sesión de entrada también registra la dirección de red (IP) y la identificación del navegador de origen, y los límites de uso guardan un hash de la dirección. Usamos estos datos para prestar el servicio, mantenerlo seguro y cumplir obligaciones legales.',
      privacy3Title: 'Datos de los visitantes',
      privacy3Body:
        'Solo cuando el dueño activa la app, un sitio publicado puede guardar mensajes de contacto, correos de la lista con el texto y el momento del consentimiento, reservas con nombre, teléfono o correo, testimonios con nombre, cargo y texto, y suscriptores de planes con nombre, correo, plan y cobros (el documento fiscal escrito en la suscripción se envía a Asaas y nosotros no lo guardamos). Las estadísticas de visitas son contadores por día, sin cookie, sin dirección IP y sin identificador del visitante. Cuando un visitante envía un formulario, Cloudflare Turnstile recibe su dirección IP para comprobar que no es un robot, y un hash de la dirección de red se usa en los límites de uso.',
      privacy4Title: 'Cuánto tiempo los guardamos',
      privacy4Body:
        'Los mensajes de contacto se guardan 180 días. Las reservas se guardan 180 días después de su fecha. Las estadísticas de visitas se guardan 190 días. Los correos de la lista, los testimonios y los suscriptores de planes se guardan hasta que el dueño los quite. Cuando se borra un sitio se borran sus datos, pero copias en las copias de seguridad de nuestro proveedor pueden permanecer un tiempo, y la dirección del sitio queda reservada 15 días. Los datos de la cuenta permanecen mientras la cuenta exista, y las solicitudes para borrar una cuenta se atienden a mano mediante el contacto de abajo.',
      privacy5Title: 'IA y Google',
      privacy5Body:
        'Cuando usas las funciones de IA, el texto que escribes y el contenido de la página necesario para la respuesta, incluidos los testimonios copiados en la página, se envían a la API de Gemini, de Google; el nombre de un suscriptor escrito en el asistente del panel también se envía. En el plan gratuito de Google, Google puede usar ese contenido para mejorar sus productos. Los mensajes de visitantes, las listas de correos y las reservas no se envían a la IA. Si conectas tu propia clave, valen los términos de Google para esa clave.',
      privacy6Title: 'Cookies y almacenamiento',
      privacy6Body:
        'El estudio usa una cookie de sesión para mantenerte conectado (__Host-marea.session), una cookie con tu idioma (__Host-marea.locale), una cookie con tu tema (__Host-marea.theme) y, durante 15 minutos, una cookie que recuerda adónde volver después de entrar (__Host-marea.next). Al entrar con un código enviado por correo, una cookie (__Host-marea.code) vincula el código a tu navegador durante 5 minutos; al entrar con Google, dos cookies de corta duración (__Host-marea.state y __Host-marea.oauth_state) protegen el regreso desde Google contra falsificaciones. El editor guarda tus preferencias de diseño en el almacenamiento local del navegador. Los sitios publicados guardan la elección de idioma del visitante en una cookie y, en el almacenamiento local, si se descartó un aviso (cookies, cupón). Las estadísticas de visitas no usan ninguno de los dos.',
      privacy7Title: 'Por dónde pasan los datos',
      privacy7Body:
        'Usamos Cloudflare para alojar el estudio y los sitios y para guardar datos e imágenes, Google para entrar y para la IA, Resend para enviar correos y Cloudflare Turnstile para frenar robots en los formularios. Los pagos de los planes de un sitio pasan por la cuenta Asaas del propio dueño, no por la nuestra.',
      privacy8Title: 'Tus derechos',
      privacy8Body:
        'Según la LGPD y leyes parecidas, puedes pedir la confirmación, el acceso, la corrección, la eliminación y la portabilidad de tus datos, oponerte a su uso y retirar el consentimiento. Los visitantes de un sitio publicado deben pedirlo al dueño del sitio, que tiene herramientas en el panel para exportar y borrar sus datos. Para tu cuenta, usa el contacto de abajo.',
    },
    fr: {
      back: 'Retour',
      contactTitle: 'Contact',
      contactBody:
        "E-mail de contact et du délégué à la protection des données : marea-studio@plovatto.dev. Les demandes d'accès, d'export et de suppression de données reçoivent une réponse à cet e-mail.",
      termsTitle: "Conditions d'utilisation",
      terms1Title: 'Le service et votre compte',
      terms1Body:
        "Marea Studio vous permet de créer et publier une page sans code. Vous vous connectez avec un code envoyé à votre e-mail ou avec un compte Google, et vous êtes responsable de ce qui se passe dans votre compte et de la sécurité de votre e-mail. En vous connectant, vous acceptez ces conditions. Le service est destiné aux personnes de 13 ans ou plus ; les personnes de moins de 18 ans ont besoin de l'autorisation d'un parent ou d'un tuteur, y compris pour tout abonnement payant.",
      terms2Title: 'Votre contenu',
      terms2Body:
        "Les textes, images et données que vous ajoutez à votre site sont les vôtres. Vous autorisez Marea Studio à stocker, traiter et publier ce contenu uniquement pour vous fournir le service. Vous devez avoir le droit d'utiliser tout ce que vous ajoutez et ne devez rien publier d'illégal, de trompeur ou qui viole les droits d'autrui.",
      terms3Title: 'Données des visiteurs',
      terms3Body:
        "Si votre site collecte des données de visiteurs (formulaire de contact, liste d'e-mails, réservations, témoignages), vous êtes le responsable de traitement de ces données et Marea Studio est le sous-traitant qui les conserve pour vous, comme le décrit la politique de confidentialité. Vous devez informer vos visiteurs de ce que vous faites de leurs données et répondre à leurs demandes ; le panneau offre des outils pour exporter et supprimer ces données.",
      terms4Title: 'Intelligence artificielle',
      terms4Body:
        "Les fonctions d'IA utilisent Gemini, de Google. Avec l'offre gratuite de Google, le contenu envoyé peut être utilisé par Google pour améliorer ses produits ; ne mettez donc ni secrets ni données personnelles d'autres personnes dans les demandes à l'IA. Vous pouvez connecter votre propre clé, qui suit alors les conditions de Google.",
      terms5Title: 'Service gratuit et limites',
      terms5Body:
        "Le service est gratuit et comporte des limites d'utilisation, comme les sites publiés, les crédits d'IA et les messages et réservations conservés. Les limites et les fonctions peuvent changer, et le service est fourni tel quel, sans promesse de disponibilité continue.",
      terms6Title: 'Fin du service et modifications',
      terms6Body:
        "Vous pouvez supprimer votre site ou cesser d'utiliser le service à tout moment ; supprimer un site supprime ses données. Les comptes qui ne respectent pas ces conditions peuvent être suspendus. Ces conditions peuvent changer, et la version en vigueur est toujours sur cette page.",
      privacyTitle: 'Politique de confidentialité',
      privacy1Title: 'Qui est responsable',
      privacy1Body:
        "Marea Studio est le responsable de traitement des données des personnes qui créent un compte. Pour les données que les visiteurs envoient par un site publié, le responsable est le propriétaire du site et Marea Studio est le sous-traitant, qui les traite uniquement pour faire fonctionner le site du propriétaire. Le service est destiné aux personnes de 13 ans ou plus ; les personnes de moins de 18 ans ont besoin de l'autorisation d'un parent ou d'un tuteur, y compris pour tout abonnement payant.",
      privacy2Title: 'Données de votre compte',
      privacy2Body:
        "Nous conservons votre e-mail, votre nom et votre photo si vous vous connectez avec Google, votre langue et votre thème, vos sites et leurs versions, les images que vous envoyez, votre équipe, des compteurs d'usage comme les crédits d'IA et les limites, et des journaux de sécurité comme les tentatives de connexion. Chaque session de connexion enregistre aussi l'adresse réseau (IP) et l'identification du navigateur d'origine, et les limites d'usage conservent un hash de l'adresse. Nous utilisons ces données pour fournir le service, le sécuriser et respecter nos obligations légales.",
      privacy3Title: 'Données des visiteurs',
      privacy3Body:
        "Seulement lorsque le propriétaire active l'app, un site publié peut conserver des messages de contact, des e-mails de la liste avec le texte et le moment du consentement, des réservations avec nom, téléphone ou e-mail, des témoignages avec nom, fonction et texte, et des abonnés aux offres avec nom, e-mail, offre et paiements (le document fiscal saisi lors de l'abonnement est envoyé à Asaas et n'est pas conservé par nous). Les statistiques de visites sont des compteurs par jour, sans cookie, sans adresse IP et sans identifiant du visiteur. Lorsqu'un visiteur envoie un formulaire, Cloudflare Turnstile reçoit son adresse IP pour vérifier qu'il n'est pas un robot, et un hash de l'adresse réseau sert aux limites d'usage.",
      privacy4Title: 'Durée de conservation',
      privacy4Body:
        "Les messages de contact sont conservés 180 jours. Les réservations sont conservées 180 jours après leur date. Les statistiques de visites sont conservées 190 jours. Les e-mails de la liste, les témoignages et les abonnés aux offres sont conservés jusqu'à ce que le propriétaire les retire. Lorsqu'un site est supprimé, ses données sont supprimées, mais des copies dans les sauvegardes de notre prestataire peuvent subsister un temps, et l'adresse du site reste réservée 15 jours. Les données du compte restent tant que le compte existe, et les demandes de suppression de compte sont traitées à la main via le contact ci-dessous.",
      privacy5Title: 'IA et Google',
      privacy5Body:
        "Lorsque vous utilisez les fonctions d'IA, le texte que vous saisissez et le contenu de la page nécessaire à la réponse, y compris les témoignages copiés dans la page, sont envoyés à l'API Gemini de Google ; le nom d'un abonné saisi dans l'assistant du panneau l'est aussi. Avec l'offre gratuite de Google, Google peut utiliser ce contenu pour améliorer ses produits. Les messages des visiteurs, les listes d'e-mails et les réservations ne sont pas envoyés à l'IA. Si vous connectez votre propre clé, les conditions de Google pour cette clé s'appliquent.",
      privacy6Title: 'Cookies et stockage',
      privacy6Body:
        "Le studio utilise un cookie de session pour vous garder connecté (__Host-marea.session), un cookie pour votre langue (__Host-marea.locale), un cookie pour votre thème (__Host-marea.theme) et, pendant 15 minutes, un cookie qui retient où revenir après la connexion (__Host-marea.next). Lorsque vous vous connectez avec un code envoyé par e-mail, un cookie (__Host-marea.code) lie le code à votre navigateur pendant 5 minutes ; avec Google, deux cookies de courte durée (__Host-marea.state et __Host-marea.oauth_state) protègent le retour depuis Google contre la falsification. L'éditeur conserve vos préférences de disposition dans le stockage local du navigateur. Les sites publiés conservent le choix de langue du visiteur dans un cookie et, dans le stockage local, l'information qu'un avis (cookies, coupon) a été fermé. Les statistiques de visites n'utilisent ni l'un ni l'autre.",
      privacy7Title: 'Par où passent les données',
      privacy7Body:
        "Nous utilisons Cloudflare pour héberger le studio et les sites et conserver données et images, Google pour la connexion et l'IA, Resend pour envoyer les e-mails et Cloudflare Turnstile pour bloquer les robots dans les formulaires. Les paiements des offres d'un site passent par le compte Asaas du propriétaire, pas par le nôtre.",
      privacy8Title: 'Vos droits',
      privacy8Body:
        "Selon la LGPD et des lois similaires, vous pouvez demander la confirmation, l'accès, la correction, la suppression et la portabilité de vos données, vous opposer à leur usage et retirer votre consentement. Les visiteurs d'un site publié doivent s'adresser au propriétaire du site, qui dispose d'outils dans le panneau pour exporter et supprimer leurs données. Pour votre compte, utilisez le contact ci-dessous.",
    },
    de: {
      back: 'Zurück',
      contactTitle: 'Kontakt',
      contactBody:
        'Kontakt-E-Mail und Datenschutzkontakt: marea-studio@plovatto.dev. Anfragen zu Auskunft, Export und Löschung von Daten werden unter dieser E-Mail-Adresse beantwortet.',
      termsTitle: 'Nutzungsbedingungen',
      terms1Title: 'Der Dienst und Ihr Konto',
      terms1Body:
        'Mit Marea Studio erstellen und veröffentlichen Sie eine Seite ohne Code. Sie melden sich mit einem an Ihre E-Mail gesendeten Code oder mit einem Google-Konto an und sind für alles verantwortlich, was in Ihrem Konto geschieht, sowie dafür, Ihre E-Mail sicher zu halten. Mit der Anmeldung akzeptieren Sie diese Bedingungen. Der Dienst richtet sich an Personen ab 13 Jahren; Personen unter 18 Jahren benötigen die Erlaubnis eines Elternteils oder Erziehungsberechtigten, auch für jeden kostenpflichtigen Tarif.',
      terms2Title: 'Ihre Inhalte',
      terms2Body:
        'Die Texte, Bilder und Daten, die Sie Ihrer Website hinzufügen, gehören Ihnen. Sie erlauben Marea Studio, diese Inhalte nur zur Erbringung des Dienstes für Sie zu speichern, zu verarbeiten und zu veröffentlichen. Sie müssen das Recht haben, alles zu nutzen, was Sie hinzufügen, und dürfen nichts Rechtswidriges, Irreführendes oder die Rechte anderer Verletzendes veröffentlichen.',
      terms3Title: 'Besucherdaten',
      terms3Body:
        'Wenn Ihre Website Daten von Besuchern erhebt (Kontaktformular, E-Mail-Liste, Buchungen, Erfahrungsberichte), sind Sie der Verantwortliche für diese Daten und Marea Studio ist der Auftragsverarbeiter, der sie für Sie speichert, wie die Datenschutzerklärung beschreibt. Sie müssen Ihre Besucher informieren, was Sie mit ihren Daten tun, und ihre Anfragen beantworten; das Panel bietet Werkzeuge zum Exportieren und Löschen dieser Daten.',
      terms4Title: 'Künstliche Intelligenz',
      terms4Body:
        'Die KI-Funktionen nutzen Gemini von Google. Im kostenlosen Tarif von Google dürfen die gesendeten Inhalte von Google zur Verbesserung seiner Produkte verwendet werden; geben Sie deshalb keine Geheimnisse oder personenbezogenen Daten anderer Personen in KI-Anfragen ein. Sie können Ihren eigenen Schlüssel verbinden, für den dann die Bedingungen von Google gelten.',
      terms5Title: 'Kostenloser Dienst und Grenzen',
      terms5Body:
        'Der Dienst ist kostenlos und hat Nutzungsgrenzen, etwa für veröffentlichte Websites, KI-Guthaben sowie gespeicherte Nachrichten und Buchungen. Grenzen und Funktionen können sich ändern, und der Dienst wird so angeboten, wie er ist, ohne Zusage einer unterbrechungsfreien Verfügbarkeit.',
      terms6Title: 'Beendigung und Änderungen',
      terms6Body:
        'Sie können Ihre Website löschen oder den Dienst jederzeit nicht mehr nutzen; mit dem Löschen einer Website werden ihre Daten entfernt. Konten, die gegen diese Bedingungen verstoßen, können gesperrt werden. Diese Bedingungen können sich ändern; die gültige Fassung steht immer auf dieser Seite.',
      privacyTitle: 'Datenschutzerklärung',
      privacy1Title: 'Wer verantwortlich ist',
      privacy1Body:
        'Marea Studio ist der Verantwortliche für die Daten von Personen, die ein Konto anlegen. Für Daten, die Besucher über eine veröffentlichte Website senden, ist der Websitebesitzer der Verantwortliche und Marea Studio der Auftragsverarbeiter, der sie nur verarbeitet, damit die Website des Besitzers funktioniert. Der Dienst richtet sich an Personen ab 13 Jahren; Personen unter 18 Jahren benötigen die Erlaubnis eines Elternteils oder Erziehungsberechtigten, auch für jeden kostenpflichtigen Tarif.',
      privacy2Title: 'Daten Ihres Kontos',
      privacy2Body:
        'Wir speichern Ihre E-Mail, bei Anmeldung mit Google Ihren Namen und Ihr Bild, Ihre Sprache und Ihr Farbschema, Ihre Websites und deren Versionen, die von Ihnen hochgeladenen Bilder, Ihr Team, Nutzungszähler wie KI-Guthaben und Grenzen sowie Sicherheitsprotokolle wie Anmeldeversuche. Jede Anmeldesitzung speichert außerdem die Netzwerkadresse (IP) und die Browserkennung, von der sie kam, und die Nutzungsgrenzen speichern einen Hash der Adresse. Wir nutzen diese Daten, um den Dienst zu erbringen, ihn sicher zu halten und gesetzliche Pflichten zu erfüllen.',
      privacy3Title: 'Daten der Besucher',
      privacy3Body:
        'Nur wenn der Besitzer die App einschaltet, kann eine veröffentlichte Website Kontaktnachrichten, Einträge der E-Mail-Liste mit Einwilligungstext und -zeitpunkt, Buchungen mit Name, Telefon oder E-Mail, Erfahrungsberichte mit Name, Funktion und Text sowie Tarif-Abonnenten mit Name, E-Mail, Tarif und Zahlungen speichern (das beim Abonnement eingegebene Steuerdokument wird an Asaas gesendet und von uns nicht gespeichert). Besuchsstatistiken sind Tageszähler ohne Cookie, ohne IP-Adresse und ohne Besucherkennung. Wenn ein Besucher ein Formular sendet, erhält Cloudflare Turnstile dessen IP-Adresse, um zu prüfen, dass es kein Bot ist, und ein Hash der Netzwerkadresse dient den Nutzungsgrenzen.',
      privacy4Title: 'Wie lange wir speichern',
      privacy4Body:
        'Kontaktnachrichten werden 180 Tage gespeichert. Buchungen werden 180 Tage nach ihrem Datum gespeichert. Besuchsstatistiken werden 190 Tage gespeichert. Einträge der E-Mail-Liste, Erfahrungsberichte und Tarif-Abonnenten bleiben, bis der Besitzer sie entfernt. Wird eine Website gelöscht, werden ihre Daten gelöscht, doch Kopien in den Backups unseres Anbieters können eine Weile bleiben, und die Website-Adresse bleibt 15 Tage reserviert. Kontodaten bleiben, solange das Konto besteht, und Anfragen zum Löschen eines Kontos werden von Hand über den Kontakt unten bearbeitet.',
      privacy5Title: 'KI und Google',
      privacy5Body:
        'Wenn Sie die KI-Funktionen nutzen, werden der von Ihnen eingegebene Text und der für die Antwort nötige Seiteninhalt, einschließlich in die Seite kopierter Erfahrungsberichte, an die Gemini-API von Google gesendet; auch ein im Assistenten des Panels eingegebener Abonnentenname wird gesendet. Im kostenlosen Tarif von Google darf Google diese Inhalte zur Verbesserung seiner Produkte verwenden. Besuchernachrichten, E-Mail-Listen und Buchungen werden nicht an die KI gesendet. Wenn Sie Ihren eigenen Schlüssel verbinden, gelten für diesen Schlüssel die Bedingungen von Google.',
      privacy6Title: 'Cookies und Speicher',
      privacy6Body:
        'Das Studio verwendet ein Sitzungs-Cookie, um Sie angemeldet zu halten (__Host-marea.session), ein Cookie für Ihre Sprache (__Host-marea.locale), ein Cookie für Ihr Farbschema (__Host-marea.theme) und 15 Minuten lang ein Cookie, das sich merkt, wohin es nach der Anmeldung zurückgeht (__Host-marea.next). Bei der Anmeldung mit einem per E-Mail gesendeten Code bindet ein Cookie (__Host-marea.code) den Code für 5 Minuten an Ihren Browser; bei der Anmeldung mit Google schützen zwei kurzlebige Cookies (__Host-marea.state und __Host-marea.oauth_state) die Rückkehr von Google vor Fälschung. Der Editor speichert Ihre Layout-Einstellungen im lokalen Speicher des Browsers. Veröffentlichte Websites speichern die Sprachwahl des Besuchers in einem Cookie und im lokalen Speicher, ob ein Hinweis (Cookies, Gutschein) geschlossen wurde. Besuchsstatistiken verwenden keines von beiden.',
      privacy7Title: 'Über wen die Daten laufen',
      privacy7Body:
        'Wir nutzen Cloudflare, um das Studio und die Websites zu hosten und Daten und Bilder zu speichern, Google für Anmeldung und KI, Resend zum Versand von E-Mails und Cloudflare Turnstile, um Bots in Formularen abzuwehren. Zahlungen für die Tarife einer Website laufen über das eigene Asaas-Konto des Besitzers, nicht über unseres.',
      privacy8Title: 'Ihre Rechte',
      privacy8Body:
        'Nach der LGPD und ähnlichen Gesetzen können Sie Bestätigung, Auskunft, Berichtigung, Löschung und Übertragbarkeit Ihrer Daten verlangen, der Nutzung widersprechen und die Einwilligung widerrufen. Besucher einer veröffentlichten Website wenden sich an den Websitebesitzer, der im Panel Werkzeuge zum Exportieren und Löschen ihrer Daten hat. Für Ihr Konto nutzen Sie den Kontakt unten.',
    },
    it: {
      back: 'Indietro',
      contactTitle: 'Contatto',
      contactBody:
        'E-mail di contatto e del responsabile della protezione dei dati: marea-studio@plovatto.dev. Alle richieste di accesso, esportazione e cancellazione dei dati si risponde a questo indirizzo e-mail.',
      termsTitle: "Termini d'uso",
      terms1Title: 'Il servizio e il tuo account',
      terms1Body:
        'Marea Studio ti permette di creare e pubblicare una pagina senza codice. Accedi con un codice inviato alla tua e-mail o con un account Google e sei responsabile di ciò che accade nel tuo account e di mantenere sicura la tua e-mail. Accedendo accetti questi termini. Il servizio è destinato a persone di almeno 13 anni; chi ha meno di 18 anni ha bisogno del permesso di un genitore o tutore, anche per qualsiasi piano a pagamento.',
      terms2Title: 'I tuoi contenuti',
      terms2Body:
        'I testi, le immagini e i dati che aggiungi al tuo sito sono tuoi. Autorizzi Marea Studio a conservare, trattare e pubblicare quei contenuti solo per fornirti il servizio. Devi avere il diritto di usare tutto ciò che aggiungi e non puoi pubblicare nulla di illegale, ingannevole o che violi i diritti di altri.',
      terms3Title: 'Dati dei visitatori',
      terms3Body:
        "Se il tuo sito raccoglie dati dei visitatori (modulo di contatto, elenco e-mail, prenotazioni, testimonianze), sei il titolare di quei dati e Marea Studio è il responsabile che li conserva per te, come descrive l'informativa sulla privacy. Devi informare i tuoi visitatori su ciò che fai con i loro dati e rispondere alle loro richieste; il pannello offre strumenti per esportare ed eliminare quei dati.",
      terms4Title: 'Intelligenza artificiale',
      terms4Body:
        "Le funzioni di IA usano Gemini di Google. Nel piano gratuito di Google, i contenuti inviati possono essere usati da Google per migliorare i suoi prodotti; perciò non inserire segreti né dati personali di altre persone nelle richieste all'IA. Puoi collegare la tua chiave, che seguirà i termini di Google.",
      terms5Title: 'Servizio gratuito e limiti',
      terms5Body:
        "Il servizio è gratuito e ha limiti d'uso, come siti pubblicati, crediti IA e messaggi e prenotazioni conservati. Limiti e funzioni possono cambiare, e il servizio è offerto così com'è, senza promessa di disponibilità continua.",
      terms6Title: 'Chiusura e modifiche',
      terms6Body:
        'Puoi eliminare il tuo sito o smettere di usare il servizio quando vuoi; eliminare un sito ne rimuove i dati. Gli account che violano questi termini possono essere sospesi. Questi termini possono cambiare, e la versione in vigore è sempre in questa pagina.',
      privacyTitle: 'Informativa sulla privacy',
      privacy1Title: 'Chi è responsabile',
      privacy1Body:
        'Marea Studio è il titolare dei dati di chi crea un account. Per i dati che i visitatori inviano tramite un sito pubblicato, il titolare è il proprietario del sito e Marea Studio è il responsabile, che li tratta solo per far funzionare il sito del proprietario. Il servizio è destinato a persone di almeno 13 anni; chi ha meno di 18 anni ha bisogno del permesso di un genitore o tutore, anche per qualsiasi piano a pagamento.',
      privacy2Title: 'Dati del tuo account',
      privacy2Body:
        "Conserviamo la tua e-mail, il tuo nome e la tua foto se accedi con Google, la tua lingua e il tuo tema, i tuoi siti e le loro versioni, le immagini che carichi, il tuo team, contatori d'uso come crediti IA e limiti, e registri di sicurezza come i tentativi di accesso. Ogni sessione di accesso registra anche l'indirizzo di rete (IP) e l'identificazione del browser di provenienza, e i limiti d'uso conservano un hash dell'indirizzo. Usiamo questi dati per fornire il servizio, mantenerlo sicuro e rispettare gli obblighi di legge.",
      privacy3Title: 'Dati dei visitatori',
      privacy3Body:
        "Solo quando il proprietario attiva l'app, un sito pubblicato può conservare messaggi di contatto, e-mail dell'elenco con il testo e il momento del consenso, prenotazioni con nome, telefono o e-mail, testimonianze con nome, ruolo e testo, e abbonati ai piani con nome, e-mail, piano e addebiti (il documento fiscale digitato nell'abbonamento è inviato ad Asaas e non è conservato da noi). Le statistiche delle visite sono contatori giornalieri, senza cookie, senza indirizzo IP e senza identificativo del visitatore. Quando un visitatore invia un modulo, Cloudflare Turnstile riceve il suo indirizzo IP per verificare che non sia un bot, e un hash dell'indirizzo di rete è usato per i limiti d'uso.",
      privacy4Title: 'Per quanto tempo conserviamo',
      privacy4Body:
        "I messaggi di contatto restano 180 giorni. Le prenotazioni restano 180 giorni dopo la data. Le statistiche delle visite restano 190 giorni. Le e-mail dell'elenco, le testimonianze e gli abbonati ai piani restano finché il proprietario non li rimuove. Quando un sito viene eliminato i suoi dati vengono eliminati, ma copie nei backup del nostro fornitore possono restare per un po', e l'indirizzo del sito resta riservato per 15 giorni. I dati dell'account restano finché l'account esiste, e le richieste di eliminare un account sono gestite a mano tramite il contatto qui sotto.",
      privacy5Title: 'IA e Google',
      privacy5Body:
        "Quando usi le funzioni di IA, il testo che digiti e il contenuto della pagina necessario per la risposta, comprese le testimonianze copiate nella pagina, vengono inviati all'API Gemini di Google; anche il nome di un abbonato digitato nell'assistente del pannello viene inviato. Nel piano gratuito di Google, Google può usare quei contenuti per migliorare i suoi prodotti. I messaggi dei visitatori, gli elenchi e-mail e le prenotazioni non vengono inviati all'IA. Se colleghi la tua chiave, valgono i termini di Google per quella chiave.",
      privacy6Title: 'Cookie e archiviazione',
      privacy6Body:
        "Lo studio usa un cookie di sessione per mantenerti connesso (__Host-marea.session), un cookie con la tua lingua (__Host-marea.locale), un cookie con il tuo tema (__Host-marea.theme) e, per 15 minuti, un cookie che ricorda dove tornare dopo l'accesso (__Host-marea.next). Quando accedi con un codice inviato per e-mail, un cookie (__Host-marea.code) lega il codice al tuo browser per 5 minuti; quando accedi con Google, due cookie di breve durata (__Host-marea.state e __Host-marea.oauth_state) proteggono il ritorno da Google dalla contraffazione. L'editor conserva le preferenze di layout nell'archiviazione locale del browser. I siti pubblicati conservano la scelta della lingua del visitatore in un cookie e, nell'archiviazione locale, se un avviso (cookie, coupon) è stato chiuso. Le statistiche delle visite non usano nessuno dei due.",
      privacy7Title: 'Chi tratta i dati',
      privacy7Body:
        "Usiamo Cloudflare per ospitare lo studio e i siti e conservare dati e immagini, Google per l'accesso e l'IA, Resend per inviare e-mail e Cloudflare Turnstile per bloccare i bot nei moduli. I pagamenti dei piani di un sito passano per l'account Asaas del proprietario, non per il nostro.",
      privacy8Title: 'I tuoi diritti',
      privacy8Body:
        'Secondo la LGPD e leggi simili, puoi chiedere conferma, accesso, correzione, cancellazione e portabilità dei tuoi dati, opporti al loro uso e revocare il consenso. I visitatori di un sito pubblicato devono rivolgersi al proprietario del sito, che ha strumenti nel pannello per esportare ed eliminare i loro dati. Per il tuo account usa il contatto qui sotto.',
    },
    nl: {
      back: 'Terug',
      contactTitle: 'Contact',
      contactBody:
        'Contact-e-mail en contact voor gegevensbescherming: marea-studio@plovatto.dev. Verzoeken om inzage, export en verwijdering van gegevens worden via dit e-mailadres beantwoord.',
      termsTitle: 'Gebruiksvoorwaarden',
      terms1Title: 'De dienst en uw account',
      terms1Body:
        'Met Marea Studio maakt en publiceert u een pagina zonder code. U meldt zich aan met een code die naar uw e-mail is gestuurd of met een Google-account en u bent verantwoordelijk voor wat er in uw account gebeurt en voor de veiligheid van uw e-mail. Door u aan te melden accepteert u deze voorwaarden. De dienst is voor mensen van 13 jaar of ouder; mensen onder de 18 hebben toestemming nodig van een ouder of voogd, ook voor elk betaald abonnement.',
      terms2Title: 'Uw inhoud',
      terms2Body:
        'De teksten, afbeeldingen en gegevens die u aan uw site toevoegt, zijn van u. U staat Marea Studio toe die inhoud alleen op te slaan, te verwerken en te publiceren om de dienst aan u te leveren. U moet het recht hebben alles te gebruiken wat u toevoegt en mag niets publiceren wat illegaal of misleidend is of de rechten van anderen schendt.',
      terms3Title: 'Bezoekersgegevens',
      terms3Body:
        'Als uw site gegevens van bezoekers verzamelt (contactformulier, e-maillijst, boekingen, getuigenissen), bent u de verwerkingsverantwoordelijke van die gegevens en is Marea Studio de verwerker die ze voor u bewaart, zoals het privacybeleid beschrijft. U moet uw bezoekers vertellen wat u met hun gegevens doet en hun verzoeken beantwoorden; het paneel heeft hulpmiddelen om die gegevens te exporteren en te verwijderen.',
      terms4Title: 'Kunstmatige intelligentie',
      terms4Body:
        'De AI-functies gebruiken Gemini van Google. In het gratis abonnement van Google mag Google de verzonden inhoud gebruiken om zijn producten te verbeteren; zet dus geen geheimen of persoonsgegevens van anderen in AI-verzoeken. U kunt uw eigen sleutel koppelen, waarvoor dan de voorwaarden van Google gelden.',
      terms5Title: 'Gratis dienst en limieten',
      terms5Body:
        'De dienst is gratis en heeft gebruikslimieten, zoals gepubliceerde sites, AI-tegoed en bewaarde berichten en boekingen. Limieten en functies kunnen veranderen en de dienst wordt aangeboden zoals hij is, zonder belofte van ononderbroken beschikbaarheid.',
      terms6Title: 'Beëindiging en wijzigingen',
      terms6Body:
        'U kunt uw site verwijderen of de dienst op elk moment niet meer gebruiken; het verwijderen van een site verwijdert ook de gegevens ervan. Accounts die deze voorwaarden schenden, kunnen worden geschorst. Deze voorwaarden kunnen veranderen; de geldende versie staat altijd op deze pagina.',
      privacyTitle: 'Privacybeleid',
      privacy1Title: 'Wie verantwoordelijk is',
      privacy1Body:
        'Marea Studio is de verwerkingsverantwoordelijke voor de gegevens van mensen die een account maken. Voor gegevens die bezoekers via een gepubliceerde site sturen, is de eigenaar van de site de verantwoordelijke en is Marea Studio de verwerker, die ze alleen verwerkt om de site van de eigenaar draaiend te houden. De dienst is voor mensen van 13 jaar of ouder; mensen onder de 18 hebben toestemming nodig van een ouder of voogd, ook voor elk betaald abonnement.',
      privacy2Title: 'Gegevens van uw account',
      privacy2Body:
        'Wij bewaren uw e-mail, uw naam en foto als u zich met Google aanmeldt, uw taal en thema, uw sites en hun versies, de afbeeldingen die u uploadt, uw team, gebruiksteller zoals AI-tegoed en limieten, en beveiligingsgegevens zoals aanmeldpogingen. Elke aanmeldsessie registreert ook het netwerkadres (IP) en de browseridentificatie waarvandaan ze kwam, en de gebruikslimieten bewaren een hash van het adres. Wij gebruiken die gegevens om de dienst te leveren, veilig te houden en aan wettelijke verplichtingen te voldoen.',
      privacy3Title: 'Gegevens van bezoekers',
      privacy3Body:
        'Alleen wanneer de eigenaar de app inschakelt, kan een gepubliceerde site contactberichten, vermeldingen op de e-maillijst met toestemmingstekst en -tijdstip, boekingen met naam, telefoon of e-mail, getuigenissen met naam, functie en tekst en abonnees van abonnementen met naam, e-mail, abonnement en betalingen bewaren (het belastingdocument dat bij een abonnement is getypt, gaat naar Asaas en wordt door ons niet bewaard). Bezoekstatistieken zijn dagelijkse tellers zonder cookie, zonder IP-adres en zonder bezoekers-ID. Wanneer een bezoeker een formulier verstuurt, ontvangt Cloudflare Turnstile zijn IP-adres om te controleren dat het geen bot is, en een hash van het netwerkadres wordt gebruikt voor gebruikslimieten.',
      privacy4Title: 'Hoe lang wij het bewaren',
      privacy4Body:
        'Contactberichten worden 180 dagen bewaard. Boekingen worden 180 dagen na hun datum bewaard. Bezoekstatistieken worden 190 dagen bewaard. Vermeldingen op de e-maillijst, getuigenissen en abonnees van abonnementen blijven tot de eigenaar ze verwijdert. Wanneer een site wordt verwijderd, worden de gegevens ervan verwijderd, maar kopieën in de back-ups van onze provider kunnen nog even blijven, en het siteadres blijft 15 dagen gereserveerd. Accountgegevens blijven zolang het account bestaat, en verzoeken om een account te verwijderen worden met de hand afgehandeld via het contact hieronder.',
      privacy5Title: 'AI en Google',
      privacy5Body:
        'Wanneer u de AI-functies gebruikt, worden de tekst die u typt en de paginainhoud die nodig is voor het antwoord, inclusief in de pagina gekopieerde getuigenissen, naar de Gemini-API van Google gestuurd; ook de naam van een abonnee die in de assistent van het paneel wordt getypt, wordt verstuurd. In het gratis abonnement van Google mag Google die inhoud gebruiken om zijn producten te verbeteren. Berichten van bezoekers, e-maillijsten en boekingen worden niet naar AI gestuurd. Als u uw eigen sleutel koppelt, gelden de voorwaarden van Google voor die sleutel.',
      privacy6Title: 'Cookies en opslag',
      privacy6Body:
        'De studio gebruikt een sessiecookie om u aangemeld te houden (__Host-marea.session), een cookie voor uw taal (__Host-marea.locale), een cookie voor uw thema (__Host-marea.theme) en, gedurende 15 minuten, een cookie die onthoudt waarheen u na het aanmelden terugkeert (__Host-marea.next). Bij aanmelden met een per e-mail gestuurde code koppelt een cookie (__Host-marea.code) de code 5 minuten aan uw browser; bij aanmelden met Google beschermen twee kortlevende cookies (__Host-marea.state en __Host-marea.oauth_state) de terugkeer van Google tegen vervalsing. De editor bewaart uw indelingsvoorkeuren in de lokale opslag van de browser. Gepubliceerde sites bewaren de taalkeuze van de bezoeker in een cookie en in de lokale opslag of een melding (cookies, kortingsbon) is weggeklikt. Bezoekstatistieken gebruiken geen van beide.',
      privacy7Title: 'Via wie de gegevens lopen',
      privacy7Body:
        'Wij gebruiken Cloudflare om de studio en de sites te hosten en gegevens en afbeeldingen op te slaan, Google voor aanmelden en AI, Resend om e-mails te versturen en Cloudflare Turnstile om bots in formulieren te blokkeren. Betalingen voor de abonnementen van een site lopen via het eigen Asaas-account van de eigenaar, niet via het onze.',
      privacy8Title: 'Uw rechten',
      privacy8Body:
        'Op grond van de LGPD en vergelijkbare wetten kunt u vragen om bevestiging, inzage, correctie, verwijdering en overdraagbaarheid van uw gegevens, bezwaar maken tegen het gebruik ervan en uw toestemming intrekken. Bezoekers van een gepubliceerde site wenden zich tot de eigenaar van de site, die in het paneel hulpmiddelen heeft om hun gegevens te exporteren en te verwijderen. Gebruik voor uw account het contact hieronder.',
    },
    pl: {
      back: 'Wstecz',
      contactTitle: 'Kontakt',
      contactBody:
        'E-mail kontaktowy i inspektora ochrony danych: marea-studio@plovatto.dev. Na wnioski o dostęp, eksport i usunięcie danych odpowiadamy pod tym adresem e-mail.',
      termsTitle: 'Regulamin',
      terms1Title: 'Usługa i Twoje konto',
      terms1Body:
        'Marea Studio pozwala tworzyć i publikować stronę bez kodu. Logujesz się kodem wysłanym na Twój e-mail albo kontem Google i odpowiadasz za to, co dzieje się na Twoim koncie, oraz za bezpieczeństwo swojego e-maila. Logując się, akceptujesz ten regulamin. Usługa jest przeznaczona dla osób w wieku 13 lat lub więcej; osoby poniżej 18 lat potrzebują zgody rodzica lub opiekuna, także w przypadku każdego płatnego planu.',
      terms2Title: 'Twoje treści',
      terms2Body:
        'Teksty, obrazy i dane, które dodajesz do swojej strony, należą do Ciebie. Zezwalasz Marea Studio na przechowywanie, przetwarzanie i publikowanie tych treści wyłącznie w celu świadczenia Ci usługi. Musisz mieć prawo do wszystkiego, co dodajesz, i nie możesz publikować niczego nielegalnego, wprowadzającego w błąd ani naruszającego prawa innych osób.',
      terms3Title: 'Dane odwiedzających',
      terms3Body:
        'Jeśli Twoja strona zbiera dane odwiedzających (formularz kontaktowy, lista e-mail, rezerwacje, opinie), jesteś administratorem tych danych, a Marea Studio jest podmiotem przetwarzającym, który przechowuje je dla Ciebie, jak opisuje polityka prywatności. Musisz informować odwiedzających, co robisz z ich danymi, i odpowiadać na ich prośby; panel ma narzędzia do eksportu i usuwania tych danych.',
      terms4Title: 'Sztuczna inteligencja',
      terms4Body:
        'Funkcje AI korzystają z Gemini od Google. W darmowym planie Google wysłane treści mogą być używane przez Google do ulepszania jego produktów, dlatego nie wpisuj w zapytaniach do AI sekretów ani danych osobowych innych osób. Możesz podłączyć własny klucz, do którego wtedy stosuje się warunki Google.',
      terms5Title: 'Darmowa usługa i limity',
      terms5Body:
        'Usługa jest darmowa i ma limity użycia, takie jak opublikowane strony, kredyty AI oraz przechowywane wiadomości i rezerwacje. Limity i funkcje mogą się zmieniać, a usługa jest oferowana w stanie, w jakim jest, bez obietnicy nieprzerwanej dostępności.',
      terms6Title: 'Zakończenie i zmiany',
      terms6Body:
        'Możesz w każdej chwili usunąć swoją stronę lub przestać korzystać z usługi; usunięcie strony usuwa jej dane. Konta naruszające ten regulamin mogą zostać zawieszone. Regulamin może się zmieniać, a obowiązująca wersja jest zawsze na tej stronie.',
      privacyTitle: 'Polityka prywatności',
      privacy1Title: 'Kto odpowiada',
      privacy1Body:
        'Marea Studio jest administratorem danych osób zakładających konto. W przypadku danych, które odwiedzający wysyłają przez opublikowaną stronę, administratorem jest właściciel strony, a Marea Studio jest podmiotem przetwarzającym, który przetwarza je tylko po to, by strona właściciela działała. Usługa jest przeznaczona dla osób w wieku 13 lat lub więcej; osoby poniżej 18 lat potrzebują zgody rodzica lub opiekuna, także w przypadku każdego płatnego planu.',
      privacy2Title: 'Dane Twojego konta',
      privacy2Body:
        'Przechowujemy Twój e-mail, imię i zdjęcie, jeśli logujesz się przez Google, Twój język i motyw, Twoje strony i ich wersje, wgrane obrazy, Twój zespół, liczniki użycia, takie jak kredyty AI i limity, oraz zapisy bezpieczeństwa, takie jak próby logowania. Każda sesja logowania zapisuje też adres sieciowy (IP) i identyfikację przeglądarki, z której pochodziła, a limity użycia przechowują skrót (hash) adresu. Używamy tych danych, aby świadczyć usługę, dbać o jej bezpieczeństwo i spełniać obowiązki prawne.',
      privacy3Title: 'Dane odwiedzających',
      privacy3Body:
        'Tylko gdy właściciel włączy aplikację, opublikowana strona może przechowywać wiadomości kontaktowe, wpisy listy e-mail z tekstem i czasem zgody, rezerwacje z imieniem, telefonem lub e-mailem, opinie z imieniem, stanowiskiem i tekstem oraz subskrybentów planów z imieniem, e-mailem, planem i płatnościami (dokument podatkowy wpisany przy subskrypcji jest wysyłany do Asaas i nie jest przez nas przechowywany). Statystyki odwiedzin to dzienne liczniki bez plików cookie, bez adresu IP i bez identyfikatora odwiedzającego. Gdy odwiedzający wysyła formularz, Cloudflare Turnstile otrzymuje jego adres IP, aby sprawdzić, że nie jest botem, a skrót adresu sieciowego służy do limitów użycia.',
      privacy4Title: 'Jak długo przechowujemy',
      privacy4Body:
        'Wiadomości kontaktowe są przechowywane 180 dni. Rezerwacje są przechowywane 180 dni po ich terminie. Statystyki odwiedzin są przechowywane 190 dni. Wpisy listy e-mail, opinie i subskrybenci planów są przechowywani, dopóki właściciel ich nie usunie. Gdy strona zostaje usunięta, jej dane są usuwane, ale kopie w kopiach zapasowych naszego dostawcy mogą pozostać przez pewien czas, a adres strony jest zarezerwowany przez 15 dni. Dane konta pozostają, dopóki konto istnieje, a prośby o usunięcie konta są załatwiane ręcznie przez kontakt poniżej.',
      privacy5Title: 'AI i Google',
      privacy5Body:
        'Gdy korzystasz z funkcji AI, wpisany przez Ciebie tekst i treść strony potrzebna do odpowiedzi, w tym opinie skopiowane na stronę, są wysyłane do API Gemini od Google; wysyłane jest też imię i nazwisko subskrybenta wpisane w asystencie panelu. W darmowym planie Google może używać tych treści do ulepszania swoich produktów. Wiadomości odwiedzających, listy e-mail i rezerwacje nie są wysyłane do AI. Jeśli podłączysz własny klucz, dla tego klucza obowiązują warunki Google.',
      privacy6Title: 'Pliki cookie i pamięć',
      privacy6Body:
        'Studio używa pliku cookie sesji, aby utrzymać Cię zalogowanym (__Host-marea.session), pliku cookie z Twoim językiem (__Host-marea.locale), pliku cookie z Twoim motywem (__Host-marea.theme) oraz, przez 15 minut, pliku cookie, który zapamiętuje, dokąd wrócić po zalogowaniu (__Host-marea.next). Przy logowaniu kodem wysłanym e-mailem plik cookie (__Host-marea.code) wiąże kod z Twoją przeglądarką na 5 minut; przy logowaniu przez Google dwa krótkotrwałe pliki cookie (__Host-marea.state i __Host-marea.oauth_state) chronią powrót z Google przed fałszerstwem. Edytor zapisuje Twoje preferencje układu w pamięci lokalnej przeglądarki. Opublikowane strony zapamiętują wybór języka odwiedzającego w pliku cookie, a w pamięci lokalnej to, czy zamknięto komunikat (cookie, kupon). Statystyki odwiedzin nie używają żadnego z nich.',
      privacy7Title: 'Przez kogo przechodzą dane',
      privacy7Body:
        'Używamy Cloudflare do hostowania studia i stron oraz przechowywania danych i obrazów, Google do logowania i AI, Resend do wysyłania e-maili oraz Cloudflare Turnstile do blokowania botów w formularzach. Płatności za plany strony przechodzą przez własne konto Asaas właściciela, a nie przez nasze.',
      privacy8Title: 'Twoje prawa',
      privacy8Body:
        'Zgodnie z LGPD i podobnymi przepisami możesz żądać potwierdzenia, dostępu, sprostowania, usunięcia i przenoszenia swoich danych, sprzeciwić się ich wykorzystaniu i wycofać zgodę. Odwiedzający opublikowanej strony powinni zwrócić się do właściciela strony, który ma w panelu narzędzia do eksportu i usuwania ich danych. W sprawie konta skorzystaj z kontaktu poniżej.',
    },
    tr: {
      back: 'Geri',
      contactTitle: 'İletişim',
      contactBody:
        'İletişim ve veri koruma e-postası: marea-studio@plovatto.dev. Verilere erişim, dışa aktarma ve silme talepleri bu e-posta adresinden yanıtlanır.',
      termsTitle: 'Kullanım koşulları',
      terms1Title: 'Hizmet ve hesabınız',
      terms1Body:
        'Marea Studio, kod yazmadan bir sayfa oluşturmanızı ve yayımlamanızı sağlar. E-postanıza gönderilen bir kodla veya bir Google hesabıyla giriş yaparsınız; hesabınızda olanlardan ve e-postanızın güvenliğinden siz sorumlusunuz. Giriş yaparak bu koşulları kabul edersiniz. Hizmet 13 yaşında veya daha büyük kişiler içindir; 18 yaşın altındaki kişilerin, ücretli herhangi bir plan için de, ebeveynlerinin veya vasilerinin iznine ihtiyacı vardır.',
      terms2Title: 'İçeriğiniz',
      terms2Body:
        'Sitenize eklediğiniz metinler, görseller ve veriler size aittir. Marea Studio’nun bu içeriği yalnızca size hizmet sunmak için saklamasına, işlemesine ve yayımlamasına izin verirsiniz. Eklediğiniz her şeyi kullanma hakkına sahip olmalısınız; yasa dışı, yanıltıcı veya başkalarının haklarını ihlal eden hiçbir şey yayımlayamazsınız.',
      terms3Title: 'Ziyaretçi verileri',
      terms3Body:
        'Siteniz ziyaretçilerden veri topluyorsa (iletişim formu, e-posta listesi, randevular, referanslar), bu verilerin sorumlusu sizsiniz ve Marea Studio, gizlilik politikasında anlatıldığı gibi onları sizin için saklayan veri işleyendir. Ziyaretçilerinize verileriyle ne yaptığınızı bildirmeli ve taleplerini yanıtlamalısınız; panelde bu verileri dışa aktarma ve silme araçları vardır.',
      terms4Title: 'Yapay zekâ',
      terms4Body:
        'Yapay zekâ özellikleri Google’ın Gemini’sini kullanır. Google’ın ücretsiz planında gönderilen içerik, Google tarafından ürünlerini geliştirmek için kullanılabilir; bu yüzden yapay zekâ isteklerine sırlarınızı veya başkalarının kişisel verilerini koymayın. Kendi anahtarınızı bağlayabilirsiniz; bu durumda Google’ın koşulları geçerli olur.',
      terms5Title: 'Ücretsiz hizmet ve sınırlar',
      terms5Body:
        'Hizmet ücretsizdir ve yayımlanan siteler, yapay zekâ kredileri ile saklanan mesajlar ve randevular gibi kullanım sınırları vardır. Sınırlar ve özellikler değişebilir; hizmet olduğu gibi sunulur ve kesintisiz erişim sözü verilmez.',
      terms6Title: 'Sona erme ve değişiklikler',
      terms6Body:
        'Sitenizi istediğiniz zaman silebilir veya hizmeti kullanmayı bırakabilirsiniz; bir siteyi silmek verilerini de kaldırır. Bu koşulları ihlal eden hesaplar askıya alınabilir. Bu koşullar değişebilir; yürürlükteki sürüm her zaman bu sayfadadır.',
      privacyTitle: 'Gizlilik politikası',
      privacy1Title: 'Sorumlu kim',
      privacy1Body:
        'Marea Studio, hesap oluşturan kişilerin verilerinin sorumlusudur. Ziyaretçilerin yayımlanmış bir site üzerinden gönderdiği verilerde sorumlu site sahibidir; Marea Studio ise bu verileri yalnızca site sahibinin sitesini çalışır tutmak için işleyen veri işleyendir. Hizmet 13 yaşında veya daha büyük kişiler içindir; 18 yaşın altındaki kişilerin, ücretli herhangi bir plan için de, ebeveynlerinin veya vasilerinin iznine ihtiyacı vardır.',
      privacy2Title: 'Hesap verileriniz',
      privacy2Body:
        'E-postanızı, Google ile girerseniz adınızı ve fotoğrafınızı, dilinizi ve temanızı, sitelerinizi ve sürümlerini, yüklediğiniz görselleri, ekibinizi, yapay zekâ kredileri ve sınırlar gibi kullanım sayaçlarını ve giriş denemeleri gibi güvenlik kayıtlarını saklarız. Her oturum ayrıca geldiği ağ adresini (IP) ve tarayıcı kimliğini kaydeder; kullanım sınırları adresin bir özetini (hash) tutar. Bu verileri hizmeti sunmak, güvende tutmak ve yasal yükümlülükleri yerine getirmek için kullanırız.',
      privacy3Title: 'Ziyaretçi verileri',
      privacy3Body:
        "Yalnızca site sahibi uygulamayı açtığında, yayımlanmış bir site iletişim mesajlarını, onay metni ve zamanıyla e-posta listesi kayıtlarını, ad, telefon veya e-postalı randevuları, ad, unvan ve metinli referansları ve ad, e-posta, plan ve tahsilatlı plan abonelerini saklayabilir (abonelikte yazılan vergi belgesi Asaas'a gönderilir ve bizde saklanmaz). Ziyaret istatistikleri; çerezsiz, IP adresisiz ve ziyaretçi kimliksiz günlük sayaçlardır. Bir ziyaretçi form gönderdiğinde, Cloudflare Turnstile bot olmadığını denetlemek için IP adresini alır; ağ adresinin bir özeti de kullanım sınırları için kullanılır.",
      privacy4Title: 'Ne kadar saklıyoruz',
      privacy4Body:
        'İletişim mesajları 180 gün saklanır. Randevular tarihlerinden sonra 180 gün saklanır. Ziyaret istatistikleri 190 gün saklanır. E-posta listesi kayıtları, referanslar ve plan aboneleri, site sahibi kaldırana kadar saklanır. Bir site silindiğinde verileri de silinir; ancak sağlayıcımızın yedeklerindeki kopyalar bir süre kalabilir ve site adresi 15 gün ayrılmış tutulur. Hesap verileri hesap var olduğu sürece kalır; hesap silme talepleri aşağıdaki iletişim üzerinden elle karşılanır.',
      privacy5Title: 'Yapay zekâ ve Google',
      privacy5Body:
        "Yapay zekâ özelliklerini kullandığınızda, yazdığınız metin ve yanıt için gereken sayfa içeriği, sayfaya kopyalanmış referanslar dahil, Google'ın Gemini API'sine gönderilir; panel asistanına yazılan bir abone adı da gönderilir. Google'ın ücretsiz planında Google bu içeriği ürünlerini geliştirmek için kullanabilir. Ziyaretçi mesajları, e-posta listeleri ve randevular yapay zekâya gönderilmez. Kendi anahtarınızı bağlarsanız, o anahtar için Google'ın koşulları geçerlidir.",
      privacy6Title: 'Çerezler ve depolama',
      privacy6Body:
        'Stüdyo, sizi oturumda tutmak için bir oturum çerezi (__Host-marea.session), diliniz için bir çerez (__Host-marea.locale), temanız için bir çerez (__Host-marea.theme) ve 15 dakika boyunca girişten sonra nereye dönüleceğini hatırlayan bir çerez (__Host-marea.next) kullanır. E-postayla gönderilen kodla giriş yaptığınızda bir çerez (__Host-marea.code) kodu 5 dakika boyunca tarayıcınıza bağlar; Google ile giriş yaptığınızda iki kısa ömürlü çerez (__Host-marea.state ve __Host-marea.oauth_state) Google dönüşünü sahteciliğe karşı korur. Düzenleyici, yerleşim tercihlerinizi tarayıcının yerel depolamasında saklar. Yayımlanmış siteler ziyaretçinin dil seçimini bir çerezde, bir bildirimin (çerezler, kupon) kapatılıp kapatılmadığını ise yerel depolamada saklar. Ziyaret istatistikleri ikisini de kullanmaz.',
      privacy7Title: 'Veriler kimlerden geçer',
      privacy7Body:
        'Stüdyoyu ve siteleri barındırmak, veri ve görselleri saklamak için Cloudflare’i, giriş ve yapay zekâ için Google’ı, e-posta göndermek için Resend’i ve formlarda botları engellemek için Cloudflare Turnstile’ı kullanırız. Bir sitenin planlarının ödemeleri bizim değil, site sahibinin kendi Asaas hesabı üzerinden geçer.',
      privacy8Title: 'Haklarınız',
      privacy8Body:
        'LGPD ve benzeri yasalar uyarınca verilerinizin doğrulanmasını, erişimini, düzeltilmesini, silinmesini ve taşınabilirliğini isteyebilir, kullanımına itiraz edebilir ve onayınızı geri çekebilirsiniz. Yayımlanmış bir sitenin ziyaretçileri site sahibine başvurmalıdır; site sahibinin panelde verilerini dışa aktarma ve silme araçları vardır. Hesabınız için aşağıdaki iletişimi kullanın.',
    },
    ja: {
      back: '戻る',
      contactTitle: 'お問い合わせ',
      contactBody:
        '連絡先およびデータ保護の連絡先メール: marea-studio@plovatto.dev。データの開示、書き出し、削除の依頼は、このメールで対応します。',
      termsTitle: '利用規約',
      terms1Title: 'サービスとアカウント',
      terms1Body:
        'Marea Studioでは、コードを書かずにページを作成して公開できます。メールに届くコードまたはGoogleアカウントでログインし、アカウント内で起きることとメールの安全管理はご自身の責任となります。ログインすることで、この規約に同意したものとみなします。本サービスは13歳以上の方向けです。18歳未満の方は、有料プランを含め、親権者または保護者の許可が必要です。',
      terms2Title: 'あなたのコンテンツ',
      terms2Body:
        'サイトに追加したテキスト、画像、データはあなたのものです。あなたは、サービスを提供する目的に限り、Marea Studioがそのコンテンツを保管、処理、公開することを許可します。追加するすべてのものを使用する権利を持っている必要があり、違法なもの、誤解を招くもの、他人の権利を侵害するものを公開してはいけません。',
      terms3Title: '訪問者のデータ',
      terms3Body:
        'サイトが訪問者のデータ（問い合わせフォーム、メールリスト、予約、お客様の声）を収集する場合、そのデータの管理者はあなたであり、Marea Studioはプライバシーポリシーに記載のとおり、あなたに代わって保管する処理者です。訪問者にデータの扱いを伝え、その請求に対応する必要があります。パネルにはデータの書き出しと削除のツールがあります。',
      terms4Title: '人工知能',
      terms4Body:
        'AI機能はGoogleのGeminiを使います。Googleの無料プランでは、送信した内容がGoogleの製品改善に使われることがあります。そのため、AIへの依頼に秘密情報や他人の個人データを入れないでください。ご自身のキーを接続することもでき、その場合はGoogleの規約が適用されます。',
      terms5Title: '無料サービスと上限',
      terms5Body:
        'サービスは無料で、公開サイト数、AIクレジット、保管されるメッセージや予約などに利用上限があります。上限や機能は変更されることがあり、サービスは現状のまま提供され、中断のない提供を約束するものではありません。',
      terms6Title: '終了と変更',
      terms6Body:
        'サイトの削除やサービスの利用停止はいつでもできます。サイトを削除すると、そのデータも削除されます。この規約に違反したアカウントは停止されることがあります。この規約は変更されることがあり、有効な版は常にこのページにあります。',
      privacyTitle: 'プライバシーポリシー',
      privacy1Title: '責任者',
      privacy1Body:
        'Marea Studioは、アカウントを作成する人のデータの管理者です。訪問者が公開サイトを通じて送るデータについては、サイトの所有者が管理者で、Marea Studioは所有者のサイトを動かすためだけにそれを処理する処理者です。本サービスは13歳以上の方向けです。18歳未満の方は、有料プランを含め、親権者または保護者の許可が必要です。',
      privacy2Title: 'アカウントのデータ',
      privacy2Body:
        'メールアドレス、Googleでログインした場合の名前と写真、言語とテーマ、サイトとそのバージョン、アップロードした画像、チーム、AIクレジットや上限などの利用カウンター、ログイン試行などのセキュリティ記録を保管します。ログインセッションごとに、接続元のネットワークアドレス（IP）とブラウザの識別情報も記録し、利用上限のためにアドレスのハッシュを保持します。これらは、サービスの提供、安全の維持、法的義務の遵守のために使います。',
      privacy3Title: '訪問者のデータ',
      privacy3Body:
        '所有者がアプリをオンにした場合に限り、公開サイトは、問い合わせメッセージ、同意の文面と日時つきのメールリスト、氏名と電話またはメールつきの予約、氏名・肩書・本文つきのお客様の声、氏名・メール・プラン・請求つきのプラン購読者を保管できます（購読時に入力した税務書類はAsaasに送られ、当社では保管しません）。訪問統計は、Cookie、IPアドレス、訪問者IDを使わない日別のカウンターです。訪問者がフォームを送ると、Cloudflare Turnstileがボットでないことを確認するためにそのIPアドレスを受け取り、ネットワークアドレスのハッシュが利用上限に使われます。',
      privacy4Title: '保管期間',
      privacy4Body:
        '問い合わせメッセージは180日間保管されます。予約は日付から180日間保管されます。訪問統計は190日間保管されます。メールリスト、お客様の声、プラン購読者は、所有者が削除するまで保管されます。サイトを削除するとそのデータも削除されますが、プロバイダーのバックアップ内のコピーはしばらく残ることがあり、サイトのアドレスは15日間予約されます。アカウントのデータはアカウントがある間保管され、アカウント削除の依頼は下記の連絡先から手作業で対応します。',
      privacy5Title: 'AIとGoogle',
      privacy5Body:
        'AI機能を使うと、入力したテキストと回答に必要なページの内容（ページにコピーされたお客様の声を含む）がGoogleのGemini APIに送られます。パネルのアシスタントに入力した購読者の名前も送られます。Googleの無料プランでは、Googleがその内容を製品改善に使うことがあります。訪問者のメッセージ、メールリスト、予約はAIに送られません。ご自身のキーを接続した場合、そのキーにはGoogleの規約が適用されます。',
      privacy6Title: 'Cookieと保存領域',
      privacy6Body:
        'スタジオは、ログイン状態を保つセッションCookie（__Host-marea.session）、言語のCookie（__Host-marea.locale）、テーマのCookie（__Host-marea.theme）、そしてログイン後の戻り先を15分間覚えるCookie（__Host-marea.next）を使います。メールで届くコードでログインするときは、Cookie（__Host-marea.code）がそのコードをお使いのブラウザーに5分間結び付けます。Googleでログインするときは、短時間だけ使われる2つのCookie（__Host-marea.state と __Host-marea.oauth_state）が、Googleからの戻りを偽造から守ります。エディタはレイアウトの設定をブラウザのローカルストレージに保存します。公開サイトは、訪問者の言語の選択をCookieに、通知（Cookie、クーポン）を閉じたかどうかをローカルストレージに保存します。訪問統計はどちらも使いません。',
      privacy7Title: 'データを扱う事業者',
      privacy7Body:
        'スタジオとサイトのホスティング、データと画像の保管にはCloudflare、ログインとAIにはGoogle、メール送信にはResend、フォームのボット対策にはCloudflare Turnstileを使います。サイトのプランの支払いは、当社ではなく所有者ご自身のAsaasアカウントを通ります。',
      privacy8Title: 'あなたの権利',
      privacy8Body:
        'LGPDなどの法律に基づき、データの確認、開示、訂正、削除、持ち運びを求め、利用に異議を唱え、同意を撤回できます。公開サイトの訪問者はサイトの所有者に請求してください。所有者はパネルでそのデータを書き出し・削除できます。アカウントについては下記の連絡先をご利用ください。',
    },
    ko: {
      back: '뒤로',
      contactTitle: '문의',
      contactBody:
        '문의 및 개인정보 보호 담당 이메일: marea-studio@plovatto.dev. 데이터 열람, 내보내기, 삭제 요청은 이 이메일로 답변합니다.',
      termsTitle: '이용약관',
      terms1Title: '서비스와 내 계정',
      terms1Body:
        'Marea Studio로 코드 없이 페이지를 만들고 게시할 수 있습니다. 이메일로 받은 코드 또는 Google 계정으로 로그인하며, 계정에서 일어나는 일과 이메일 보안은 본인의 책임입니다. 로그인하면 이 약관에 동의한 것으로 봅니다. 이 서비스는 만 13세 이상을 위한 것이며, 만 18세 미만은 유료 요금제를 포함해 부모 또는 보호자의 허락이 필요합니다.',
      terms2Title: '내 콘텐츠',
      terms2Body:
        '사이트에 추가한 텍스트, 이미지, 데이터는 본인의 것입니다. 본인에게 서비스를 제공하기 위한 목적으로만 Marea Studio가 그 콘텐츠를 저장, 처리, 게시하도록 허용합니다. 추가하는 모든 것을 사용할 권리가 있어야 하며, 불법적이거나 오해를 부르거나 타인의 권리를 침해하는 것을 게시해서는 안 됩니다.',
      terms3Title: '방문자 데이터',
      terms3Body:
        '사이트가 방문자 데이터(문의 양식, 이메일 목록, 예약, 후기)를 수집하면, 그 데이터의 관리자는 본인이고 Marea Studio는 개인정보 처리방침에 설명된 대로 본인을 대신해 보관하는 수탁자입니다. 방문자에게 데이터로 무엇을 하는지 알리고 요청에 응해야 하며, 패널에는 그 데이터를 내보내고 삭제하는 도구가 있습니다.',
      terms4Title: '인공지능',
      terms4Body:
        'AI 기능은 Google의 Gemini를 사용합니다. Google 무료 요금제에서는 전송한 내용을 Google이 제품 개선에 사용할 수 있으므로, AI 요청에 비밀 정보나 타인의 개인 데이터를 넣지 마세요. 본인의 키를 연결할 수 있으며, 이 경우 Google의 약관이 적용됩니다.',
      terms5Title: '무료 서비스와 한도',
      terms5Body:
        '서비스는 무료이며 게시한 사이트, AI 크레딧, 저장되는 메시지와 예약 등에 사용 한도가 있습니다. 한도와 기능은 바뀔 수 있고, 서비스는 있는 그대로 제공되며 중단 없는 이용을 약속하지 않습니다.',
      terms6Title: '종료와 변경',
      terms6Body:
        '언제든지 사이트를 삭제하거나 서비스 이용을 중단할 수 있으며, 사이트를 삭제하면 그 데이터도 삭제됩니다. 이 약관을 위반한 계정은 정지될 수 있습니다. 이 약관은 바뀔 수 있으며, 현재 버전은 항상 이 페이지에 있습니다.',
      privacyTitle: '개인정보 처리방침',
      privacy1Title: '책임 주체',
      privacy1Body:
        'Marea Studio는 계정을 만드는 사람의 데이터 관리자입니다. 방문자가 게시된 사이트를 통해 보내는 데이터의 관리자는 사이트 소유자이며, Marea Studio는 소유자의 사이트를 운영하기 위해서만 그 데이터를 처리하는 수탁자입니다. 이 서비스는 만 13세 이상을 위한 것이며, 만 18세 미만은 유료 요금제를 포함해 부모 또는 보호자의 허락이 필요합니다.',
      privacy2Title: '계정 데이터',
      privacy2Body:
        '이메일, Google로 로그인한 경우 이름과 사진, 언어와 테마, 사이트와 그 버전, 업로드한 이미지, 팀, AI 크레딧과 한도 같은 사용 카운터, 로그인 시도 같은 보안 기록을 저장합니다. 각 로그인 세션은 접속한 네트워크 주소(IP)와 브라우저 식별 정보도 기록하며, 사용 한도를 위해 주소의 해시를 보관합니다. 이 데이터는 서비스 제공, 안전 유지, 법적 의무 이행에 사용합니다.',
      privacy3Title: '방문자 데이터',
      privacy3Body:
        '소유자가 앱을 켠 경우에만 게시된 사이트가 문의 메시지, 동의 문구와 시각이 있는 이메일 목록, 이름과 전화 또는 이메일이 있는 예약, 이름·직함·내용이 있는 후기, 이름·이메일·요금제·청구가 있는 요금제 구독자를 저장할 수 있습니다(구독 시 입력한 세금 서류는 Asaas로 전송되며 저희는 보관하지 않습니다). 방문 통계는 쿠키, IP 주소, 방문자 식별자가 없는 일별 카운터입니다. 방문자가 양식을 보내면 Cloudflare Turnstile이 봇이 아닌지 확인하기 위해 그 IP 주소를 받고, 네트워크 주소의 해시는 사용 한도에 쓰입니다.',
      privacy4Title: '보관 기간',
      privacy4Body:
        '문의 메시지는 180일간 보관됩니다. 예약은 날짜로부터 180일간 보관됩니다. 방문 통계는 190일간 보관됩니다. 이메일 목록, 후기, 요금제 구독자는 소유자가 삭제할 때까지 보관됩니다. 사이트를 삭제하면 그 데이터도 삭제되지만, 공급자의 백업에 있는 사본은 한동안 남을 수 있고 사이트 주소는 15일간 예약됩니다. 계정 데이터는 계정이 있는 동안 유지되며, 계정 삭제 요청은 아래 연락처를 통해 수작업으로 처리합니다.',
      privacy5Title: 'AI와 Google',
      privacy5Body:
        'AI 기능을 사용하면 입력한 텍스트와 답변에 필요한 페이지 내용(페이지에 복사된 후기 포함)이 Google의 Gemini API로 전송되며, 패널 도우미에 입력한 구독자 이름도 전송됩니다. Google 무료 요금제에서는 Google이 그 내용을 제품 개선에 사용할 수 있습니다. 방문자 메시지, 이메일 목록, 예약은 AI로 보내지 않습니다. 본인의 키를 연결하면 그 키에는 Google의 약관이 적용됩니다.',
      privacy6Title: '쿠키와 저장소',
      privacy6Body:
        '스튜디오는 로그인 상태를 유지하는 세션 쿠키(__Host-marea.session), 언어 쿠키(__Host-marea.locale), 테마 쿠키(__Host-marea.theme), 그리고 로그인 후 돌아갈 곳을 15분간 기억하는 쿠키(__Host-marea.next)를 사용합니다. 이메일로 받은 코드로 로그인할 때는 쿠키(__Host-marea.code)가 그 코드를 5분 동안 브라우저에 묶어 두고, Google로 로그인할 때는 수명이 짧은 쿠키 두 개(__Host-marea.state, __Host-marea.oauth_state)가 Google에서 돌아오는 과정을 위조로부터 보호합니다. 편집기는 레이아웃 설정을 브라우저 로컬 저장소에 보관합니다. 게시된 사이트는 방문자의 언어 선택을 쿠키에, 알림(쿠키, 쿠폰)을 닫았는지 여부를 로컬 저장소에 보관합니다. 방문 통계는 둘 다 사용하지 않습니다.',
      privacy7Title: '데이터가 거치는 곳',
      privacy7Body:
        '스튜디오와 사이트 호스팅, 데이터와 이미지 저장에는 Cloudflare, 로그인과 AI에는 Google, 이메일 발송에는 Resend, 양식의 봇 차단에는 Cloudflare Turnstile을 사용합니다. 사이트 요금제의 결제는 저희가 아닌 소유자 본인의 Asaas 계정을 거칩니다.',
      privacy8Title: '내 권리',
      privacy8Body:
        'LGPD와 유사한 법에 따라 데이터의 확인, 열람, 정정, 삭제, 이동을 요청하고, 사용에 반대하고, 동의를 철회할 수 있습니다. 게시된 사이트의 방문자는 사이트 소유자에게 요청해야 하며, 소유자는 패널에서 그 데이터를 내보내고 삭제할 수 있습니다. 계정에 관해서는 아래 연락처를 이용하세요.',
    },
    'zh-Hans': {
      back: '返回',
      contactTitle: '联系方式',
      contactBody:
        '联系及数据保护邮箱：marea-studio@plovatto.dev。关于数据访问、导出和删除的请求，将通过该邮箱答复。',
      termsTitle: '使用条款',
      terms1Title: '服务与您的账户',
      terms1Body:
        'Marea Studio 让您无需代码即可创建并发布页面。您通过发送到邮箱的验证码或 Google 账户登录，并对账户中发生的事情以及邮箱的安全负责。登录即表示您接受这些条款。本服务面向 13 岁及以上的人群；未满 18 岁者需要父母或监护人的许可，包括任何付费方案。',
      terms2Title: '您的内容',
      terms2Body:
        '您添加到网站的文字、图片和数据属于您。您仅为向您提供服务之目的，允许 Marea Studio 存储、处理和发布这些内容。您必须有权使用所添加的一切内容，不得发布任何违法、误导或侵犯他人权利的内容。',
      terms3Title: '访客数据',
      terms3Body:
        '如果您的网站收集访客数据（联系表单、邮件列表、预约、评价），您是这些数据的控制者，Marea Studio 是按隐私政策所述为您保存数据的处理者。您必须告知访客您如何处理其数据并回应其请求；面板提供导出和删除这些数据的工具。',
      terms4Title: '人工智能',
      terms4Body:
        'AI 功能使用 Google 的 Gemini。在 Google 的免费方案中，发送的内容可能被 Google 用于改进其产品，因此请勿在 AI 请求中放入机密或他人的个人数据。您可以连接自己的密钥，此时适用 Google 的条款。',
      terms5Title: '免费服务与限额',
      terms5Body:
        '服务免费，并设有使用限额，例如已发布的网站、AI 额度以及保存的消息和预约。限额和功能可能变化，服务按现状提供，不承诺不间断可用。',
      terms6Title: '终止与变更',
      terms6Body:
        '您可以随时删除网站或停止使用服务；删除网站会同时删除其数据。违反这些条款的账户可能被暂停。这些条款可能变更，现行版本始终在此页面。',
      privacyTitle: '隐私政策',
      privacy1Title: '谁来负责',
      privacy1Body:
        'Marea Studio 是创建账户者数据的控制者。对于访客通过已发布网站发送的数据，控制者是网站所有者，Marea Studio 是仅为维持所有者网站运行而处理这些数据的处理者。本服务面向 13 岁及以上的人群；未满 18 岁者需要父母或监护人的许可，包括任何付费方案。',
      privacy2Title: '您的账户数据',
      privacy2Body:
        '我们保存您的邮箱、使用 Google 登录时的姓名和头像、您的语言和主题、您的网站及其版本、您上传的图片、您的团队、AI 额度和限额等使用计数，以及登录尝试等安全记录。每次登录会话还会记录其来源的网络地址（IP）和浏览器标识，使用限额会保存该地址的哈希值。我们使用这些数据来提供服务、保障安全并履行法律义务。',
      privacy3Title: '访客数据',
      privacy3Body:
        '只有当所有者开启应用时，已发布的网站才可能保存联系消息、带有同意文本和时间的邮件列表条目、带有姓名及电话或邮箱的预约、带有姓名、职位和内容的评价，以及带有姓名、邮箱、方案和扣款的方案订阅者（订阅时填写的税务证件会发送给 Asaas，我们不保存）。访问统计是按日计数，不使用 Cookie、IP 地址或访客标识。访客提交表单时，Cloudflare Turnstile 会收到其 IP 地址以确认不是机器人，网络地址的哈希值用于使用限额。',
      privacy4Title: '保存多久',
      privacy4Body:
        '联系消息保存 180 天。预约在其日期后保存 180 天。访问统计保存 190 天。邮件列表条目、评价和方案订阅者保存到所有者删除为止。删除网站时其数据会被删除，但我们服务商备份中的副本可能会保留一段时间，网站地址会被保留 15 天。账户数据在账户存在期间保留，删除账户的请求通过下方联系方式人工处理。',
      privacy5Title: 'AI 与 Google',
      privacy5Body:
        '使用 AI 功能时，您输入的文字和回答所需的页面内容（包括已复制到页面中的评价）会发送到 Google 的 Gemini API；在面板助手中输入的订阅者姓名也会被发送。在 Google 的免费方案中，Google 可能将这些内容用于改进其产品。访客消息、邮件列表和预约不会发送给 AI。如果您连接自己的密钥，该密钥适用 Google 的条款。',
      privacy6Title: 'Cookie 与存储',
      privacy6Body:
        '工作室使用会话 Cookie 保持您的登录状态（__Host-marea.session）、语言 Cookie（__Host-marea.locale）、主题 Cookie（__Host-marea.theme），以及在 15 分钟内记住登录后返回位置的 Cookie（__Host-marea.next）。使用邮件验证码登录时，Cookie（__Host-marea.code）会将验证码在 5 分钟内绑定到您的浏览器；使用 Google 登录时，两个短期 Cookie（__Host-marea.state 和 __Host-marea.oauth_state）会保护从 Google 返回的过程，防止伪造。编辑器将您的布局偏好保存在浏览器本地存储中。已发布的网站将访客的语言选择保存在 Cookie 中，并在本地存储中记录某个提示（Cookie、优惠券）是否已关闭。访问统计两者都不使用。',
      privacy7Title: '数据经过哪些服务商',
      privacy7Body:
        '我们使用 Cloudflare 托管工作室和网站并存储数据和图片，使用 Google 进行登录和 AI，使用 Resend 发送邮件，使用 Cloudflare Turnstile 拦截表单中的机器人。网站方案的付款通过所有者自己的 Asaas 账户，而不是我们的账户。',
      privacy8Title: '您的权利',
      privacy8Body:
        '根据 LGPD 及类似法律，您可以请求确认、访问、更正、删除和转移您的数据，反对其使用，并撤回同意。已发布网站的访客应向网站所有者提出请求，所有者可在面板中导出和删除其数据。关于您的账户，请使用下方的联系方式。',
    },
  },
});

import { defineCatalog } from '../catalog.ts';

export const domains = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      title: 'Domínio próprio',
      link: 'Domínio próprio',
      intro:
        'Conecte um domínio que você já tem (até {max} por site). Depois de conectar, crie o registro de DNS indicado e aguarde: o sistema confere sozinho.',
      hostnameLabel: 'Seu domínio (por exemplo, www.minhaloja.com.br)',
      connect: 'Conectar domínio',
      none: 'Nenhum domínio conectado ainda.',
      statePending: 'Aguardando o DNS',
      stateActive: 'Conectado',
      stateError: 'Com problema',
      reasonDns:
        'O domínio não aponta para nós ou o registro TXT de prova não foi encontrado. Confira os dois registros no seu provedor de DNS.',
      reasonSsl: 'Não foi possível emitir o certificado de segurança. Tente verificar de novo.',
      reasonProvider:
        'O serviço de domínios recusou este endereço. Confira se ele está correto e tente verificar de novo.',
      dnsStep:
        'No seu provedor de DNS, crie um registro CNAME com o nome {host} e o valor {target}. Se o provedor não aceitar CNAME na raiz do domínio, use CNAME flattening ou ALIAS. A propagação pode levar de alguns minutos a algumas horas.',
      txtStep:
        'Crie também um registro TXT com o nome {name} e o valor {value}. Ele prova que o domínio é seu: sem ele o domínio não é ativado. Mantenha este registro: se você apagá-lo, o domínio deixa de funcionar.',
      check: 'Verificar agora',
      remove: 'Remover',
      unavailable:
        'A conexão de domínios próprios ainda não está ativada neste servidor. Use o endereço grátis por enquanto.',
      full: 'As vagas para domínio próprio esgotaram. Use o endereço grátis.',
    },
    en: {
      title: 'Custom domain',
      link: 'Custom domain',
      intro:
        'Connect a domain you already own (up to {max} per site). After connecting, create the DNS record shown and wait: the system checks on its own.',
      hostnameLabel: 'Your domain (for example, www.mystore.com)',
      connect: 'Connect domain',
      none: 'No domain connected yet.',
      statePending: 'Waiting for DNS',
      stateActive: 'Connected',
      stateError: 'Has a problem',
      reasonDns:
        'Your domain does not point to us, or the TXT proof record was not found. Check both records at your DNS provider.',
      reasonSsl: 'We could not issue the security certificate. Try checking again.',
      reasonProvider:
        'The domain service refused this address. Check that it is correct and try checking again.',
      dnsStep:
        'At your DNS provider, create a CNAME record with the name {host} and the value {target}. If your provider does not allow a CNAME at the domain root, use CNAME flattening or ALIAS. Propagation can take from a few minutes to a few hours.',
      txtStep:
        'Also create a TXT record with the name {name} and the value {value}. It proves the domain is yours: without it the domain is not activated. Keep this record: if you delete it, the domain stops working.',
      check: 'Check now',
      remove: 'Remove',
      unavailable:
        'Custom domains are not enabled on this server yet. Use the free address for now.',
      full: 'Custom domain slots are full. Use the free address.',
    },
    es: {
      title: 'Dominio propio',
      link: 'Dominio propio',
      intro:
        'Conecta un dominio que ya tengas (hasta {max} por sitio). Después de conectarlo, crea el registro DNS indicado y espera: el sistema lo comprueba solo.',
      hostnameLabel: 'Tu dominio (por ejemplo, www.mitienda.com)',
      connect: 'Conectar dominio',
      none: 'Todavía no hay ningún dominio conectado.',
      statePending: 'Esperando el DNS',
      stateActive: 'Conectado',
      stateError: 'Con problema',
      reasonDns:
        'Tu dominio no apunta hacia nosotros o no se encontró el registro TXT de prueba. Revisa ambos registros en tu proveedor de DNS.',
      reasonSsl: 'No se pudo emitir el certificado de seguridad. Intenta verificar de nuevo.',
      reasonProvider:
        'El servicio de dominios rechazó esta dirección. Comprueba que sea correcta e intenta verificar de nuevo.',
      dnsStep:
        'En tu proveedor de DNS, crea un registro CNAME con el nombre {host} y el valor {target}. Si tu proveedor no admite CNAME en la raíz del dominio, usa CNAME flattening o ALIAS. La propagación puede tardar de unos minutos a unas horas.',
      txtStep:
        'Crea también un registro TXT con el nombre {name} y el valor {value}. Demuestra que el dominio es tuyo: sin él el dominio no se activa. Conserva este registro: si lo borras, el dominio deja de funcionar.',
      check: 'Verificar ahora',
      remove: 'Quitar',
      unavailable:
        'Los dominios propios aún no están activados en este servidor. Usa la dirección gratuita por ahora.',
      full: 'Se agotaron los cupos de dominio propio. Usa la dirección gratuita.',
    },
    fr: {
      title: 'Domaine personnalisé',
      link: 'Domaine personnalisé',
      intro:
        'Connectez un domaine que vous possédez déjà (jusqu’à {max} par site). Une fois connecté, créez l’enregistrement DNS indiqué et patientez : le système vérifie tout seul.',
      hostnameLabel: 'Votre domaine (par exemple, www.maboutique.com)',
      connect: 'Connecter le domaine',
      none: 'Aucun domaine connecté pour l’instant.',
      statePending: 'En attente du DNS',
      stateActive: 'Connecté',
      stateError: 'Problème détecté',
      reasonDns:
        'Votre domaine ne pointe pas vers nous, ou l’enregistrement TXT de preuve est introuvable. Vérifiez les deux enregistrements chez votre fournisseur DNS.',
      reasonSsl: 'Impossible d’émettre le certificat de sécurité. Essayez de vérifier à nouveau.',
      reasonProvider:
        'Le service de domaines a refusé cette adresse. Vérifiez qu’elle est correcte et réessayez la vérification.',
      dnsStep:
        'Chez votre fournisseur DNS, créez un enregistrement CNAME avec le nom {host} et la valeur {target}. Si votre fournisseur n’accepte pas de CNAME à la racine du domaine, utilisez le CNAME flattening ou ALIAS. La propagation peut prendre de quelques minutes à quelques heures.',
      txtStep:
        'Créez aussi un enregistrement TXT avec le nom {name} et la valeur {value}. Il prouve que le domaine est à vous : sans lui, le domaine n’est pas activé. Conservez cet enregistrement : si vous le supprimez, le domaine cesse de fonctionner.',
      check: 'Vérifier maintenant',
      remove: 'Retirer',
      unavailable:
        'Les domaines personnalisés ne sont pas encore activés sur ce serveur. Utilisez l’adresse gratuite pour le moment.',
      full: 'Les places de domaine personnalisé sont épuisées. Utilisez l’adresse gratuite.',
    },
    de: {
      title: 'Eigene Domain',
      link: 'Eigene Domain',
      intro:
        'Verbinden Sie eine Domain, die Sie schon haben (bis zu {max} pro Website). Legen Sie danach den angezeigten DNS-Eintrag an und warten Sie: Das System prüft selbstständig.',
      hostnameLabel: 'Ihre Domain (zum Beispiel www.meinshop.de)',
      connect: 'Domain verbinden',
      none: 'Noch keine Domain verbunden.',
      statePending: 'Wartet auf DNS',
      stateActive: 'Verbunden',
      stateError: 'Problem',
      reasonDns:
        'Ihre Domain zeigt nicht auf uns, oder der TXT-Nachweis wurde nicht gefunden. Prüfen Sie beide Einträge bei Ihrem DNS-Anbieter.',
      reasonSsl: 'Das Sicherheitszertifikat konnte nicht ausgestellt werden. Prüfen Sie erneut.',
      reasonProvider:
        'Der Domain-Dienst hat diese Adresse abgelehnt. Prüfen Sie, ob sie stimmt, und prüfen Sie erneut.',
      dnsStep:
        'Legen Sie bei Ihrem DNS-Anbieter einen CNAME-Eintrag mit dem Namen {host} und dem Wert {target} an. Erlaubt Ihr Anbieter keinen CNAME an der Domain-Wurzel, nutzen Sie CNAME-Flattening oder ALIAS. Die Verbreitung kann einige Minuten bis einige Stunden dauern.',
      txtStep:
        'Legen Sie außerdem einen TXT-Eintrag mit dem Namen {name} und dem Wert {value} an. Er belegt, dass die Domain Ihnen gehört: ohne ihn wird die Domain nicht aktiviert. Behalten Sie diesen Eintrag: Wenn Sie ihn löschen, funktioniert die Domain nicht mehr.',
      check: 'Jetzt prüfen',
      remove: 'Entfernen',
      unavailable:
        'Eigene Domains sind auf diesem Server noch nicht aktiviert. Nutzen Sie vorerst die kostenlose Adresse.',
      full: 'Die Plätze für eigene Domains sind belegt. Nutzen Sie die kostenlose Adresse.',
    },
    it: {
      title: 'Dominio personalizzato',
      link: 'Dominio personalizzato',
      intro:
        'Collega un dominio che hai già (fino a {max} per sito). Dopo il collegamento, crea il record DNS indicato e attendi: il sistema controlla da solo.',
      hostnameLabel: 'Il tuo dominio (ad esempio www.mionegozio.it)',
      connect: 'Collega dominio',
      none: 'Nessun dominio collegato.',
      statePending: 'In attesa del DNS',
      stateActive: 'Collegato',
      stateError: 'Con problemi',
      reasonDns:
        'Il tuo dominio non punta a noi, oppure il record TXT di prova non è stato trovato. Controlla entrambi i record presso il tuo provider DNS.',
      reasonSsl:
        'Non è stato possibile emettere il certificato di sicurezza. Riprova a verificare.',
      reasonProvider:
        'Il servizio dei domini ha rifiutato questo indirizzo. Controlla che sia corretto e riprova a verificare.',
      dnsStep:
        'Presso il tuo provider DNS, crea un record CNAME con il nome {host} e il valore {target}. Se il provider non accetta un CNAME alla radice del dominio, usa il CNAME flattening o ALIAS. La propagazione può richiedere da pochi minuti a qualche ora.',
      txtStep:
        'Crea anche un record TXT con il nome {name} e il valore {value}. Dimostra che il dominio è tuo: senza di esso il dominio non viene attivato. Mantieni questo record: se lo elimini, il dominio smette di funzionare.',
      check: 'Verifica ora',
      remove: 'Rimuovi',
      unavailable:
        'I domini personalizzati non sono ancora attivi su questo server. Per ora usa l’indirizzo gratuito.',
      full: 'I posti per i domini personalizzati sono esauriti. Usa l’indirizzo gratuito.',
    },
    nl: {
      title: 'Eigen domein',
      link: 'Eigen domein',
      intro:
        'Koppel een domein dat je al hebt (tot {max} per site). Maak daarna het getoonde DNS-record aan en wacht: het systeem controleert zelf.',
      hostnameLabel: 'Je domein (bijvoorbeeld www.mijnwinkel.nl)',
      connect: 'Domein koppelen',
      none: 'Nog geen domein gekoppeld.',
      statePending: 'Wacht op DNS',
      stateActive: 'Gekoppeld',
      stateError: 'Probleem',
      reasonDns:
        'Je domein verwijst niet naar ons, of het TXT-bewijsrecord is niet gevonden. Controleer beide records bij je DNS-provider.',
      reasonSsl: 'Het beveiligingscertificaat kon niet worden uitgegeven. Controleer opnieuw.',
      reasonProvider:
        'De domeindienst heeft dit adres geweigerd. Controleer of het klopt en controleer opnieuw.',
      dnsStep:
        'Maak bij je DNS-provider een CNAME-record aan met de naam {host} en de waarde {target}. Staat je provider geen CNAME op de root van het domein toe, gebruik dan CNAME-flattening of ALIAS. Doorvoeren kan enkele minuten tot enkele uren duren.',
      txtStep:
        'Maak ook een TXT-record aan met de naam {name} en de waarde {value}. Het bewijst dat het domein van jou is: zonder dit record wordt het domein niet geactiveerd. Bewaar dit record: als je het verwijdert, werkt het domein niet meer.',
      check: 'Nu controleren',
      remove: 'Verwijderen',
      unavailable:
        'Eigen domeinen zijn op deze server nog niet ingeschakeld. Gebruik voorlopig het gratis adres.',
      full: 'De plekken voor eigen domeinen zijn vol. Gebruik het gratis adres.',
    },
    pl: {
      title: 'Własna domena',
      link: 'Własna domena',
      intro:
        'Podłącz domenę, którą już masz (do {max} na stronę). Po podłączeniu utwórz podany rekord DNS i poczekaj: system sprawdza sam.',
      hostnameLabel: 'Twoja domena (na przykład www.mojsklep.pl)',
      connect: 'Podłącz domenę',
      none: 'Żadna domena nie jest jeszcze podłączona.',
      statePending: 'Czeka na DNS',
      stateActive: 'Podłączona',
      stateError: 'Problem',
      reasonDns:
        'Twoja domena nie wskazuje na nas albo nie znaleziono rekordu TXT z dowodem. Sprawdź oba rekordy u dostawcy DNS.',
      reasonSsl: 'Nie udało się wystawić certyfikatu bezpieczeństwa. Spróbuj sprawdzić ponownie.',
      reasonProvider:
        'Usługa domen odrzuciła ten adres. Sprawdź, czy jest poprawny, i spróbuj ponownie.',
      dnsStep:
        'U dostawcy DNS utwórz rekord CNAME o nazwie {host} i wartości {target}. Jeśli dostawca nie pozwala na CNAME w korzeniu domeny, użyj CNAME flattening lub ALIAS. Propagacja może trwać od kilku minut do kilku godzin.',
      txtStep:
        'Utwórz też rekord TXT o nazwie {name} i wartości {value}. Dowodzi on, że domena należy do Ciebie: bez niego domena nie zostanie aktywowana. Zachowaj ten rekord: jeśli go usuniesz, domena przestanie działać.',
      check: 'Sprawdź teraz',
      remove: 'Usuń',
      unavailable:
        'Własne domeny nie są jeszcze włączone na tym serwerze. Na razie użyj darmowego adresu.',
      full: 'Miejsca na własne domeny się skończyły. Użyj darmowego adresu.',
    },
    tr: {
      title: 'Özel alan adı',
      link: 'Özel alan adı',
      intro:
        'Zaten sahip olduğunuz bir alan adını bağlayın (site başına en fazla {max}). Bağladıktan sonra gösterilen DNS kaydını oluşturun ve bekleyin: sistem kendiliğinden kontrol eder.',
      hostnameLabel: 'Alan adınız (örneğin www.magazam.com)',
      connect: 'Alan adını bağla',
      none: 'Henüz bağlı bir alan adı yok.',
      statePending: 'DNS bekleniyor',
      stateActive: 'Bağlandı',
      stateError: 'Sorun var',
      reasonDns:
        'Alan adınız bize yönlenmiyor ya da kanıt TXT kaydı bulunamadı. DNS sağlayıcınızdaki iki kaydı da kontrol edin.',
      reasonSsl: 'Güvenlik sertifikası düzenlenemedi. Tekrar kontrol etmeyi deneyin.',
      reasonProvider:
        'Alan adı hizmeti bu adresi reddetti. Doğru olduğundan emin olun ve tekrar kontrol edin.',
      dnsStep:
        'DNS sağlayıcınızda adı {host}, değeri {target} olan bir CNAME kaydı oluşturun. Sağlayıcınız alan adının kökünde CNAME kabul etmiyorsa CNAME flattening veya ALIAS kullanın. Yayılma birkaç dakikadan birkaç saate kadar sürebilir.',
      txtStep:
        'Ayrıca adı {name}, değeri {value} olan bir TXT kaydı oluşturun. Alan adının size ait olduğunu kanıtlar: bu kayıt olmadan alan adı etkinleştirilmez. Bu kaydı silmeyin: silerseniz alan adı çalışmayı durdurur.',
      check: 'Şimdi kontrol et',
      remove: 'Kaldır',
      unavailable:
        'Özel alan adları bu sunucuda henüz etkin değil. Şimdilik ücretsiz adresi kullanın.',
      full: 'Özel alan adı kontenjanı doldu. Ücretsiz adresi kullanın.',
    },
    ja: {
      title: '独自ドメイン',
      link: '独自ドメイン',
      intro:
        'すでにお持ちのドメインを接続します（1サイトにつき最大{max}件）。接続したら、表示されたDNSレコードを作成してお待ちください。システムが自動で確認します。',
      hostnameLabel: 'ドメイン（例：www.mystore.com）',
      connect: 'ドメインを接続',
      none: 'まだ接続されたドメインはありません。',
      statePending: 'DNSを待っています',
      stateActive: '接続済み',
      stateError: '問題あり',
      reasonDns:
        'ドメインがこちらを指していないか、証明用のTXTレコードが見つかりません。DNSプロバイダーで両方のレコードを確認してください。',
      reasonSsl: 'セキュリティ証明書を発行できませんでした。もう一度確認してください。',
      reasonProvider:
        'ドメインサービスがこのアドレスを受け付けませんでした。内容を確認して、もう一度確認してください。',
      dnsStep:
        'DNSプロバイダーで、名前を {host}、値を {target} にしたCNAMEレコードを作成してください。ドメインのルートでCNAMEを使えない場合は、CNAME flatteningまたはALIASを使います。反映には数分から数時間かかることがあります。',
      txtStep:
        '名前を {name}、値を {value} にしたTXTレコードも作成してください。ドメインがあなたのものである証明になります。これがないとドメインは有効になりません。このレコードは残しておいてください。削除するとドメインが動作しなくなります。',
      check: '今すぐ確認',
      remove: '削除',
      unavailable:
        '独自ドメインはこのサーバーではまだ有効になっていません。今は無料のアドレスをご利用ください。',
      full: '独自ドメインの空きがなくなりました。無料のアドレスをご利用ください。',
    },
    ko: {
      title: '사용자 도메인',
      link: '사용자 도메인',
      intro:
        '이미 가지고 있는 도메인을 연결하세요(사이트당 최대 {max}개). 연결한 뒤 표시된 DNS 레코드를 만들고 기다리면 시스템이 알아서 확인합니다.',
      hostnameLabel: '내 도메인(예: www.mystore.com)',
      connect: '도메인 연결',
      none: '아직 연결된 도메인이 없습니다.',
      statePending: 'DNS 대기 중',
      stateActive: '연결됨',
      stateError: '문제 있음',
      reasonDns:
        '도메인이 우리 쪽을 가리키지 않거나 증명용 TXT 레코드를 찾지 못했습니다. DNS 제공업체에서 두 레코드를 모두 확인하세요.',
      reasonSsl: '보안 인증서를 발급하지 못했습니다. 다시 확인해 보세요.',
      reasonProvider:
        '도메인 서비스가 이 주소를 거부했습니다. 주소가 맞는지 확인한 뒤 다시 확인해 보세요.',
      dnsStep:
        'DNS 제공업체에서 이름이 {host}이고 값이 {target}인 CNAME 레코드를 만드세요. 제공업체가 도메인 루트의 CNAME을 지원하지 않으면 CNAME flattening이나 ALIAS를 사용하세요. 반영에는 몇 분에서 몇 시간이 걸릴 수 있습니다.',
      txtStep:
        '이름이 {name}이고 값이 {value}인 TXT 레코드도 만드세요. 도메인이 내 것임을 증명하며, 없으면 도메인이 활성화되지 않습니다. 이 레코드는 그대로 두세요. 삭제하면 도메인이 작동하지 않습니다.',
      check: '지금 확인',
      remove: '삭제',
      unavailable:
        '이 서버에서는 아직 사용자 도메인을 사용할 수 없습니다. 지금은 무료 주소를 사용하세요.',
      full: '사용자 도메인 자리가 모두 찼습니다. 무료 주소를 사용하세요.',
    },
    'zh-Hans': {
      title: '自有域名',
      link: '自有域名',
      intro:
        '绑定你已经拥有的域名（每个网站最多 {max} 个）。绑定后，请创建下方显示的 DNS 记录并等待，系统会自动检查。',
      hostnameLabel: '你的域名（例如 www.mystore.com）',
      connect: '绑定域名',
      none: '还没有绑定任何域名。',
      statePending: '等待 DNS 生效',
      stateActive: '已连接',
      stateError: '有问题',
      reasonDns:
        '你的域名未指向我们，或未找到用于证明的 TXT 记录。请在 DNS 服务商处检查这两条记录。',
      reasonSsl: '无法签发安全证书。请再检查一次。',
      reasonProvider: '域名服务拒绝了此地址。请确认地址正确后再检查一次。',
      dnsStep:
        '在你的 DNS 服务商处创建一条 CNAME 记录，名称为 {host}，值为 {target}。如果服务商不支持在域名根部使用 CNAME，请使用 CNAME flattening 或 ALIAS。生效可能需要几分钟到几小时。',
      txtStep:
        '另外请创建一条 TXT 记录，名称为 {name}，值为 {value}。它用于证明该域名属于你，没有它域名不会被激活。请保留此记录：删除后域名将停止工作。',
      check: '立即检查',
      remove: '移除',
      unavailable: '此服务器尚未启用自有域名。目前请使用免费地址。',
      full: '自有域名名额已满，请使用免费地址。',
    },
  },
});

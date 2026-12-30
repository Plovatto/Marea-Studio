import { defineCatalog } from '../catalog.ts';

export const errors = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      'email.invalid': 'Informe um e-mail válido.',
      'captcha.failed': 'Não foi possível confirmar que você não é um robô. Tente de novo.',
      'request.rate_limited': 'Muitos pedidos. Espere um pouco e tente de novo.',
      'code.daily_limit': 'O envio de códigos atingiu o limite de hoje. Use "Entrar com Google".',
      'code.send_failed': 'Não foi possível enviar o código agora. Tente de novo ou use o Google.',
      'code.invalid': 'Código incorreto.',
      'code.expired': 'Este código expirou. Peça um novo.',
      'code.too_many_attempts': 'Muitas tentativas erradas. Peça um novo código.',
      'google.failed': 'Não foi possível entrar com o Google.',
      'delete.confirmation_mismatch':
        'O texto digitado não confere com o nome ou o endereço do site.',
      'delete.daily_limit': 'Você já apagou {max} sites hoje. Tente de novo amanhã.',
      'delete.incomplete': 'Ainda restam arquivos a remover. Tente apagar de novo.',
      'delete.live_subscribers':
        'Assinantes com cobrança ativa: {count}. Apagar o site não cancela as assinaturas no Asaas, e as cobranças continuam. Confirme que entende para apagar mesmo assim.',
      'image.invalid': 'Este arquivo não é uma imagem que dá para usar. Envie JPG, PNG ou WebP.',
      'image.too_large': 'A imagem é grande demais. Tente uma menor.',
      'image.daily_limit': 'Você já enviou {max} imagens hoje. Tente de novo amanhã.',
      'slug.change_too_soon':
        'O endereço só pode mudar uma vez a cada 30 dias. Dias até a próxima troca: {days}.',
      'slug.change_daily_limit':
        'Você já trocou o endereço {max} vezes hoje. Tente de novo amanhã.',
      'address.incomplete': 'O novo endereço ainda não ficou pronto. Tente salvar de novo.',
      'image.limit_reached':
        'Este site chegou ao limite de {max} imagens. Imagens que não estão na página nem no site publicado são apagadas depois de 1 dia.',
      'image.storage_full':
        'As imagens deste site chegaram ao limite de {max} MB. Imagens que não estão na página nem no site publicado são apagadas depois de 1 dia.',
      'request.invalid': 'Pedido inválido. Recarregue a página e tente de novo.',
      'request.forbidden': 'Este pedido não foi permitido.',
      'ai.exhausted':
        'A IA chegou ao limite de hoje. Volte amanhã ou conecte sua chave do Gemini. Você pode continuar editando à mão.',
      'ai.own_key_exhausted':
        'Sua chave do Gemini chegou ao limite de hoje no Google. Volte amanhã ou continue editando à mão.',
      'asaas.key_rejected':
        'O Asaas recusou a sua chave. Confira a chave e o ambiente (sandbox ou produção).',
      'asaas.unavailable': 'O Asaas não respondeu agora. Tente de novo em instantes.',
      'team.daily_limit': 'O envio de convites atingiu o limite de hoje. Tente amanhã.',
      'team.send_failed': 'Não foi possível enviar o convite agora. Tente de novo em instantes.',
      'team.name_has_link':
        'O nome do site tem um endereço de internet. Troque o nome do site para enviar convites.',
      'team.already_member': 'Esta pessoa já faz parte da equipe.',
      'team.invitation_invalid':
        'Este convite não é válido, expirou ou foi feito para outro e-mail.',
      'subscribe.unavailable': 'Este site não está aceitando assinaturas agora.',
      'subscribe.duplicate': 'Já existe uma assinatura ativa com este e-mail.',
      'contact.unavailable': 'Este site não está recebendo mensagens agora.',
      'contact.stale': 'O formulário mudou. Recarregue a página e envie de novo.',
      'contact.inbox_full': 'A caixa de mensagens deste site está cheia. Tente de novo mais tarde.',
      'translation.output_invalid': 'A tradução desse campo veio inválida e ficou pendente.',
      'translation.language_incomplete':
        'O idioma só fica público quando todos os campos estão traduzidos.',
      'translation.batch_limit':
        'Muitas chamadas de tradução em uma só publicação. Publique de novo para continuar.',
      'panel.state_invalid': 'Esta ação não é possível no estado atual. Atualize a página.',
      'panel.due_date_changed':
        'A data de vencimento mudou depois que esta ação foi preparada. Atualize a página e confira.',
      'subscribe.rejected': 'O Asaas recusou os dados. Confira o CPF ou CNPJ e tente de novo.',
      'ai.unavailable':
        'A IA não respondeu agora. Tente de novo em instantes. Você pode continuar editando à mão.',
      'ai.key_rejected':
        'O Google recusou a sua chave do Gemini. Confira a chave ou conecte outra.',
      'ai.blocked': 'A IA recusou este pedido. Tente escrever de outro jeito.',
      'ai.tool_unknown': 'A IA pediu uma ação que não existe. Nada foi alterado.',
      'ai.tool_args_invalid': 'A IA enviou uma alteração com valores inválidos. Nada foi alterado.',
      'ai.tool_target_missing': 'A IA apontou algo que não está nesta página. Nada foi alterado.',
      'ai.tool_rejected': 'A alteração da IA quebraria uma regra da página e não foi aplicada.',
      'ai.catalog_full': 'Este catálogo está cheio. Apague um estilo só seu para criar outro.',
      'ai.stale':
        'A página mudou enquanto a IA trabalhava, então a alteração não foi aplicada. Tente de novo.',
      'ai.tool_limit': 'A IA pediu alterações demais de uma vez. As extras não foram aplicadas.',
      'ai.quota_reached':
        'Seus créditos de IA de hoje acabaram. Volte amanhã ou continue editando à mão.',
      'ai.request_conflict': 'Este pedido já foi feito com outra ação. Tente de novo.',
      'ai.replace_confirm':
        'Este site já tem conteúdo. Confirme que quer trocar a página atual pela nova.',
      'ai.busy': 'Já existe uma página sendo criada. Espere ela terminar.',
      'ai.description_unclear':
        'Não ficou claro qual é o negócio ou projeto. Conte o que você oferece e para quem, e tente de novo.',
      'ai.request_unsupported':
        'A descrição não pede uma página sobre um negócio ou projeto. Descreva o site que você quer e tente de novo.',
      'ai.answer_invalid':
        'A resposta da IA não pôde ser usada e nada foi alterado. Tente de novo ou edite à mão.',
      'booking.unavailable': 'Este site não está aceitando agendamentos agora.',
      'booking.stale': 'As opções de agendamento mudaram. Recarregue a página e tente de novo.',
      'booking.taken': 'Esse horário acabou de ser ocupado. Escolha outro horário.',
      'booking.not_offered': 'Esse horário não está mais disponível. Escolha outro horário.',
      'booking.full': 'Não há mais agendamentos disponíveis hoje neste site. Tente amanhã.',
      'booking.changed':
        'Este agendamento mudou desde que você abriu a lista. A lista foi atualizada: confira e tente de novo.',
      'booking.expired':
        'Este pedido expirou, pois ficou mais de 48 horas sem resposta. Ele não segura mais o horário.',
      'booking.start_passed': 'O horário deste pedido já passou. Não dá mais para aprovar.',
      'statistics.unavailable': 'Este site não está contando visitas agora.',
      'testimonial.unavailable': 'Este site não está recebendo depoimentos agora.',
      'testimonial.stale': 'O formulário mudou. Recarregue a página e tente de novo.',
      'testimonial.changed':
        'Este depoimento mudou desde que você abriu a lista. Recarregue a página e confira.',
      'testimonial.full':
        'Há muitos depoimentos aguardando revisão neste site. Tente de novo mais tarde.',
      'newsletter.unavailable': 'Este site não está aceitando inscrições agora.',
      'newsletter.stale': 'O formulário de inscrição mudou. Recarregue a página e tente de novo.',
      'newsletter.full': 'A lista deste site está cheia. Tente de novo mais tarde.',
      'error.unexpected': 'Algo deu errado. Tente de novo.',
      'name.invalid': 'Informe um nome com até 60 caracteres.',
      'slug.invalid':
        'Use de 3 a 32 letras minúsculas, números ou hífens, sem hífen no início, no fim ou repetido.',
      'slug.reserved': 'Este endereço é reservado. Escolha outro.',
      'slug.taken': 'Este endereço já está em uso. Escolha outro.',
      'site.limit_reached': 'Você já tem {max} sites, o limite do seu plano.',
      'site.not_found': 'Este site não existe.',
      'site.suspended': 'Este site foi suspenso. Fale com o suporte.',
      'site.update_required':
        'Este site usa um formato mais novo do que esta versão do editor consegue abrir. Recarregue a página em alguns minutos.',
      'draft.conflict': 'Este site foi salvo em outra aba. Recarregue para continuar.',
      'draft.too_large': 'O site ficou grande demais para salvar.',
      'draft.style_too_large':
        'O estilo dos elementos passou do limite do site. Tire algum efeito e tente de novo.',
      'publish.no_visible_section': 'Deixe pelo menos uma seção visível para publicar.',
      'publish.font_missing_glyphs': 'Troque a fonte: ela não tem letras que o idioma do site usa.',
      'publish.too_soon': 'Aguarde alguns segundos antes de publicar de novo.',
      'unpublish.too_soon': 'Aguarde alguns segundos antes de despublicar de novo.',
      'unpublish.daily_limit': 'Você já despublicou {max} vezes hoje. Tente de novo amanhã.',
      'publish.daily_limit': 'Você já publicou {max} vezes hoje. Tente de novo amanhã.',
      'address.daily_limit':
        'Hoje não dá mais para criar ou trocar endereços. Tente de novo amanhã.',
      'assistant.notice_required': 'Leia e aceite o aviso antes de usar o assistente.',
      'assistant.daily_limit':
        'Sua equipe chegou ao limite do assistente por hoje. Tente de novo amanhã.',
      'assistant.not_understood':
        'Não consegui entender. Tente perguntar sobre assinantes, cobranças, mensagens ou a lista de contatos.',
      'assistant.owner_unavailable':
        'O assistente não pode responder agora por causa dos limites de IA do site. Fale com o dono do site.',
      'domain.invalid':
        'Informe só o endereço do domínio, como www.minhaloja.com.br, sem https:// nem barras.',
      'domain.limit_site': 'Cada site pode ter até {max} domínios próprios.',
      'domain.limit_full': 'As vagas para domínio próprio esgotaram. Use o endereço grátis.',
      'domain.daily_limit': 'Você já conectou {max} domínios hoje. Tente de novo amanhã.',
      'domain.unavailable':
        'Não foi possível falar com o serviço de domínios agora. Tente de novo em instantes.',
    },
    en: {
      'email.invalid': 'Enter a valid e-mail.',
      'captcha.failed': 'We could not confirm that you are not a robot. Try again.',
      'request.rate_limited': 'Too many requests. Wait a little and try again.',
      'code.daily_limit': 'Code e-mails reached today’s limit. Use "Sign in with Google".',
      'code.send_failed': 'We could not send the code now. Try again or use Google.',
      'code.invalid': 'Wrong code.',
      'code.expired': 'This code has expired. Ask for a new one.',
      'code.too_many_attempts': 'Too many wrong attempts. Ask for a new code.',
      'google.failed': 'We could not sign you in with Google.',
      'delete.confirmation_mismatch': 'The text you typed does not match the site name or address.',
      'delete.daily_limit': 'You already deleted {max} sites today. Try again tomorrow.',
      'delete.incomplete': 'Some files are still being removed. Try deleting again.',
      'delete.live_subscribers':
        'Subscribers with active billing: {count}. Deleting the site does not cancel their subscriptions in Asaas, so they keep being charged. Confirm you understand to delete anyway.',
      'image.invalid': 'This file is not an image we can use. Send a JPG, PNG or WebP.',
      'image.too_large': 'The image is too large. Try a smaller one.',
      'image.daily_limit': 'You already uploaded {max} images today. Try again tomorrow.',
      'slug.change_too_soon':
        'The address can change only once every 30 days. Days until the next change: {days}.',
      'slug.change_daily_limit':
        'You already changed the address {max} times today. Try again tomorrow.',
      'address.incomplete': 'The new address is not ready yet. Try saving again.',
      'image.limit_reached':
        'This site reached its limit of {max} images. Images used neither on the page nor on the published site are deleted after a day.',
      'image.storage_full':
        "This site's images reached their limit of {max} MB. Images used neither on the page nor on the published site are deleted after a day.",
      'request.invalid': 'Invalid request. Reload the page and try again.',
      'request.forbidden': 'This request is not allowed.',
      'ai.exhausted':
        'The AI reached its limit for today. Come back tomorrow or connect your Gemini key. You can keep editing by hand.',
      'ai.own_key_exhausted':
        'Your Gemini key reached its Google limit for today. Come back tomorrow or keep editing by hand.',
      'asaas.key_rejected':
        'Asaas refused your key. Check the key and the environment (sandbox or production).',
      'asaas.unavailable': 'Asaas did not answer right now. Try again in a moment.',
      'team.daily_limit': "Invitations reached today's limit. Try again tomorrow.",
      'team.send_failed': 'The invitation could not be sent right now. Try again in a moment.',
      'team.name_has_link':
        'The site name contains a web address. Rename the site to send invitations.',
      'team.already_member': 'This person is already on the team.',
      'team.invitation_invalid':
        'This invitation is not valid, has expired or was made for another e-mail.',
      'subscribe.unavailable': 'This site is not taking subscriptions right now.',
      'subscribe.duplicate': 'There is already an active subscription with this e-mail.',
      'contact.unavailable': 'This site is not receiving messages right now.',
      'contact.stale': 'The form has changed. Reload the page and send it again.',
      'contact.inbox_full': 'This site’s inbox is full. Try again later.',
      'translation.output_invalid':
        'The translation of this field came back invalid and stays pending.',
      'translation.language_incomplete':
        'A language goes public only when every field is translated.',
      'translation.batch_limit':
        'Too many translation requests in one publish. Publish again to continue.',
      'panel.state_invalid': 'This action is not possible in the current state. Reload the page.',
      'panel.due_date_changed':
        'The due date changed after this action was prepared. Reload the page and check it.',
      'subscribe.rejected': 'Asaas refused the details. Check the CPF or CNPJ and try again.',
      'ai.unavailable':
        'The AI did not answer just now. Try again in a moment. You can keep editing by hand.',
      'ai.key_rejected': 'Google refused your Gemini key. Check the key or connect another one.',
      'ai.blocked': 'The AI refused this request. Try wording it another way.',
      'ai.tool_unknown': 'The AI asked for an action that does not exist. Nothing was changed.',
      'ai.tool_args_invalid': 'The AI sent a change with invalid values. Nothing was changed.',
      'ai.tool_target_missing':
        'The AI pointed to something that is not on this page. Nothing was changed.',
      'ai.tool_rejected': 'The AI change would break a page rule, so it was not applied.',
      'ai.catalog_full': 'This catalog is full. Delete one of your styles to create another.',
      'ai.stale':
        'The page changed while the AI was working, so its change was not applied. Try again.',
      'ai.tool_limit':
        'The AI asked for too many changes at once. The extra ones were not applied.',
      'ai.quota_reached':
        'You have used all your AI credits for today. Come back tomorrow or keep editing by hand.',
      'ai.request_conflict': 'This request was already made with another action. Try again.',
      'ai.replace_confirm':
        'This site already has content. Confirm that you want to replace the current page with the new one.',
      'ai.busy': 'A page is already being created. Wait for it to finish.',
      'ai.description_unclear':
        'It is not clear what the business or project is. Tell us what you offer and to whom, and try again.',
      'ai.request_unsupported':
        'The description does not ask for a page about a business or project. Describe the site you want and try again.',
      'ai.answer_invalid':
        'The AI answer could not be used and nothing was changed. Try again or edit by hand.',
      'booking.unavailable': 'This site is not taking bookings right now.',
      'booking.stale': 'The booking options have changed. Reload the page and try again.',
      'booking.taken': 'That time was just taken. Pick another time.',
      'booking.not_offered': 'That time is no longer available. Pick another time.',
      'booking.full': 'No more bookings can be made on this site today. Try again tomorrow.',
      'booking.changed':
        'This booking changed since you opened the list. The list was refreshed: check it and try again.',
      'booking.expired':
        'This request expired after more than 48 hours without an answer. It no longer holds the time.',
      'booking.start_passed':
        'The start time of this request has already passed. It can no longer be approved.',
      'statistics.unavailable': 'This site is not counting visits right now.',
      'testimonial.unavailable': 'This site is not accepting testimonials right now.',
      'testimonial.stale': 'The form has changed. Reload the page and try again.',
      'testimonial.changed':
        'This testimonial changed since you opened the list. Reload the page and check it.',
      'testimonial.full': 'This site has many testimonials waiting for review. Try again later.',
      'newsletter.unavailable': 'This site is not accepting sign-ups right now.',
      'newsletter.stale': 'The sign-up form has changed. Reload the page and try again.',
      'newsletter.full': 'This site’s list is full. Try again later.',
      'error.unexpected': 'Something went wrong. Try again.',
      'name.invalid': 'Enter a name with up to 60 characters.',
      'slug.invalid':
        'Use 3 to 32 lowercase letters, numbers or hyphens, with no hyphen at the start, at the end or twice in a row.',
      'slug.reserved': 'This address is reserved. Choose another one.',
      'slug.taken': 'This address is already in use. Choose another one.',
      'site.limit_reached': 'You already have {max} sites, the limit of your plan.',
      'site.not_found': 'This site does not exist.',
      'site.suspended': 'This site is suspended. Contact support.',
      'site.update_required':
        'This site uses a newer format than this version of the editor can open. Reload the page in a few minutes.',
      'draft.conflict': 'This site was saved in another tab. Reload to continue.',
      'draft.too_large': 'The site is too large to save.',
      'draft.style_too_large':
        'The element styles are over the limit for one site. Remove an effect and try again.',
      'publish.no_visible_section': 'Keep at least one section visible to publish.',
      'publish.font_missing_glyphs': 'Change the font: it lacks letters the site language uses.',
      'publish.too_soon': 'Wait a few seconds before publishing again.',
      'unpublish.too_soon': 'Wait a few seconds before unpublishing again.',
      'unpublish.daily_limit': 'You already unpublished {max} times today. Try again tomorrow.',
      'publish.daily_limit': 'You already published {max} times today. Try again tomorrow.',
      'address.daily_limit':
        'No more addresses can be created or changed today. Try again tomorrow.',
      'assistant.notice_required': 'Read and accept the notice before using the assistant.',
      'assistant.daily_limit':
        'Your team reached the assistant limit for today. Try again tomorrow.',
      'assistant.not_understood':
        'I could not understand that. Try asking about subscribers, charges, messages or the mailing list.',
      'assistant.owner_unavailable':
        "The assistant cannot answer right now because of the site's AI limits. Ask the site owner.",
      'domain.invalid':
        'Enter only the domain name, like www.mystore.com, without https:// or slashes.',
      'domain.limit_site': 'Each site can have up to {max} custom domains.',
      'domain.limit_full': 'Custom domain slots are full. Use the free address.',
      'domain.daily_limit': 'You already connected {max} domains today. Try again tomorrow.',
      'domain.unavailable':
        'We could not reach the domain service right now. Try again in a moment.',
    },
    es: {
      'email.invalid': 'Escribe un correo válido.',
      'captcha.failed': 'No pudimos confirmar que no eres un robot. Inténtalo de nuevo.',
      'request.rate_limited': 'Demasiadas solicitudes. Espera un poco e inténtalo de nuevo.',
      'code.daily_limit': 'El envío de códigos llegó al límite de hoy. Usa "Entrar con Google".',
      'code.send_failed': 'No pudimos enviar el código ahora. Inténtalo de nuevo o usa Google.',
      'code.invalid': 'Código incorrecto.',
      'code.expired': 'Este código ha caducado. Pide uno nuevo.',
      'code.too_many_attempts': 'Demasiados intentos fallidos. Pide un código nuevo.',
      'google.failed': 'No pudimos entrar con Google.',
      'delete.confirmation_mismatch':
        'El texto escrito no coincide con el nombre ni con la dirección del sitio.',
      'delete.daily_limit': 'Ya eliminaste {max} sitios hoy. Inténtalo mañana.',
      'delete.incomplete': 'Aún quedan archivos por eliminar. Vuelve a intentar eliminar el sitio.',
      'delete.live_subscribers':
        'Suscriptores con cobro activo: {count}. Eliminar el sitio no cancela sus suscripciones en Asaas y los cobros continúan. Confirma que lo entiendes para eliminarlo igualmente.',
      'image.invalid': 'Este archivo no es una imagen que podamos usar. Envía un JPG, PNG o WebP.',
      'image.too_large': 'La imagen es demasiado grande. Prueba con una más pequeña.',
      'image.daily_limit': 'Ya subiste {max} imágenes hoy. Inténtalo mañana.',
      'slug.change_too_soon':
        'La dirección solo puede cambiar una vez cada 30 días. Días hasta el próximo cambio: {days}.',
      'slug.change_daily_limit': 'Ya cambiaste la dirección {max} veces hoy. Inténtalo mañana.',
      'address.incomplete': 'La nueva dirección aún no está lista. Intenta guardar de nuevo.',
      'image.limit_reached':
        'Este sitio llegó al límite de {max} imágenes. Las imágenes que no están en la página ni en el sitio publicado se borran después de un día.',
      'image.storage_full':
        'Las imágenes de este sitio llegaron al límite de {max} MB. Las imágenes que no están en la página ni en el sitio publicado se borran después de un día.',
      'request.invalid': 'Solicitud no válida. Recarga la página e inténtalo de nuevo.',
      'request.forbidden': 'Esta solicitud no está permitida.',
      'ai.exhausted':
        'La IA llegó a su límite de hoy. Vuelve mañana o conecta tu clave de Gemini. Puedes seguir editando a mano.',
      'ai.own_key_exhausted':
        'Tu clave de Gemini alcanzó el límite de Google por hoy. Vuelve mañana o sigue editando a mano.',
      'asaas.key_rejected':
        'Asaas rechazó tu clave. Revisa la clave y el entorno (sandbox o producción).',
      'asaas.unavailable': 'Asaas no respondió ahora. Inténtalo de nuevo en un momento.',
      'team.daily_limit': 'Las invitaciones alcanzaron el límite de hoy. Inténtalo mañana.',
      'team.send_failed':
        'No se pudo enviar la invitación ahora. Inténtalo de nuevo en un momento.',
      'team.name_has_link':
        'El nombre del sitio contiene una dirección web. Cambia el nombre del sitio para enviar invitaciones.',
      'team.already_member': 'Esta persona ya forma parte del equipo.',
      'team.invitation_invalid': 'Esta invitación no es válida, caducó o es para otro correo.',
      'subscribe.unavailable': 'Este sitio no acepta suscripciones ahora.',
      'subscribe.duplicate': 'Ya existe una suscripción activa con este correo.',
      'contact.unavailable': 'Este sitio no recibe mensajes ahora.',
      'contact.stale': 'El formulario cambió. Recarga la página y envíalo de nuevo.',
      'contact.inbox_full': 'La bandeja de mensajes de este sitio está llena. Inténtalo más tarde.',
      'translation.output_invalid':
        'La traducción de este campo llegó no válida y queda pendiente.',
      'translation.language_incomplete':
        'Un idioma solo se publica cuando todos los campos están traducidos.',
      'translation.batch_limit':
        'Demasiadas solicitudes de traducción en una publicación. Publica de nuevo para continuar.',
      'panel.state_invalid': 'Esta acción no es posible en el estado actual. Recarga la página.',
      'panel.due_date_changed':
        'La fecha de vencimiento cambió después de preparar esta acción. Recarga la página y revísala.',
      'subscribe.rejected': 'Asaas rechazó los datos. Revisa el CPF o CNPJ e inténtalo de nuevo.',
      'ai.unavailable':
        'La IA no respondió ahora. Inténtalo de nuevo en un momento. Puedes seguir editando a mano.',
      'ai.key_rejected': 'Google rechazó tu clave de Gemini. Revisa la clave o conecta otra.',
      'ai.blocked': 'La IA rechazó esta solicitud. Prueba a escribirla de otra forma.',
      'ai.tool_unknown': 'La IA pidió una acción que no existe. No se cambió nada.',
      'ai.tool_args_invalid': 'La IA envió un cambio con valores no válidos. No se cambió nada.',
      'ai.tool_target_missing': 'La IA señaló algo que no está en esta página. No se cambió nada.',
      'ai.tool_rejected': 'El cambio de la IA rompería una regla de la página y no se aplicó.',
      'ai.catalog_full': 'Este catálogo está lleno. Elimina uno de tus estilos para crear otro.',
      'ai.stale':
        'La página cambió mientras la IA trabajaba, así que el cambio no se aplicó. Inténtalo de nuevo.',
      'ai.tool_limit': 'La IA pidió demasiados cambios a la vez. Los sobrantes no se aplicaron.',
      'ai.quota_reached':
        'Has usado todos tus créditos de IA de hoy. Vuelve mañana o sigue editando a mano.',
      'ai.request_conflict': 'Esta solicitud ya se hizo con otra acción. Inténtalo de nuevo.',
      'ai.replace_confirm':
        'Este sitio ya tiene contenido. Confirma que quieres reemplazar la página actual por la nueva.',
      'ai.busy': 'Ya se está creando una página. Espera a que termine.',
      'ai.description_unclear':
        'No queda claro cuál es el negocio o proyecto. Cuenta qué ofreces y a quién, e inténtalo de nuevo.',
      'ai.request_unsupported':
        'La descripción no pide una página sobre un negocio o proyecto. Describe el sitio que quieres e inténtalo de nuevo.',
      'ai.answer_invalid':
        'No se pudo usar la respuesta de la IA y no se cambió nada. Inténtalo de nuevo o edita a mano.',
      'booking.unavailable': 'Este sitio no acepta reservas ahora.',
      'booking.stale': 'Las opciones de reserva cambiaron. Recarga la página e inténtalo de nuevo.',
      'booking.taken': 'Ese horario acaba de ocuparse. Elige otro horario.',
      'booking.not_offered': 'Ese horario ya no está disponible. Elige otro horario.',
      'booking.full': 'Hoy no se pueden hacer más reservas en este sitio. Inténtalo mañana.',
      'booking.changed':
        'Esta reserva cambió desde que abriste la lista. Se actualizó la lista: revísala e inténtalo de nuevo.',
      'booking.expired':
        'Esta solicitud caducó tras más de 48 horas sin respuesta. Ya no reserva el horario.',
      'booking.start_passed':
        'La hora de inicio de esta solicitud ya pasó. Ya no se puede aprobar.',
      'statistics.unavailable': 'Este sitio no está contando visitas ahora.',
      'testimonial.unavailable': 'Este sitio no recibe testimonios ahora.',
      'testimonial.stale': 'El formulario cambió. Recarga la página e inténtalo de nuevo.',
      'testimonial.changed':
        'Este testimonio cambió desde que abriste la lista. Recarga la página y revísalo.',
      'testimonial.full':
        'Este sitio tiene muchos testimonios en espera de revisión. Inténtalo más tarde.',
      'newsletter.unavailable': 'Este sitio no acepta suscripciones ahora.',
      'newsletter.stale':
        'El formulario de suscripción cambió. Recarga la página e inténtalo de nuevo.',
      'newsletter.full': 'La lista de este sitio está llena. Inténtalo más tarde.',
      'error.unexpected': 'Algo ha fallado. Inténtalo de nuevo.',
      'name.invalid': 'Escribe un nombre de hasta 60 caracteres.',
      'slug.invalid':
        'Usa de 3 a 32 letras minúsculas, números o guiones, sin guion al inicio, al final ni repetido.',
      'slug.reserved': 'Esta dirección está reservada. Elige otra.',
      'slug.taken': 'Esta dirección ya está en uso. Elige otra.',
      'site.limit_reached': 'Ya tienes {max} sitios, el límite de tu plan.',
      'site.not_found': 'Este sitio no existe.',
      'site.suspended': 'Este sitio está suspendido. Contacta con soporte.',
      'site.update_required':
        'Este sitio usa un formato más nuevo del que esta versión del editor puede abrir. Recarga la página en unos minutos.',
      'draft.conflict': 'Este sitio se guardó en otra pestaña. Recarga para continuar.',
      'draft.too_large': 'El sitio es demasiado grande para guardarlo.',
      'draft.style_too_large':
        'Los estilos de los elementos superan el límite del sitio. Quita un efecto e inténtalo de nuevo.',
      'publish.no_visible_section': 'Deja al menos una sección visible para publicar.',
      'publish.font_missing_glyphs':
        'Cambia la fuente: le faltan letras que usa el idioma del sitio.',
      'publish.too_soon': 'Espera unos segundos antes de publicar de nuevo.',
      'unpublish.too_soon': 'Espera unos segundos antes de despublicar de nuevo.',
      'unpublish.daily_limit': 'Ya despublicaste {max} veces hoy. Inténtalo mañana.',
      'publish.daily_limit': 'Ya publicaste {max} veces hoy. Inténtalo mañana.',
      'address.daily_limit': 'Hoy ya no se pueden crear ni cambiar direcciones. Inténtalo mañana.',
      'assistant.notice_required': 'Lee y acepta el aviso antes de usar el asistente.',
      'assistant.daily_limit':
        'Tu equipo alcanzó el límite del asistente por hoy. Inténtalo de nuevo mañana.',
      'assistant.not_understood':
        'No pude entenderlo. Prueba a preguntar por suscriptores, cobros, mensajes o la lista de contactos.',
      'assistant.owner_unavailable':
        'El asistente no puede responder ahora por los límites de IA del sitio. Habla con el dueño del sitio.',
      'domain.invalid':
        'Escribe solo el nombre del dominio, como www.mitienda.com, sin https:// ni barras.',
      'domain.limit_site': 'Cada sitio puede tener hasta {max} dominios propios.',
      'domain.limit_full': 'Se agotaron los cupos de dominio propio. Usa la dirección gratuita.',
      'domain.daily_limit': 'Ya conectaste {max} dominios hoy. Inténtalo de nuevo mañana.',
      'domain.unavailable':
        'No pudimos comunicarnos con el servicio de dominios ahora. Inténtalo de nuevo en unos instantes.',
    },
    fr: {
      'email.invalid': 'Saisissez un e-mail valide.',
      'captcha.failed': "Nous n'avons pas pu confirmer que vous n'êtes pas un robot. Réessayez.",
      'request.rate_limited': 'Trop de demandes. Patientez un peu puis réessayez.',
      'code.daily_limit':
        "L'envoi de codes a atteint la limite du jour. Utilisez « Se connecter avec Google ».",
      'code.send_failed':
        "Impossible d'envoyer le code pour le moment. Réessayez ou utilisez Google.",
      'code.invalid': 'Code incorrect.',
      'code.expired': 'Ce code a expiré. Demandez-en un nouveau.',
      'code.too_many_attempts': "Trop d'essais incorrects. Demandez un nouveau code.",
      'google.failed': 'La connexion avec Google a échoué.',
      'delete.confirmation_mismatch':
        'Le texte saisi ne correspond ni au nom ni à l’adresse du site.',
      'delete.daily_limit': 'Vous avez déjà supprimé {max} sites aujourd’hui. Réessayez demain.',
      'delete.incomplete': 'Il reste des fichiers à supprimer. Réessayez de supprimer le site.',
      'delete.live_subscribers':
        'Abonnés avec facturation active : {count}. Supprimer le site n’annule pas leurs abonnements dans Asaas : ils continuent d’être facturés. Confirmez que vous le comprenez pour supprimer quand même.',
      'image.invalid': 'Ce fichier n’est pas une image utilisable. Envoyez un JPG, PNG ou WebP.',
      'image.too_large': 'L’image est trop grande. Essayez-en une plus petite.',
      'image.daily_limit': 'Vous avez déjà envoyé {max} images aujourd’hui. Réessayez demain.',
      'slug.change_too_soon':
        'L’adresse ne peut changer qu’une fois tous les 30 jours. Jours avant le prochain changement : {days}.',
      'slug.change_daily_limit':
        'Vous avez déjà changé l’adresse {max} fois aujourd’hui. Réessayez demain.',
      'address.incomplete': 'La nouvelle adresse n’est pas encore prête. Réessayez d’enregistrer.',
      'image.limit_reached':
        'Ce site a atteint sa limite de {max} images. Les images absentes de la page et du site publié sont supprimées après un jour.',
      'image.storage_full':
        'Les images de ce site ont atteint leur limite de {max} Mo. Les images absentes de la page et du site publié sont supprimées après un jour.',
      'request.invalid': 'Demande non valide. Rechargez la page et réessayez.',
      'request.forbidden': "Cette demande n'est pas autorisée.",
      'ai.exhausted':
        "L'IA a atteint sa limite pour aujourd'hui. Revenez demain ou connectez votre clé Gemini. Vous pouvez continuer à modifier à la main.",
      'ai.own_key_exhausted':
        'Votre clé Gemini a atteint sa limite Google pour aujourd’hui. Revenez demain ou continuez à modifier à la main.',
      'asaas.key_rejected':
        'Asaas a refusé votre clé. Vérifiez la clé et l’environnement (sandbox ou production).',
      'asaas.unavailable': 'Asaas n’a pas répondu à l’instant. Réessayez dans un moment.',
      'team.daily_limit': 'Les invitations ont atteint la limite du jour. Réessayez demain.',
      'team.send_failed':
        "L'invitation n'a pas pu être envoyée maintenant. Réessayez dans un instant.",
      'team.name_has_link':
        'Le nom du site contient une adresse web. Renommez le site pour envoyer des invitations.',
      'team.already_member': "Cette personne fait déjà partie de l'équipe.",
      'team.invitation_invalid':
        "Cette invitation n'est pas valide, a expiré ou est destinée à un autre e-mail.",
      'subscribe.unavailable': 'Ce site n’accepte pas d’abonnements pour le moment.',
      'subscribe.duplicate': 'Un abonnement actif existe déjà avec cet e-mail.',
      'contact.unavailable': 'Ce site ne reçoit pas de messages pour le moment.',
      'contact.stale': 'Le formulaire a changé. Rechargez la page et renvoyez-le.',
      'contact.inbox_full': 'La boîte de messages de ce site est pleine. Réessayez plus tard.',
      'translation.output_invalid': 'La traduction de ce champ est invalide et reste en attente.',
      'translation.language_incomplete':
        "Une langue n'est publique que lorsque tous les champs sont traduits.",
      'translation.batch_limit':
        'Trop de demandes de traduction pour une seule publication. Publiez de nouveau pour continuer.',
      'panel.state_invalid':
        "Cette action n'est pas possible dans l'état actuel. Rechargez la page.",
      'panel.due_date_changed':
        'La date d’échéance a changé après la préparation de cette action. Rechargez la page et vérifiez.',
      'subscribe.rejected': 'Asaas a refusé les données. Vérifiez le CPF ou le CNPJ et réessayez.',
      'ai.unavailable':
        "L'IA n'a pas répondu pour l'instant. Réessayez dans un moment. Vous pouvez continuer à modifier à la main.",
      'ai.key_rejected':
        'Google a refusé votre clé Gemini. Vérifiez la clé ou connectez-en une autre.',
      'ai.blocked': "L'IA a refusé cette demande. Essayez de la formuler autrement.",
      'ai.tool_unknown': "L'IA a demandé une action qui n'existe pas. Rien n'a été modifié.",
      'ai.tool_args_invalid':
        "L'IA a envoyé une modification avec des valeurs invalides. Rien n'a été modifié.",
      'ai.tool_target_missing':
        "L'IA a désigné un élément absent de cette page. Rien n'a été modifié.",
      'ai.tool_rejected':
        "La modification de l'IA enfreindrait une règle de la page et n'a pas été appliquée.",
      'ai.catalog_full':
        'Ce catalogue est plein. Supprimez un de vos styles pour en créer un autre.',
      'ai.stale':
        "La page a changé pendant que l'IA travaillait, la modification n'a donc pas été appliquée. Réessayez.",
      'ai.tool_limit':
        "L'IA a demandé trop de modifications à la fois. Les modifications en trop n'ont pas été appliquées.",
      'ai.quota_reached':
        "Vous avez utilisé tous vos crédits d'IA du jour. Revenez demain ou continuez à modifier à la main.",
      'ai.request_conflict': 'Cette demande a déjà été faite avec une autre action. Réessayez.',
      'ai.replace_confirm':
        'Ce site a déjà du contenu. Confirmez que vous voulez remplacer la page actuelle par la nouvelle.',
      'ai.busy': 'Une page est déjà en cours de création. Attendez qu’elle se termine.',
      'ai.description_unclear':
        'On ne comprend pas quelle est l’activité ou quel est le projet. Dites ce que vous proposez et à qui, puis réessayez.',
      'ai.request_unsupported':
        'La description ne demande pas une page sur une activité ou un projet. Décrivez le site que vous voulez, puis réessayez.',
      'ai.answer_invalid':
        'La réponse de l’IA n’a pas pu être utilisée et rien n’a été modifié. Réessayez ou modifiez à la main.',
      'booking.unavailable': 'Ce site ne prend pas de réservations pour le moment.',
      'booking.stale': 'Les options de réservation ont changé. Rechargez la page et réessayez.',
      'booking.taken': 'Ce créneau vient d’être pris. Choisissez un autre créneau.',
      'booking.not_offered': 'Ce créneau n’est plus disponible. Choisissez un autre créneau.',
      'booking.full':
        'Il n’est plus possible de réserver aujourd’hui sur ce site. Réessayez demain.',
      'booking.changed':
        'Cette réservation a changé depuis l’ouverture de la liste. La liste a été actualisée : vérifiez puis réessayez.',
      'booking.expired':
        'Cette demande a expiré après plus de 48 heures sans réponse. Elle ne retient plus le créneau.',
      'booking.start_passed':
        'L’heure de début de cette demande est déjà passée. Elle ne peut plus être approuvée.',
      'statistics.unavailable': 'Ce site ne compte pas les visites pour le moment.',
      'testimonial.unavailable': 'Ce site n’accepte pas de témoignages pour le moment.',
      'testimonial.stale': 'Le formulaire a changé. Rechargez la page et réessayez.',
      'testimonial.changed':
        'Ce témoignage a changé depuis l’ouverture de la liste. Rechargez la page et vérifiez.',
      'testimonial.full':
        'Ce site a beaucoup de témoignages en attente de relecture. Réessayez plus tard.',
      'newsletter.unavailable': 'Ce site n’accepte pas d’inscriptions pour le moment.',
      'newsletter.stale': 'Le formulaire d’inscription a changé. Rechargez la page et réessayez.',
      'newsletter.full': 'La liste de ce site est pleine. Réessayez plus tard.',
      'error.unexpected': "Une erreur s'est produite. Réessayez.",
      'name.invalid': 'Saisissez un nom de 60 caractères maximum.',
      'slug.invalid':
        'Utilisez 3 à 32 lettres minuscules, chiffres ou tirets, sans tiret au début, à la fin ni doublé.',
      'slug.reserved': 'Cette adresse est réservée. Choisissez-en une autre.',
      'slug.taken': 'Cette adresse est déjà utilisée. Choisissez-en une autre.',
      'site.limit_reached': 'Vous avez déjà {max} sites, la limite de votre offre.',
      'site.not_found': "Ce site n'existe pas.",
      'site.suspended': 'Ce site est suspendu. Contactez le support.',
      'site.update_required':
        'Ce site utilise un format plus récent que cette version de l’éditeur ne peut ouvrir. Rechargez la page dans quelques minutes.',
      'draft.conflict': 'Ce site a été enregistré dans un autre onglet. Rechargez pour continuer.',
      'draft.too_large': 'Le site est trop volumineux pour être enregistré.',
      'draft.style_too_large':
        'Les styles des éléments dépassent la limite du site. Retirez un effet et réessayez.',
      'publish.no_visible_section': 'Gardez au moins une section visible pour publier.',
      'publish.font_missing_glyphs':
        'Changez de police : il lui manque des lettres de la langue du site.',
      'publish.too_soon': 'Patientez quelques secondes avant de publier de nouveau.',
      'unpublish.too_soon': 'Patientez quelques secondes avant de dépublier de nouveau.',
      'unpublish.daily_limit': 'Vous avez déjà dépublié {max} fois aujourd’hui. Réessayez demain.',
      'publish.daily_limit': "Vous avez déjà publié {max} fois aujourd'hui. Réessayez demain.",
      'address.daily_limit':
        "Impossible de créer ou de modifier des adresses aujourd'hui. Réessayez demain.",
      'assistant.notice_required': "Lisez et acceptez l'avis avant d'utiliser l'assistant.",
      'assistant.daily_limit':
        "Votre équipe a atteint la limite de l'assistant pour aujourd'hui. Réessayez demain.",
      'assistant.not_understood':
        "Je n'ai pas compris. Essayez de poser une question sur les abonnés, les paiements, les messages ou la liste de contacts.",
      'assistant.owner_unavailable':
        "L'assistant ne peut pas répondre maintenant à cause des limites d'IA du site. Contactez le propriétaire du site.",
      'domain.invalid':
        'Saisissez uniquement le nom de domaine, comme www.maboutique.com, sans https:// ni barres obliques.',
      'domain.limit_site': 'Chaque site peut avoir jusqu’à {max} domaines personnalisés.',
      'domain.limit_full':
        'Les places de domaine personnalisé sont épuisées. Utilisez l’adresse gratuite.',
      'domain.daily_limit': 'Vous avez déjà connecté {max} domaines aujourd’hui. Réessayez demain.',
      'domain.unavailable':
        'Impossible de joindre le service de domaines pour le moment. Réessayez dans un instant.',
    },
    de: {
      'email.invalid': 'Geben Sie eine gültige E-Mail-Adresse ein.',
      'captcha.failed':
        'Wir konnten nicht bestätigen, dass Sie kein Roboter sind. Versuchen Sie es erneut.',
      'request.rate_limited': 'Zu viele Anfragen. Warten Sie kurz und versuchen Sie es erneut.',
      'code.daily_limit':
        'Der Code-Versand hat das heutige Limit erreicht. Nutzen Sie „Mit Google anmelden“.',
      'code.send_failed':
        'Der Code konnte gerade nicht gesendet werden. Versuchen Sie es erneut oder nutzen Sie Google.',
      'code.invalid': 'Falscher Code.',
      'code.expired': 'Dieser Code ist abgelaufen. Fordern Sie einen neuen an.',
      'code.too_many_attempts': 'Zu viele Fehlversuche. Fordern Sie einen neuen Code an.',
      'google.failed': 'Die Anmeldung mit Google ist fehlgeschlagen.',
      'delete.confirmation_mismatch':
        'Der eingegebene Text stimmt weder mit dem Namen noch mit der Adresse der Website überein.',
      'delete.daily_limit':
        'Sie haben heute bereits {max} Websites gelöscht. Versuchen Sie es morgen erneut.',
      'delete.incomplete':
        'Es müssen noch Dateien entfernt werden. Versuchen Sie, die Website erneut zu löschen.',
      'delete.live_subscribers':
        'Abonnenten mit aktiver Abrechnung: {count}. Das Löschen der Website kündigt deren Abos in Asaas nicht, sie werden weiter belastet. Bestätigen Sie, dass Sie das verstehen, um trotzdem zu löschen.',
      'image.invalid': 'Diese Datei ist kein verwendbares Bild. Senden Sie ein JPG, PNG oder WebP.',
      'image.too_large': 'Das Bild ist zu groß. Versuchen Sie ein kleineres.',
      'image.daily_limit':
        'Sie haben heute schon {max} Bilder hochgeladen. Versuchen Sie es morgen erneut.',
      'slug.change_too_soon':
        'Die Adresse kann nur alle 30 Tage einmal geändert werden. Tage bis zur nächsten Änderung: {days}.',
      'slug.change_daily_limit':
        'Sie haben die Adresse heute schon {max}-mal geändert. Versuchen Sie es morgen erneut.',
      'address.incomplete':
        'Die neue Adresse ist noch nicht bereit. Versuchen Sie erneut zu speichern.',
      'image.limit_reached':
        'Diese Website hat ihr Limit von {max} Bildern erreicht. Bilder, die weder auf der Seite noch auf der veröffentlichten Website stehen, werden nach einem Tag gelöscht.',
      'image.storage_full':
        'Die Bilder dieser Website haben ihr Limit von {max} MB erreicht. Bilder, die weder auf der Seite noch auf der veröffentlichten Website stehen, werden nach einem Tag gelöscht.',
      'request.invalid': 'Ungültige Anfrage. Laden Sie die Seite neu und versuchen Sie es erneut.',
      'request.forbidden': 'Diese Anfrage ist nicht erlaubt.',
      'ai.exhausted':
        'Die KI hat ihr Limit für heute erreicht. Kommen Sie morgen wieder oder verbinden Sie Ihren Gemini-Schlüssel. Sie können von Hand weiterbearbeiten.',
      'ai.own_key_exhausted':
        'Ihr Gemini-Schlüssel hat sein Google-Limit für heute erreicht. Kommen Sie morgen wieder oder bearbeiten Sie von Hand weiter.',
      'asaas.key_rejected':
        'Asaas hat Ihren Schlüssel abgelehnt. Prüfen Sie den Schlüssel und die Umgebung (Sandbox oder Produktion).',
      'asaas.unavailable':
        'Asaas hat gerade nicht geantwortet. Versuchen Sie es gleich noch einmal.',
      'team.daily_limit':
        'Die Einladungen haben das heutige Limit erreicht. Versuchen Sie es morgen erneut.',
      'team.send_failed':
        'Die Einladung konnte gerade nicht gesendet werden. Versuchen Sie es gleich erneut.',
      'team.name_has_link':
        'Der Name der Website enthält eine Webadresse. Benennen Sie die Website um, um Einladungen zu senden.',
      'team.already_member': 'Diese Person gehört bereits zum Team.',
      'team.invitation_invalid':
        'Diese Einladung ist ungültig, abgelaufen oder für eine andere E-Mail-Adresse.',
      'subscribe.unavailable': 'Diese Seite nimmt gerade keine Abos an.',
      'subscribe.duplicate': 'Mit dieser E-Mail gibt es bereits ein aktives Abo.',
      'contact.unavailable': 'Diese Seite nimmt gerade keine Nachrichten an.',
      'contact.stale':
        'Das Formular hat sich geändert. Laden Sie die Seite neu und senden Sie es erneut.',
      'contact.inbox_full':
        'Das Postfach dieser Seite ist voll. Versuchen Sie es später noch einmal.',
      'translation.output_invalid':
        'Die Übersetzung dieses Felds war ungültig und bleibt ausstehend.',
      'translation.language_incomplete':
        'Eine Sprache wird erst öffentlich, wenn alle Felder übersetzt sind.',
      'translation.batch_limit':
        'Zu viele Übersetzungsanfragen in einer Veröffentlichung. Veröffentlichen Sie erneut, um fortzufahren.',
      'panel.state_invalid':
        'Diese Aktion ist im aktuellen Zustand nicht möglich. Laden Sie die Seite neu.',
      'panel.due_date_changed':
        'Das Fälligkeitsdatum hat sich geändert, nachdem diese Aktion vorbereitet wurde. Laden Sie die Seite neu und prüfen Sie es.',
      'subscribe.rejected':
        'Asaas hat die Angaben abgelehnt. Prüfen Sie CPF oder CNPJ und versuchen Sie es erneut.',
      'ai.unavailable':
        'Die KI hat gerade nicht geantwortet. Versuchen Sie es gleich noch einmal. Sie können von Hand weiterbearbeiten.',
      'ai.key_rejected':
        'Google hat Ihren Gemini-Schlüssel abgelehnt. Prüfen Sie den Schlüssel oder verbinden Sie einen anderen.',
      'ai.blocked': 'Die KI hat diese Anfrage abgelehnt. Formulieren Sie sie anders.',
      'ai.tool_unknown':
        'Die KI hat eine Aktion verlangt, die es nicht gibt. Es wurde nichts geändert.',
      'ai.tool_args_invalid':
        'Die KI hat eine Änderung mit ungültigen Werten gesendet. Es wurde nichts geändert.',
      'ai.tool_target_missing':
        'Die KI hat auf etwas verwiesen, das nicht auf dieser Seite ist. Es wurde nichts geändert.',
      'ai.tool_rejected':
        'Die Änderung der KI würde eine Seitenregel verletzen und wurde nicht angewendet.',
      'ai.catalog_full':
        'Dieser Katalog ist voll. Löschen Sie einen eigenen Stil, um einen neuen zu erstellen.',
      'ai.stale':
        'Die Seite hat sich geändert, während die KI gearbeitet hat. Die Änderung wurde nicht angewendet. Versuchen Sie es erneut.',
      'ai.tool_limit':
        'Die KI hat zu viele Änderungen auf einmal verlangt. Die überzähligen wurden nicht angewendet.',
      'ai.quota_reached':
        'Sie haben alle KI-Credits für heute verbraucht. Kommen Sie morgen wieder oder bearbeiten Sie weiter von Hand.',
      'ai.request_conflict':
        'Diese Anfrage wurde bereits mit einer anderen Aktion gestellt. Versuchen Sie es erneut.',
      'ai.replace_confirm':
        'Diese Website hat bereits Inhalte. Bestätigen Sie, dass die aktuelle Seite durch die neue ersetzt werden soll.',
      'ai.busy': 'Es wird bereits eine Seite erstellt. Warten Sie, bis sie fertig ist.',
      'ai.description_unclear':
        'Es ist nicht klar, um welches Geschäft oder Projekt es geht. Schreiben Sie, was Sie wem anbieten, und versuchen Sie es erneut.',
      'ai.request_unsupported':
        'Die Beschreibung verlangt keine Seite über ein Geschäft oder Projekt. Beschreiben Sie die gewünschte Website und versuchen Sie es erneut.',
      'ai.answer_invalid':
        'Die Antwort der KI konnte nicht verwendet werden, es wurde nichts geändert. Versuchen Sie es erneut oder bearbeiten Sie von Hand.',
      'booking.unavailable': 'Diese Seite nimmt gerade keine Buchungen an.',
      'booking.stale':
        'Die Buchungsoptionen haben sich geändert. Laden Sie die Seite neu und versuchen Sie es erneut.',
      'booking.taken': 'Dieser Termin wurde gerade vergeben. Wählen Sie einen anderen Termin.',
      'booking.not_offered':
        'Dieser Termin ist nicht mehr verfügbar. Wählen Sie einen anderen Termin.',
      'booking.full':
        'Heute sind auf dieser Seite keine weiteren Buchungen möglich. Versuchen Sie es morgen noch einmal.',
      'booking.changed':
        'Diese Buchung hat sich geändert, seit Sie die Liste geöffnet haben. Die Liste wurde aktualisiert: Prüfen Sie sie und versuchen Sie es erneut.',
      'booking.expired':
        'Diese Anfrage ist nach mehr als 48 Stunden ohne Antwort abgelaufen. Sie hält den Termin nicht mehr frei.',
      'booking.start_passed':
        'Der Beginn dieser Anfrage liegt bereits in der Vergangenheit. Sie kann nicht mehr bestätigt werden.',
      'statistics.unavailable': 'Diese Seite zählt gerade keine Besuche.',
      'testimonial.unavailable': 'Diese Seite nimmt gerade keine Testimonials an.',
      'testimonial.stale':
        'Das Formular hat sich geändert. Laden Sie die Seite neu und versuchen Sie es erneut.',
      'testimonial.changed':
        'Dieses Testimonial hat sich geändert, seit Sie die Liste geöffnet haben. Laden Sie die Seite neu und prüfen Sie es.',
      'testimonial.full':
        'Auf dieser Seite warten viele Testimonials auf Prüfung. Versuchen Sie es später noch einmal.',
      'newsletter.unavailable': 'Diese Seite nimmt gerade keine Anmeldungen an.',
      'newsletter.stale':
        'Das Anmeldeformular hat sich geändert. Laden Sie die Seite neu und versuchen Sie es erneut.',
      'newsletter.full': 'Die Liste dieser Seite ist voll. Versuchen Sie es später noch einmal.',
      'error.unexpected': 'Etwas ist schiefgelaufen. Versuchen Sie es erneut.',
      'name.invalid': 'Geben Sie einen Namen mit höchstens 60 Zeichen ein.',
      'slug.invalid':
        'Verwenden Sie 3 bis 32 Kleinbuchstaben, Ziffern oder Bindestriche, ohne Bindestrich am Anfang, am Ende oder doppelt.',
      'slug.reserved': 'Diese Adresse ist reserviert. Wählen Sie eine andere.',
      'slug.taken': 'Diese Adresse ist bereits vergeben. Wählen Sie eine andere.',
      'site.limit_reached': 'Sie haben bereits {max} Websites, das Limit Ihres Tarifs.',
      'site.not_found': 'Diese Website existiert nicht.',
      'site.suspended': 'Diese Website ist gesperrt. Wenden Sie sich an den Support.',
      'site.update_required':
        'Diese Website nutzt ein neueres Format, als diese Version des Editors öffnen kann. Laden Sie die Seite in ein paar Minuten neu.',
      'draft.conflict':
        'Diese Website wurde in einem anderen Tab gespeichert. Laden Sie neu, um fortzufahren.',
      'draft.too_large': 'Die Website ist zu groß zum Speichern.',
      'draft.style_too_large':
        'Die Elementstile überschreiten das Limit der Website. Entfernen Sie einen Effekt und versuchen Sie es erneut.',
      'publish.no_visible_section':
        'Lassen Sie mindestens einen Abschnitt sichtbar, um zu veröffentlichen.',
      'publish.font_missing_glyphs':
        'Wechseln Sie die Schrift: Ihr fehlen Buchstaben der Website-Sprache.',
      'publish.too_soon': 'Warten Sie ein paar Sekunden, bevor Sie erneut veröffentlichen.',
      'unpublish.too_soon':
        'Warten Sie ein paar Sekunden, bevor Sie die Veröffentlichung erneut zurückziehen.',
      'unpublish.daily_limit':
        'Sie haben heute schon {max}-mal die Veröffentlichung zurückgezogen. Versuchen Sie es morgen erneut.',
      'publish.daily_limit':
        'Sie haben heute schon {max}-mal veröffentlicht. Versuchen Sie es morgen erneut.',
      'address.daily_limit':
        'Heute können keine Adressen mehr erstellt oder geändert werden. Versuchen Sie es morgen erneut.',
      'assistant.notice_required':
        'Lesen und akzeptieren Sie den Hinweis, bevor Sie den Assistenten nutzen.',
      'assistant.daily_limit':
        'Ihr Team hat das Limit des Assistenten für heute erreicht. Versuchen Sie es morgen erneut.',
      'assistant.not_understood':
        'Das habe ich nicht verstanden. Fragen Sie nach Abonnenten, Zahlungen, Nachrichten oder der Kontaktliste.',
      'assistant.owner_unavailable':
        'Der Assistent kann wegen der KI-Grenzen der Website gerade nicht antworten. Fragen Sie den Website-Inhaber.',
      'domain.invalid':
        'Geben Sie nur den Domainnamen ein, etwa www.meinshop.de, ohne https:// und ohne Schrägstriche.',
      'domain.limit_site': 'Jede Website kann bis zu {max} eigene Domains haben.',
      'domain.limit_full':
        'Die Plätze für eigene Domains sind belegt. Nutzen Sie die kostenlose Adresse.',
      'domain.daily_limit':
        'Sie haben heute schon {max} Domains verbunden. Versuchen Sie es morgen wieder.',
      'domain.unavailable':
        'Der Domain-Dienst ist gerade nicht erreichbar. Versuchen Sie es gleich noch einmal.',
    },
    it: {
      'email.invalid': 'Inserisci una e-mail valida.',
      'captcha.failed': 'Non siamo riusciti a confermare che non sei un robot. Riprova.',
      'request.rate_limited': 'Troppe richieste. Aspetta un momento e riprova.',
      'code.daily_limit':
        "L'invio dei codici ha raggiunto il limite di oggi. Usa «Accedi con Google».",
      'code.send_failed': 'Non è stato possibile inviare il codice. Riprova o usa Google.',
      'code.invalid': 'Codice errato.',
      'code.expired': 'Questo codice è scaduto. Richiedine uno nuovo.',
      'code.too_many_attempts': 'Troppi tentativi errati. Richiedi un nuovo codice.',
      'google.failed': 'Non è stato possibile accedere con Google.',
      'delete.confirmation_mismatch':
        'Il testo inserito non corrisponde al nome né all’indirizzo del sito.',
      'delete.daily_limit': 'Hai già eliminato {max} siti oggi. Riprova domani.',
      'delete.incomplete': 'Restano ancora file da rimuovere. Riprova a eliminare il sito.',
      'delete.live_subscribers':
        'Abbonati con fatturazione attiva: {count}. Eliminare il sito non annulla i loro abbonamenti in Asaas, quindi continuano a essere addebitati. Conferma di averlo capito per eliminare comunque.',
      'image.invalid': 'Questo file non è un’immagine utilizzabile. Invia un JPG, PNG o WebP.',
      'image.too_large': 'L’immagine è troppo grande. Prova con una più piccola.',
      'image.daily_limit': 'Hai già caricato {max} immagini oggi. Riprova domani.',
      'slug.change_too_soon':
        'L’indirizzo può cambiare solo una volta ogni 30 giorni. Giorni al prossimo cambio: {days}.',
      'slug.change_daily_limit': 'Hai già cambiato l’indirizzo {max} volte oggi. Riprova domani.',
      'address.incomplete': 'Il nuovo indirizzo non è ancora pronto. Prova a salvare di nuovo.',
      'image.limit_reached':
        'Questo sito ha raggiunto il limite di {max} immagini. Le immagini che non sono né nella pagina né nel sito pubblicato vengono eliminate dopo un giorno.',
      'image.storage_full':
        'Le immagini di questo sito hanno raggiunto il limite di {max} MB. Le immagini che non sono né nella pagina né nel sito pubblicato vengono eliminate dopo un giorno.',
      'request.invalid': 'Richiesta non valida. Ricarica la pagina e riprova.',
      'request.forbidden': 'Questa richiesta non è consentita.',
      'ai.exhausted':
        'L’IA ha raggiunto il limite di oggi. Torna domani o collega la tua chiave Gemini. Puoi continuare a modificare a mano.',
      'ai.own_key_exhausted':
        'La tua chiave Gemini ha raggiunto il limite di Google per oggi. Torna domani o continua a modificare a mano.',
      'asaas.key_rejected':
        'Asaas ha rifiutato la tua chiave. Controlla la chiave e l’ambiente (sandbox o produzione).',
      'asaas.unavailable': 'Asaas non ha risposto ora. Riprova tra poco.',
      'team.daily_limit': 'Gli inviti hanno raggiunto il limite di oggi. Riprova domani.',
      'team.send_failed': "Non è stato possibile inviare l'invito ora. Riprova tra un momento.",
      'team.name_has_link':
        'Il nome del sito contiene un indirizzo web. Rinomina il sito per inviare inviti.',
      'team.already_member': 'Questa persona fa già parte del team.',
      'team.invitation_invalid': "Questo invito non è valido, è scaduto o è per un'altra e-mail.",
      'subscribe.unavailable': 'Questo sito non accetta abbonamenti in questo momento.',
      'subscribe.duplicate': 'Esiste già un abbonamento attivo con questa e-mail.',
      'contact.unavailable': 'Questo sito non riceve messaggi in questo momento.',
      'contact.stale': 'Il modulo è cambiato. Ricarica la pagina e invialo di nuovo.',
      'contact.inbox_full': 'La casella dei messaggi di questo sito è piena. Riprova più tardi.',
      'translation.output_invalid':
        'La traduzione di questo campo non è valida e resta in sospeso.',
      'translation.language_incomplete':
        'Una lingua diventa pubblica solo quando tutti i campi sono tradotti.',
      'translation.batch_limit':
        'Troppe richieste di traduzione in una sola pubblicazione. Pubblica di nuovo per continuare.',
      'panel.state_invalid':
        'Questa azione non è possibile nello stato attuale. Ricarica la pagina.',
      'panel.due_date_changed':
        'La scadenza è cambiata dopo la preparazione di questa azione. Ricarica la pagina e controlla.',
      'subscribe.rejected': 'Asaas ha rifiutato i dati. Controlla il CPF o il CNPJ e riprova.',
      'ai.unavailable':
        'L’IA non ha risposto adesso. Riprova tra un momento. Puoi continuare a modificare a mano.',
      'ai.key_rejected':
        'Google ha rifiutato la tua chiave Gemini. Controlla la chiave o collegane un’altra.',
      'ai.blocked': 'L’IA ha rifiutato questa richiesta. Prova a scriverla in un altro modo.',
      'ai.tool_unknown':
        'L’IA ha richiesto un’azione che non esiste. Non è stato modificato nulla.',
      'ai.tool_args_invalid':
        'L’IA ha inviato una modifica con valori non validi. Non è stato modificato nulla.',
      'ai.tool_target_missing':
        'L’IA ha indicato qualcosa che non è in questa pagina. Non è stato modificato nulla.',
      'ai.tool_rejected':
        'La modifica dell’IA violerebbe una regola della pagina e non è stata applicata.',
      'ai.catalog_full':
        'Questo catalogo è pieno. Elimina uno dei tuoi stili per crearne un altro.',
      'ai.stale':
        'La pagina è cambiata mentre l’IA lavorava, quindi la modifica non è stata applicata. Riprova.',
      'ai.tool_limit':
        'L’IA ha richiesto troppe modifiche in una volta. Quelle in più non sono state applicate.',
      'ai.quota_reached':
        'Hai usato tutti i crediti IA di oggi. Torna domani o continua a modificare a mano.',
      'ai.request_conflict': 'Questa richiesta è già stata fatta con un’altra azione. Riprova.',
      'ai.replace_confirm':
        'Questo sito ha già dei contenuti. Conferma che vuoi sostituire la pagina attuale con quella nuova.',
      'ai.busy': 'Una pagina è già in creazione. Attendi che finisca.',
      'ai.description_unclear':
        'Non è chiaro quale sia l’attività o il progetto. Racconta che cosa offri e a chi, poi riprova.',
      'ai.request_unsupported':
        'La descrizione non chiede una pagina su un’attività o un progetto. Descrivi il sito che vuoi, poi riprova.',
      'ai.answer_invalid':
        'La risposta dell’IA non è utilizzabile e non è stato modificato nulla. Riprova o modifica a mano.',
      'booking.unavailable': 'Questo sito non accetta prenotazioni in questo momento.',
      'booking.stale': 'Le opzioni di prenotazione sono cambiate. Ricarica la pagina e riprova.',
      'booking.taken': 'Questo orario è appena stato occupato. Scegli un altro orario.',
      'booking.not_offered': 'Questo orario non è più disponibile. Scegli un altro orario.',
      'booking.full': 'Oggi non è più possibile prenotare su questo sito. Riprova domani.',
      'booking.changed':
        'Questa prenotazione è cambiata da quando hai aperto l’elenco. L’elenco è stato aggiornato: controllalo e riprova.',
      'booking.expired':
        'Questa richiesta è scaduta dopo più di 48 ore senza risposta. Non blocca più l’orario.',
      'booking.start_passed':
        'L’orario di inizio di questa richiesta è già passato. Non si può più approvare.',
      'statistics.unavailable': 'Questo sito non sta contando le visite in questo momento.',
      'testimonial.unavailable': 'Questo sito non accetta testimonianze in questo momento.',
      'testimonial.stale': 'Il modulo è cambiato. Ricarica la pagina e riprova.',
      'testimonial.changed':
        'Questa testimonianza è cambiata da quando hai aperto l’elenco. Ricarica la pagina e controlla.',
      'testimonial.full':
        'Questo sito ha molte testimonianze in attesa di revisione. Riprova più tardi.',
      'newsletter.unavailable': 'Questo sito non accetta iscrizioni in questo momento.',
      'newsletter.stale': 'Il modulo di iscrizione è cambiato. Ricarica la pagina e riprova.',
      'newsletter.full': 'La lista di questo sito è piena. Riprova più tardi.',
      'error.unexpected': 'Qualcosa è andato storto. Riprova.',
      'name.invalid': 'Inserisci un nome di massimo 60 caratteri.',
      'slug.invalid':
        'Usa da 3 a 32 lettere minuscole, numeri o trattini, senza trattino all’inizio, alla fine o doppio.',
      'slug.reserved': 'Questo indirizzo è riservato. Scegline un altro.',
      'slug.taken': 'Questo indirizzo è già in uso. Scegline un altro.',
      'site.limit_reached': 'Hai già {max} siti, il limite del tuo piano.',
      'site.not_found': 'Questo sito non esiste.',
      'site.suspended': "Questo sito è sospeso. Contatta l'assistenza.",
      'site.update_required':
        'Questo sito usa un formato più recente di quello che questa versione dell’editor può aprire. Ricarica la pagina tra qualche minuto.',
      'draft.conflict': "Questo sito è stato salvato in un'altra scheda. Ricarica per continuare.",
      'draft.too_large': 'Il sito è troppo grande per essere salvato.',
      'draft.style_too_large':
        'Gli stili degli elementi superano il limite del sito. Rimuovi un effetto e riprova.',
      'publish.no_visible_section': 'Lascia almeno una sezione visibile per pubblicare.',
      'publish.font_missing_glyphs': 'Cambia font: mancano lettere usate dalla lingua del sito.',
      'publish.too_soon': 'Attendi qualche secondo prima di pubblicare di nuovo.',
      'unpublish.too_soon': 'Attendi qualche secondo prima di annullare di nuovo la pubblicazione.',
      'unpublish.daily_limit':
        'Hai già annullato la pubblicazione {max} volte oggi. Riprova domani.',
      'publish.daily_limit': 'Hai già pubblicato {max} volte oggi. Riprova domani.',
      'address.daily_limit':
        'Per oggi non si possono più creare o cambiare indirizzi. Riprova domani.',
      'assistant.notice_required': "Leggi e accetta l'avviso prima di usare l'assistente.",
      'assistant.daily_limit':
        "Il tuo team ha raggiunto il limite dell'assistente per oggi. Riprova domani.",
      'assistant.not_understood':
        'Non ho capito. Prova a chiedere di abbonati, addebiti, messaggi o elenco contatti.',
      'assistant.owner_unavailable':
        "L'assistente non può rispondere ora a causa dei limiti di IA del sito. Contatta il proprietario del sito.",
      'domain.invalid':
        'Inserisci solo il nome del dominio, come www.mionegozio.it, senza https:// né barre.',
      'domain.limit_site': 'Ogni sito può avere fino a {max} domini personalizzati.',
      'domain.limit_full':
        'I posti per i domini personalizzati sono esauriti. Usa l’indirizzo gratuito.',
      'domain.daily_limit': 'Hai già collegato {max} domini oggi. Riprova domani.',
      'domain.unavailable':
        'Al momento non riusciamo a contattare il servizio dei domini. Riprova tra poco.',
    },
    nl: {
      'email.invalid': 'Vul een geldig e-mailadres in.',
      'captcha.failed': 'We konden niet bevestigen dat je geen robot bent. Probeer het opnieuw.',
      'request.rate_limited': 'Te veel aanvragen. Wacht even en probeer het opnieuw.',
      'code.daily_limit':
        'Het versturen van codes heeft de daglimiet bereikt. Gebruik "Inloggen met Google".',
      'code.send_failed':
        'We konden de code nu niet versturen. Probeer het opnieuw of gebruik Google.',
      'code.invalid': 'Onjuiste code.',
      'code.expired': 'Deze code is verlopen. Vraag een nieuwe aan.',
      'code.too_many_attempts': 'Te veel foute pogingen. Vraag een nieuwe code aan.',
      'google.failed': 'Inloggen met Google is niet gelukt.',
      'delete.confirmation_mismatch':
        'De ingevoerde tekst komt niet overeen met de naam of het adres van de site.',
      'delete.daily_limit':
        'Je hebt vandaag al {max} sites verwijderd. Probeer het morgen opnieuw.',
      'delete.incomplete':
        'Er moeten nog bestanden worden verwijderd. Probeer de site opnieuw te verwijderen.',
      'delete.live_subscribers':
        'Abonnees met actieve facturering: {count}. Het verwijderen van de site zegt hun abonnementen in Asaas niet op, dus ze blijven betalen. Bevestig dat je dit begrijpt om toch te verwijderen.',
      'image.invalid': 'Dit bestand is geen bruikbare afbeelding. Stuur een JPG, PNG of WebP.',
      'image.too_large': 'De afbeelding is te groot. Probeer een kleinere.',
      'image.daily_limit':
        'Je hebt vandaag al {max} afbeeldingen geüpload. Probeer het morgen opnieuw.',
      'slug.change_too_soon':
        'Het adres kan maar één keer per 30 dagen wijzigen. Dagen tot de volgende wijziging: {days}.',
      'slug.change_daily_limit':
        'Je hebt het adres vandaag al {max} keer gewijzigd. Probeer het morgen opnieuw.',
      'address.incomplete': 'Het nieuwe adres is nog niet klaar. Probeer opnieuw op te slaan.',
      'image.limit_reached':
        'Deze site heeft de limiet van {max} afbeeldingen bereikt. Afbeeldingen die niet op de pagina of de gepubliceerde site staan, worden na een dag verwijderd.',
      'image.storage_full':
        'De afbeeldingen van deze site hebben de limiet van {max} MB bereikt. Afbeeldingen die niet op de pagina of de gepubliceerde site staan, worden na een dag verwijderd.',
      'request.invalid': 'Ongeldige aanvraag. Laad de pagina opnieuw en probeer het nog eens.',
      'request.forbidden': 'Deze aanvraag is niet toegestaan.',
      'ai.exhausted':
        'De AI heeft de limiet van vandaag bereikt. Kom morgen terug of koppel je Gemini-sleutel. Je kunt met de hand verder bewerken.',
      'ai.own_key_exhausted':
        'Je Gemini-sleutel heeft de Google-limiet voor vandaag bereikt. Kom morgen terug of bewerk met de hand verder.',
      'asaas.key_rejected':
        'Asaas heeft je sleutel geweigerd. Controleer de sleutel en de omgeving (sandbox of productie).',
      'asaas.unavailable': 'Asaas antwoordde nu niet. Probeer het zo opnieuw.',
      'team.daily_limit':
        'Uitnodigingen hebben de limiet van vandaag bereikt. Probeer het morgen opnieuw.',
      'team.send_failed': 'De uitnodiging kon nu niet worden verstuurd. Probeer het zo opnieuw.',
      'team.name_has_link':
        'De naam van de site bevat een webadres. Hernoem de site om uitnodigingen te versturen.',
      'team.already_member': 'Deze persoon hoort al bij het team.',
      'team.invitation_invalid':
        'Deze uitnodiging is ongeldig, verlopen of bedoeld voor een ander e-mailadres.',
      'subscribe.unavailable': 'Deze site neemt nu geen abonnementen aan.',
      'subscribe.duplicate': 'Er is al een actief abonnement met dit e-mailadres.',
      'contact.unavailable': 'Deze site ontvangt nu geen berichten.',
      'contact.stale':
        'Het formulier is gewijzigd. Laad de pagina opnieuw en verstuur het nog eens.',
      'contact.inbox_full': 'De berichtenbox van deze site is vol. Probeer het later opnieuw.',
      'translation.output_invalid':
        'De vertaling van dit veld was ongeldig en blijft in behandeling.',
      'translation.language_incomplete':
        'Een taal wordt pas openbaar als alle velden vertaald zijn.',
      'translation.batch_limit':
        'Te veel vertaalverzoeken in één publicatie. Publiceer opnieuw om door te gaan.',
      'panel.state_invalid':
        'Deze actie is in de huidige status niet mogelijk. Laad de pagina opnieuw.',
      'panel.due_date_changed':
        'De vervaldatum is veranderd nadat deze actie was voorbereid. Laad de pagina opnieuw en controleer het.',
      'subscribe.rejected':
        'Asaas weigerde de gegevens. Controleer het CPF of CNPJ en probeer het opnieuw.',
      'ai.unavailable':
        'De AI antwoordde nu niet. Probeer het zo opnieuw. Je kunt met de hand verder bewerken.',
      'ai.key_rejected':
        'Google heeft je Gemini-sleutel geweigerd. Controleer de sleutel of koppel een andere.',
      'ai.blocked': 'De AI heeft dit verzoek geweigerd. Probeer het anders te formuleren.',
      'ai.tool_unknown': 'De AI vroeg om een actie die niet bestaat. Er is niets gewijzigd.',
      'ai.tool_args_invalid':
        'De AI stuurde een wijziging met ongeldige waarden. Er is niets gewijzigd.',
      'ai.tool_target_missing':
        'De AI verwees naar iets dat niet op deze pagina staat. Er is niets gewijzigd.',
      'ai.tool_rejected':
        'De wijziging van de AI zou een paginaregel overtreden en is niet toegepast.',
      'ai.catalog_full': 'Deze catalogus is vol. Verwijder een eigen stijl om een nieuwe te maken.',
      'ai.stale':
        'De pagina is veranderd terwijl de AI werkte, dus de wijziging is niet toegepast. Probeer het opnieuw.',
      'ai.tool_limit':
        'De AI vroeg te veel wijzigingen tegelijk. De extra wijzigingen zijn niet toegepast.',
      'ai.quota_reached':
        'Je hebt al je AI-tegoeden van vandaag gebruikt. Kom morgen terug of bewerk verder met de hand.',
      'ai.request_conflict': 'Dit verzoek is al gedaan met een andere actie. Probeer het opnieuw.',
      'ai.replace_confirm':
        'Deze site heeft al inhoud. Bevestig dat je de huidige pagina wilt vervangen door de nieuwe.',
      'ai.busy': 'Er wordt al een pagina gemaakt. Wacht tot die klaar is.',
      'ai.description_unclear':
        'Het is niet duidelijk om welk bedrijf of project het gaat. Vertel wat je aanbiedt en aan wie, en probeer het opnieuw.',
      'ai.request_unsupported':
        'De beschrijving vraagt niet om een pagina over een bedrijf of project. Beschrijf de site die je wilt en probeer het opnieuw.',
      'ai.answer_invalid':
        'Het antwoord van de AI kon niet worden gebruikt en er is niets gewijzigd. Probeer het opnieuw of bewerk met de hand.',
      'booking.unavailable': 'Deze site neemt nu geen boekingen aan.',
      'booking.stale':
        'De boekingsopties zijn gewijzigd. Laad de pagina opnieuw en probeer het nog eens.',
      'booking.taken': 'Dat tijdstip is net bezet. Kies een ander tijdstip.',
      'booking.not_offered': 'Dat tijdstip is niet meer beschikbaar. Kies een ander tijdstip.',
      'booking.full':
        'Vandaag zijn er geen boekingen meer mogelijk op deze site. Probeer het morgen opnieuw.',
      'booking.changed':
        'Deze boeking is veranderd sinds je de lijst opende. De lijst is vernieuwd: controleer en probeer het opnieuw.',
      'booking.expired':
        'Deze aanvraag is verlopen na meer dan 48 uur zonder antwoord. Ze houdt het tijdstip niet meer vast.',
      'booking.start_passed':
        'De starttijd van deze aanvraag is al voorbij. Ze kan niet meer worden goedgekeurd.',
      'statistics.unavailable': 'Deze site telt nu geen bezoeken.',
      'testimonial.unavailable': 'Deze site accepteert nu geen getuigenissen.',
      'testimonial.stale':
        'Het formulier is veranderd. Laad de pagina opnieuw en probeer het nog eens.',
      'testimonial.changed':
        'Deze getuigenis is veranderd sinds je de lijst opende. Laad de pagina opnieuw en controleer.',
      'testimonial.full':
        'Deze site heeft veel getuigenissen die op controle wachten. Probeer het later opnieuw.',
      'newsletter.unavailable': 'Deze site accepteert nu geen aanmeldingen.',
      'newsletter.stale':
        'Het aanmeldformulier is veranderd. Laad de pagina opnieuw en probeer het nog eens.',
      'newsletter.full': 'De lijst van deze site is vol. Probeer het later opnieuw.',
      'error.unexpected': 'Er ging iets mis. Probeer het opnieuw.',
      'name.invalid': 'Vul een naam van maximaal 60 tekens in.',
      'slug.invalid':
        'Gebruik 3 tot 32 kleine letters, cijfers of koppeltekens, zonder koppelteken aan het begin, aan het einde of dubbel.',
      'slug.reserved': 'Dit adres is gereserveerd. Kies een ander.',
      'slug.taken': 'Dit adres is al in gebruik. Kies een ander.',
      'site.limit_reached': 'U hebt al {max} sites, de limiet van uw abonnement.',
      'site.not_found': 'Deze site bestaat niet.',
      'site.suspended': 'Deze site is opgeschort. Neem contact op met support.',
      'site.update_required':
        'Deze site gebruikt een nieuwer formaat dan deze versie van de editor kan openen. Laad de pagina over een paar minuten opnieuw.',
      'draft.conflict':
        'Deze site is in een ander tabblad opgeslagen. Laad opnieuw om door te gaan.',
      'draft.too_large': 'De site is te groot om op te slaan.',
      'draft.style_too_large':
        'De elementstijlen gaan over de limiet van de site heen. Verwijder een effect en probeer het opnieuw.',
      'publish.no_visible_section': 'Houd minstens één sectie zichtbaar om te publiceren.',
      'publish.font_missing_glyphs':
        'Kies een ander lettertype: het mist letters die de taal van de site gebruikt.',
      'publish.too_soon': 'Wacht een paar seconden voordat je opnieuw publiceert.',
      'unpublish.too_soon': 'Wacht een paar seconden voordat je opnieuw depubliceert.',
      'unpublish.daily_limit':
        'Je hebt vandaag al {max} keer gedepubliceerd. Probeer het morgen opnieuw.',
      'publish.daily_limit':
        'Je hebt vandaag al {max} keer gepubliceerd. Probeer het morgen opnieuw.',
      'address.daily_limit':
        'Vandaag kunnen er geen adressen meer worden gemaakt of gewijzigd. Probeer het morgen opnieuw.',
      'assistant.notice_required': 'Lees en accepteer de melding voordat je de assistent gebruikt.',
      'assistant.daily_limit':
        'Je team heeft de limiet van de assistent voor vandaag bereikt. Probeer het morgen opnieuw.',
      'assistant.not_understood':
        'Ik begreep dat niet. Vraag naar abonnees, betalingen, berichten of de contactlijst.',
      'assistant.owner_unavailable':
        'De assistent kan nu niet antwoorden vanwege de AI-limieten van de site. Vraag het aan de eigenaar van de site.',
      'domain.invalid':
        'Vul alleen de domeinnaam in, zoals www.mijnwinkel.nl, zonder https:// of schuine strepen.',
      'domain.limit_site': 'Elke site kan maximaal {max} eigen domeinen hebben.',
      'domain.limit_full': 'De plekken voor eigen domeinen zijn vol. Gebruik het gratis adres.',
      'domain.daily_limit':
        'Je hebt vandaag al {max} domeinen gekoppeld. Probeer het morgen opnieuw.',
      'domain.unavailable': 'De domeindienst is nu niet bereikbaar. Probeer het zo meteen opnieuw.',
    },
    pl: {
      'email.invalid': 'Podaj poprawny adres e-mail.',
      'captcha.failed': 'Nie udało się potwierdzić, że nie jesteś robotem. Spróbuj ponownie.',
      'request.rate_limited': 'Zbyt wiele próśb. Poczekaj chwilę i spróbuj ponownie.',
      'code.daily_limit':
        'Wysyłanie kodów osiągnęło dzisiejszy limit. Użyj opcji „Zaloguj się przez Google”.',
      'code.send_failed': 'Nie udało się teraz wysłać kodu. Spróbuj ponownie lub użyj Google.',
      'code.invalid': 'Błędny kod.',
      'code.expired': 'Ten kod wygasł. Poproś o nowy.',
      'code.too_many_attempts': 'Zbyt wiele błędnych prób. Poproś o nowy kod.',
      'google.failed': 'Nie udało się zalogować przez Google.',
      'delete.confirmation_mismatch': 'Wpisany tekst nie pasuje do nazwy ani adresu strony.',
      'delete.daily_limit': 'Dzisiaj usunięto już {max} stron. Spróbuj ponownie jutro.',
      'delete.incomplete': 'Zostały jeszcze pliki do usunięcia. Spróbuj usunąć stronę ponownie.',
      'delete.live_subscribers':
        'Subskrybenci z aktywnymi opłatami: {count}. Usunięcie strony nie anuluje ich subskrypcji w Asaas, więc opłaty nadal będą pobierane. Potwierdź, że to rozumiesz, aby mimo to usunąć.',
      'image.invalid': 'Ten plik nie jest obrazem, którego można użyć. Wyślij JPG, PNG lub WebP.',
      'image.too_large': 'Obraz jest za duży. Spróbuj mniejszego.',
      'image.daily_limit': 'Dzisiaj wysłano już {max} obrazów. Spróbuj ponownie jutro.',
      'slug.change_too_soon':
        'Adres można zmienić tylko raz na 30 dni. Dni do następnej zmiany: {days}.',
      'slug.change_daily_limit': 'Dzisiaj zmieniono już adres {max} razy. Spróbuj ponownie jutro.',
      'address.incomplete': 'Nowy adres nie jest jeszcze gotowy. Spróbuj zapisać ponownie.',
      'image.limit_reached':
        'Ta strona osiągnęła limit {max} obrazów. Obrazy, których nie ma na stronie ani w opublikowanej witrynie, są usuwane po jednym dniu.',
      'image.storage_full':
        'Obrazy tej strony osiągnęły limit {max} MB. Obrazy, których nie ma na stronie ani w opublikowanej witrynie, są usuwane po jednym dniu.',
      'request.invalid': 'Nieprawidłowe żądanie. Odśwież stronę i spróbuj ponownie.',
      'request.forbidden': 'To żądanie nie jest dozwolone.',
      'ai.exhausted':
        'AI osiągnęła dzisiejszy limit. Wróć jutro lub połącz swój klucz Gemini. Możesz dalej edytować ręcznie.',
      'ai.own_key_exhausted':
        'Twój klucz Gemini osiągnął dzisiejszy limit Google. Wróć jutro lub edytuj dalej ręcznie.',
      'asaas.key_rejected':
        'Asaas odrzucił Twój klucz. Sprawdź klucz i środowisko (sandbox lub produkcja).',
      'asaas.unavailable': 'Asaas nie odpowiedział w tej chwili. Spróbuj ponownie za moment.',
      'team.daily_limit': 'Zaproszenia osiągnęły dzisiejszy limit. Spróbuj jutro.',
      'team.send_failed': 'Nie udało się teraz wysłać zaproszenia. Spróbuj ponownie za chwilę.',
      'team.name_has_link':
        'Nazwa witryny zawiera adres internetowy. Zmień nazwę witryny, aby wysyłać zaproszenia.',
      'team.already_member': 'Ta osoba jest już w zespole.',
      'team.invitation_invalid':
        'To zaproszenie jest nieprawidłowe, wygasło lub dotyczy innego adresu e-mail.',
      'subscribe.unavailable': 'Ta strona nie przyjmuje teraz subskrypcji.',
      'subscribe.duplicate': 'Istnieje już aktywna subskrypcja z tym adresem e-mail.',
      'contact.unavailable': 'Ta strona nie przyjmuje teraz wiadomości.',
      'contact.stale': 'Formularz się zmienił. Odśwież stronę i wyślij go ponownie.',
      'contact.inbox_full': 'Skrzynka wiadomości tej strony jest pełna. Spróbuj ponownie później.',
      'translation.output_invalid':
        'Tłumaczenie tego pola jest nieprawidłowe i czeka na ponowienie.',
      'translation.language_incomplete':
        'Język staje się publiczny dopiero, gdy wszystkie pola są przetłumaczone.',
      'translation.batch_limit':
        'Zbyt wiele próśb o tłumaczenie w jednej publikacji. Opublikuj ponownie, aby kontynuować.',
      'panel.state_invalid': 'Ta czynność nie jest możliwa w obecnym stanie. Odśwież stronę.',
      'panel.due_date_changed':
        'Termin płatności zmienił się po przygotowaniu tej czynności. Odśwież stronę i sprawdź go.',
      'subscribe.rejected': 'Asaas odrzucił dane. Sprawdź CPF lub CNPJ i spróbuj ponownie.',
      'ai.unavailable':
        'AI teraz nie odpowiedziała. Spróbuj ponownie za chwilę. Możesz dalej edytować ręcznie.',
      'ai.key_rejected': 'Google odrzucił Twój klucz Gemini. Sprawdź klucz lub połącz inny.',
      'ai.blocked': 'AI odrzuciła tę prośbę. Spróbuj napisać ją inaczej.',
      'ai.tool_unknown': 'AI poprosiła o działanie, które nie istnieje. Nic nie zostało zmienione.',
      'ai.tool_args_invalid':
        'AI wysłała zmianę z nieprawidłowymi wartościami. Nic nie zostało zmienione.',
      'ai.tool_target_missing':
        'AI wskazała coś, czego nie ma na tej stronie. Nic nie zostało zmienione.',
      'ai.tool_rejected': 'Zmiana AI naruszyłaby regułę strony, więc nie została zastosowana.',
      'ai.catalog_full': 'Ten katalog jest pełny. Usuń jeden ze swoich stylów, aby utworzyć nowy.',
      'ai.stale':
        'Strona zmieniła się, gdy AI pracowała, więc zmiana nie została zastosowana. Spróbuj ponownie.',
      'ai.tool_limit': 'AI zażądała zbyt wielu zmian naraz. Nadmiarowe nie zostały zastosowane.',
      'ai.quota_reached':
        'Wykorzystano wszystkie kredyty AI na dziś. Wróć jutro lub edytuj dalej ręcznie.',
      'ai.request_conflict': 'To żądanie zostało już wysłane z inną akcją. Spróbuj ponownie.',
      'ai.replace_confirm':
        'Ta witryna ma już treść. Potwierdź, że chcesz zastąpić obecną stronę nową.',
      'ai.busy': 'Strona jest już tworzona. Poczekaj, aż się skończy.',
      'ai.description_unclear':
        'Nie wiadomo, o jaką firmę lub projekt chodzi. Napisz, co oferujesz i komu, i spróbuj ponownie.',
      'ai.request_unsupported':
        'Opis nie dotyczy strony o firmie lub projekcie. Opisz stronę, której potrzebujesz, i spróbuj ponownie.',
      'ai.answer_invalid':
        'Odpowiedzi AI nie dało się użyć i nic nie zostało zmienione. Spróbuj ponownie lub edytuj ręcznie.',
      'booking.unavailable': 'Ta strona nie przyjmuje teraz rezerwacji.',
      'booking.stale': 'Opcje rezerwacji się zmieniły. Odśwież stronę i spróbuj ponownie.',
      'booking.taken': 'Ten termin został właśnie zajęty. Wybierz inny termin.',
      'booking.not_offered': 'Ten termin nie jest już dostępny. Wybierz inny termin.',
      'booking.full': 'Dziś na tej stronie nie można już robić rezerwacji. Spróbuj jutro.',
      'booking.changed':
        'Ta rezerwacja zmieniła się od otwarcia listy. Lista została odświeżona: sprawdź ją i spróbuj ponownie.',
      'booking.expired':
        'Ta prośba wygasła po ponad 48 godzinach bez odpowiedzi. Nie blokuje już terminu.',
      'booking.start_passed':
        'Czas rozpoczęcia tej prośby już minął. Nie można jej już zatwierdzić.',
      'statistics.unavailable': 'Ta strona nie liczy teraz odwiedzin.',
      'testimonial.unavailable': 'Ta strona nie przyjmuje teraz opinii.',
      'testimonial.stale': 'Formularz się zmienił. Odśwież stronę i spróbuj ponownie.',
      'testimonial.changed':
        'Ta opinia zmieniła się od otwarcia listy. Odśwież stronę i sprawdź ją.',
      'testimonial.full':
        'Na tej stronie czeka wiele opinii na sprawdzenie. Spróbuj ponownie później.',
      'newsletter.unavailable': 'Ta strona nie przyjmuje teraz zapisów.',
      'newsletter.stale': 'Formularz zapisu się zmienił. Odśwież stronę i spróbuj ponownie.',
      'newsletter.full': 'Lista tej strony jest pełna. Spróbuj ponownie później.',
      'error.unexpected': 'Coś poszło nie tak. Spróbuj ponownie.',
      'name.invalid': 'Podaj nazwę do 60 znaków.',
      'slug.invalid':
        'Użyj od 3 do 32 małych liter, cyfr lub łączników, bez łącznika na początku, na końcu ani podwójnego.',
      'slug.reserved': 'Ten adres jest zarezerwowany. Wybierz inny.',
      'slug.taken': 'Ten adres jest już zajęty. Wybierz inny.',
      'site.limit_reached': 'Masz już {max} strony, to limit Twojego planu.',
      'site.not_found': 'Ta strona nie istnieje.',
      'site.suspended': 'Ta strona jest zawieszona. Skontaktuj się z pomocą.',
      'site.update_required':
        'Ta strona używa nowszego formatu, niż ta wersja edytora potrafi otworzyć. Odśwież stronę za kilka minut.',
      'draft.conflict': 'Ta strona została zapisana w innej karcie. Odśwież, aby kontynuować.',
      'draft.too_large': 'Strona jest zbyt duża, aby ją zapisać.',
      'draft.style_too_large':
        'Style elementów przekraczają limit strony. Usuń efekt i spróbuj ponownie.',
      'publish.no_visible_section': 'Aby opublikować, pozostaw widoczną co najmniej jedną sekcję.',
      'publish.font_missing_glyphs': 'Zmień czcionkę: brakuje jej liter z języka strony.',
      'publish.too_soon': 'Odczekaj kilka sekund przed kolejną publikacją.',
      'unpublish.too_soon': 'Poczekaj kilka sekund, zanim ponownie cofniesz publikację.',
      'unpublish.daily_limit':
        'Dzisiaj cofnięto już publikację {max} razy. Spróbuj ponownie jutro.',
      'publish.daily_limit': 'Dzisiaj publikowano już {max} razy. Spróbuj ponownie jutro.',
      'address.daily_limit':
        'Dzisiaj nie można już tworzyć ani zmieniać adresów. Spróbuj ponownie jutro.',
      'assistant.notice_required': 'Przeczytaj i zaakceptuj informację przed użyciem asystenta.',
      'assistant.daily_limit':
        'Twój zespół osiągnął dzisiejszy limit asystenta. Spróbuj ponownie jutro.',
      'assistant.not_understood':
        'Nie zrozumiałem. Zapytaj o subskrybentów, płatności, wiadomości lub listę kontaktów.',
      'assistant.owner_unavailable':
        'Asystent nie może teraz odpowiedzieć z powodu limitów AI strony. Skontaktuj się z właścicielem strony.',
      'domain.invalid':
        'Wpisz tylko nazwę domeny, na przykład www.mojsklep.pl, bez https:// i ukośników.',
      'domain.limit_site': 'Każda strona może mieć do {max} własnych domen.',
      'domain.limit_full': 'Miejsca na własne domeny się skończyły. Użyj darmowego adresu.',
      'domain.daily_limit': 'Dziś podłączono już {max} domen. Spróbuj ponownie jutro.',
      'domain.unavailable':
        'Nie udało się teraz połączyć z usługą domen. Spróbuj ponownie za chwilę.',
    },
    tr: {
      'email.invalid': 'Geçerli bir e-posta girin.',
      'captcha.failed': 'Robot olmadığınızı doğrulayamadık. Tekrar deneyin.',
      'request.rate_limited': 'Çok fazla istek. Biraz bekleyip tekrar deneyin.',
      'code.daily_limit':
        'Kod gönderimi bugünkü sınıra ulaştı. "Google ile giriş yap" seçeneğini kullanın.',
      'code.send_failed': 'Kod şu anda gönderilemedi. Tekrar deneyin veya Google’ı kullanın.',
      'code.invalid': 'Kod yanlış.',
      'code.expired': 'Bu kodun süresi doldu. Yeni bir kod isteyin.',
      'code.too_many_attempts': 'Çok fazla hatalı deneme. Yeni bir kod isteyin.',
      'google.failed': 'Google ile giriş yapılamadı.',
      'delete.confirmation_mismatch': 'Girilen metin sitenin adıyla veya adresiyle eşleşmiyor.',
      'delete.daily_limit': 'Bugün zaten {max} site sildiniz. Yarın tekrar deneyin.',
      'delete.incomplete': 'Hâlâ kaldırılacak dosyalar var. Siteyi yeniden silmeyi deneyin.',
      'delete.live_subscribers':
        'Faturalandırması etkin aboneler: {count}. Siteyi silmek Asaas içindeki aboneliklerini iptal etmez, ödemeler alınmaya devam eder. Yine de silmek için bunu anladığınızı onaylayın.',
      'image.invalid': 'Bu dosya kullanılabilir bir görsel değil. JPG, PNG veya WebP gönderin.',
      'image.too_large': 'Görsel çok büyük. Daha küçük bir tane deneyin.',
      'image.daily_limit': 'Bugün zaten {max} görsel yüklediniz. Yarın tekrar deneyin.',
      'slug.change_too_soon':
        'Adres 30 günde yalnızca bir kez değişebilir. Sonraki değişikliğe kalan gün: {days}.',
      'slug.change_daily_limit':
        'Bugün adresi zaten {max} kez değiştirdiniz. Yarın tekrar deneyin.',
      'address.incomplete': 'Yeni adres henüz hazır değil. Yeniden kaydetmeyi deneyin.',
      'image.limit_reached':
        'Bu site {max} görsel sınırına ulaştı. Ne sayfada ne de yayındaki sitede olan görseller bir gün sonra silinir.',
      'image.storage_full':
        'Bu sitenin görselleri {max} MB sınırına ulaştı. Ne sayfada ne de yayındaki sitede olan görseller bir gün sonra silinir.',
      'request.invalid': 'Geçersiz istek. Sayfayı yenileyip tekrar deneyin.',
      'request.forbidden': 'Bu isteğe izin verilmiyor.',
      'ai.exhausted':
        'Yapay zekâ bugünkü sınırına ulaştı. Yarın tekrar gelin veya Gemini anahtarınızı bağlayın. Elle düzenlemeye devam edebilirsiniz.',
      'ai.own_key_exhausted':
        'Gemini anahtarın bugünkü Google sınırına ulaştı. Yarın tekrar gel veya elle düzenlemeye devam et.',
      'asaas.key_rejected':
        'Asaas anahtarını reddetti. Anahtarı ve ortamı (sandbox veya üretim) kontrol et.',
      'asaas.unavailable': 'Asaas şu anda yanıt vermedi. Birazdan tekrar dene.',
      'team.daily_limit': 'Davetler bugünkü sınıra ulaştı. Yarın tekrar deneyin.',
      'team.send_failed': 'Davet şu anda gönderilemedi. Birazdan tekrar deneyin.',
      'team.name_has_link':
        'Site adı bir web adresi içeriyor. Davet göndermek için siteyi yeniden adlandırın.',
      'team.already_member': 'Bu kişi zaten ekipte.',
      'team.invitation_invalid':
        'Bu davet geçersiz, süresi dolmuş veya başka bir e-posta için hazırlanmış.',
      'subscribe.unavailable': 'Bu site şu anda abonelik kabul etmiyor.',
      'subscribe.duplicate': 'Bu e-posta ile zaten etkin bir abonelik var.',
      'contact.unavailable': 'Bu site şu anda mesaj kabul etmiyor.',
      'contact.stale': 'Form değişti. Sayfayı yenileyip tekrar gönderin.',
      'contact.inbox_full': 'Bu sitenin mesaj kutusu dolu. Daha sonra tekrar deneyin.',
      'translation.output_invalid': 'Bu alanın çevirisi geçersiz geldi ve beklemede kalıyor.',
      'translation.language_incomplete': 'Bir dil yalnızca tüm alanlar çevrildiğinde yayımlanır.',
      'translation.batch_limit':
        'Tek bir yayında çok fazla çeviri isteği oldu. Devam etmek için yeniden yayımlayın.',
      'panel.state_invalid': 'Bu işlem mevcut durumda mümkün değil. Sayfayı yenileyin.',
      'panel.due_date_changed':
        'Bu işlem hazırlandıktan sonra vade tarihi değişti. Sayfayı yenileyip kontrol edin.',
      'subscribe.rejected':
        'Asaas bilgileri reddetti. CPF veya CNPJ numarasını kontrol edip tekrar dene.',
      'ai.unavailable':
        'Yapay zekâ şu anda yanıt vermedi. Birazdan tekrar deneyin. Elle düzenlemeye devam edebilirsiniz.',
      'ai.key_rejected':
        'Google, Gemini anahtarınızı reddetti. Anahtarı kontrol edin veya başka birini bağlayın.',
      'ai.blocked': 'Yapay zekâ bu isteği reddetti. Farklı bir şekilde yazmayı deneyin.',
      'ai.tool_unknown': 'Yapay zekâ var olmayan bir işlem istedi. Hiçbir şey değiştirilmedi.',
      'ai.tool_args_invalid':
        'Yapay zekâ geçersiz değerler içeren bir değişiklik gönderdi. Hiçbir şey değiştirilmedi.',
      'ai.tool_target_missing':
        'Yapay zekâ bu sayfada olmayan bir şeye işaret etti. Hiçbir şey değiştirilmedi.',
      'ai.tool_rejected': 'Yapay zekânın değişikliği bir sayfa kuralını bozacağı için uygulanmadı.',
      'ai.catalog_full': 'Bu katalog dolu. Yenisini oluşturmak için bir stilinizi silin.',
      'ai.stale':
        'Yapay zekâ çalışırken sayfa değişti, bu yüzden değişiklik uygulanmadı. Tekrar deneyin.',
      'ai.tool_limit':
        'Yapay zekâ aynı anda çok fazla değişiklik istedi. Fazla olanlar uygulanmadı.',
      'ai.quota_reached':
        'Bugünkü yapay zekâ kredilerinizin hepsini kullandınız. Yarın tekrar gelin veya elle düzenlemeye devam edin.',
      'ai.request_conflict': 'Bu istek zaten başka bir işlemle yapıldı. Tekrar deneyin.',
      'ai.replace_confirm':
        'Bu sitede zaten içerik var. Mevcut sayfayı yenisiyle değiştirmek istediğinizi onaylayın.',
      'ai.busy': 'Zaten bir sayfa oluşturuluyor. Bitmesini bekleyin.',
      'ai.description_unclear':
        'İşletmenin veya projenin ne olduğu anlaşılmadı. Ne sunduğunuzu ve kime sunduğunuzu yazıp tekrar deneyin.',
      'ai.request_unsupported':
        'Açıklama bir işletme veya proje sayfası istemiyor. İstediğiniz siteyi anlatıp tekrar deneyin.',
      'ai.answer_invalid':
        'Yapay zekâ yanıtı kullanılamadı ve hiçbir şey değişmedi. Tekrar deneyin veya elle düzenleyin.',
      'booking.unavailable': 'Bu site şu anda randevu kabul etmiyor.',
      'booking.stale': 'Randevu seçenekleri değişti. Sayfayı yenileyip tekrar deneyin.',
      'booking.taken': 'Bu saat az önce doldu. Başka bir saat seçin.',
      'booking.not_offered': 'Bu saat artık uygun değil. Başka bir saat seçin.',
      'booking.full': 'Bu sitede bugün daha fazla randevu alınamaz. Yarın tekrar deneyin.',
      'booking.changed':
        'Bu randevu, listeyi açtığınızdan beri değişti. Liste yenilendi: kontrol edip tekrar deneyin.',
      'booking.expired':
        'Bu talep 48 saatten uzun süre yanıtsız kaldığı için süresi doldu. Artık saati tutmuyor.',
      'booking.start_passed': 'Bu talebin başlangıç saati geçti. Artık onaylanamaz.',
      'statistics.unavailable': 'Bu site şu anda ziyaretleri saymıyor.',
      'testimonial.unavailable': 'Bu site şu anda yorum kabul etmiyor.',
      'testimonial.stale': 'Form değişti. Sayfayı yenileyip tekrar deneyin.',
      'testimonial.changed':
        'Bu yorum, listeyi açtığınızdan beri değişti. Sayfayı yenileyip kontrol edin.',
      'testimonial.full':
        'Bu sitede incelenmeyi bekleyen çok yorum var. Daha sonra tekrar deneyin.',
      'newsletter.unavailable': 'Bu site şu anda kayıt kabul etmiyor.',
      'newsletter.stale': 'Kayıt formu değişti. Sayfayı yenileyip tekrar deneyin.',
      'newsletter.full': 'Bu sitenin listesi dolu. Daha sonra tekrar deneyin.',
      'error.unexpected': 'Bir sorun oluştu. Tekrar deneyin.',
      'name.invalid': 'En fazla 60 karakterlik bir ad girin.',
      'slug.invalid':
        '3–32 küçük harf, rakam veya tire kullanın; başta, sonda veya art arda tire olmasın.',
      'slug.reserved': 'Bu adres ayrılmış. Başka bir adres seçin.',
      'slug.taken': 'Bu adres kullanımda. Başka bir adres seçin.',
      'site.limit_reached': 'Planınızın sınırı olan {max} siteye ulaştınız.',
      'site.not_found': 'Bu site mevcut değil.',
      'site.suspended': 'Bu site askıya alındı. Destek ile iletişime geçin.',
      'site.update_required':
        'Bu site, editörün bu sürümünün açabileceğinden daha yeni bir biçim kullanıyor. Sayfayı birkaç dakika sonra yeniden yükleyin.',
      'draft.conflict': 'Bu site başka bir sekmede kaydedildi. Devam etmek için yeniden yükleyin.',
      'draft.too_large': 'Site kaydedilemeyecek kadar büyük.',
      'draft.style_too_large':
        'Öğe stilleri site sınırını aştı. Bir efekti kaldırıp yeniden deneyin.',
      'publish.no_visible_section': 'Yayınlamak için en az bir bölümü görünür bırakın.',
      'publish.font_missing_glyphs': 'Yazı tipini değiştirin: site dilindeki bazı harfler eksik.',
      'publish.too_soon': 'Yeniden yayınlamadan önce birkaç saniye bekleyin.',
      'unpublish.too_soon': 'Yeniden yayından kaldırmadan önce birkaç saniye bekleyin.',
      'unpublish.daily_limit': 'Bugün zaten {max} kez yayından kaldırdınız. Yarın tekrar deneyin.',
      'publish.daily_limit': 'Bugün zaten {max} kez yayınladınız. Yarın tekrar deneyin.',
      'address.daily_limit':
        'Bugün artık adres oluşturulamıyor veya değiştirilemiyor. Yarın tekrar deneyin.',
      'assistant.notice_required': 'Asistanı kullanmadan önce bildirimi okuyup kabul edin.',
      'assistant.daily_limit': 'Ekibiniz bugünkü asistan sınırına ulaştı. Yarın tekrar deneyin.',
      'assistant.not_understood':
        'Bunu anlayamadım. Aboneler, tahsilatlar, mesajlar veya kişi listesi hakkında sormayı deneyin.',
      'assistant.owner_unavailable':
        'Sitenin yapay zeka sınırları nedeniyle asistan şu anda yanıt veremiyor. Site sahibine danışın.',
      'domain.invalid':
        'Yalnızca alan adını yazın, örneğin www.magazam.com; https:// ve eğik çizgi olmadan.',
      'domain.limit_site': 'Her site en fazla {max} özel alan adına sahip olabilir.',
      'domain.limit_full': 'Özel alan adı kontenjanı doldu. Ücretsiz adresi kullanın.',
      'domain.daily_limit': 'Bugün zaten {max} alan adı bağladınız. Yarın tekrar deneyin.',
      'domain.unavailable': 'Alan adı hizmetine şu anda ulaşılamıyor. Birazdan tekrar deneyin.',
    },
    ja: {
      'email.invalid': '有効なメールアドレスを入力してください。',
      'captcha.failed': 'ロボットではないことを確認できませんでした。もう一度お試しください。',
      'request.rate_limited': 'リクエストが多すぎます。しばらく待ってからもう一度お試しください。',
      'code.daily_limit':
        '本日のコード送信は上限に達しました。「Google でログイン」をご利用ください。',
      'code.send_failed': 'コードを送信できませんでした。もう一度試すか、Google をご利用ください。',
      'code.invalid': 'コードが正しくありません。',
      'code.expired': 'このコードは期限切れです。新しいコードを取得してください。',
      'code.too_many_attempts': '入力の誤りが多すぎます。新しいコードを取得してください。',
      'google.failed': 'Google でログインできませんでした。',
      'delete.confirmation_mismatch': '入力した文字がサイト名またはアドレスと一致しません。',
      'delete.daily_limit':
        '今日はすでに {max} 件のサイトを削除しました。明日もう一度お試しください。',
      'delete.incomplete': '削除されていないファイルが残っています。もう一度削除してください。',
      'delete.live_subscribers':
        '課金が有効な購読者: {count}。サイトを削除してもAsaasの購読は解約されず、請求は続きます。それでも削除するには、内容を理解したことを確認してください。',
      'image.invalid': 'このファイルは使える画像ではありません。JPG、PNG、WebP を送ってください。',
      'image.too_large': '画像が大きすぎます。もっと小さい画像を試してください。',
      'image.daily_limit': '今日はすでに {max} 枚の画像を送りました。明日もう一度お試しください。',
      'slug.change_too_soon':
        'アドレスの変更は30日に1回までです。次に変更できるまでの日数：{days}。',
      'slug.change_daily_limit':
        '今日はすでにアドレスを{max}回変更しました。明日もう一度お試しください。',
      'address.incomplete':
        '新しいアドレスの準備がまだ終わっていません。もう一度保存してください。',
      'image.limit_reached':
        'このサイトは画像の上限 {max} 枚に達しました。ページにも公開中のサイトにもない画像は 1 日後に削除されます。',
      'image.storage_full':
        'このサイトの画像は上限の {max} MB に達しました。ページにも公開中のサイトにもない画像は 1 日後に削除されます。',
      'request.invalid': '無効なリクエストです。ページを再読み込みして、もう一度お試しください。',
      'request.forbidden': 'このリクエストは許可されていません。',
      'ai.exhausted':
        'AI は今日の上限に達しました。明日もう一度お試しいただくか、Gemini のキーを接続してください。手動での編集は続けられます。',
      'ai.own_key_exhausted':
        'お使いの Gemini キーは本日の Google の上限に達しました。明日もう一度お試しいただくか、手動で編集を続けてください。',
      'asaas.key_rejected':
        'Asaasがキーを受け付けませんでした。キーと環境（サンドボックスまたは本番）を確認してください。',
      'asaas.unavailable':
        'Asaasがいま応答しませんでした。しばらくしてからもう一度お試しください。',
      'team.daily_limit': '招待の送信が本日の上限に達しました。明日もう一度お試しください。',
      'team.send_failed':
        'いま招待を送信できませんでした。しばらくしてからもう一度お試しください。',
      'team.name_has_link':
        'サイト名にウェブアドレスが含まれています。招待を送るにはサイト名を変更してください。',
      'team.already_member': 'この人はすでにチームにいます。',
      'team.invitation_invalid': 'この招待は無効、期限切れ、または別のメールアドレス宛てです。',
      'subscribe.unavailable': 'このサイトは現在、定期購読を受け付けていません。',
      'subscribe.duplicate': 'このメールアドレスで有効な定期購読がすでにあります。',
      'contact.unavailable': 'このサイトは現在、メッセージを受け付けていません。',
      'contact.stale':
        'フォームが変更されました。ページを再読み込みして、もう一度送信してください。',
      'contact.inbox_full': 'このサイトの受信ボックスがいっぱいです。後でもう一度お試しください。',
      'translation.output_invalid': 'このフィールドの翻訳が無効だったため、保留のままです。',
      'translation.language_incomplete': 'すべてのフィールドが翻訳された言語だけが公開されます。',
      'translation.batch_limit':
        '1回の公開で翻訳リクエストが多すぎます。続けるには、もう一度公開してください。',
      'panel.state_invalid': '現在の状態ではこの操作はできません。ページを再読み込みしてください。',
      'panel.due_date_changed':
        'この操作を準備したあとに支払期日が変わりました。ページを再読み込みして確認してください。',
      'subscribe.rejected':
        'Asaasが情報を受け付けませんでした。CPFまたはCNPJを確認して、もう一度お試しください。',
      'ai.unavailable':
        'AI が今は応答しませんでした。少ししてからもう一度お試しください。手動での編集は続けられます。',
      'ai.key_rejected':
        'Google が Gemini のキーを拒否しました。キーを確認するか、別のキーを接続してください。',
      'ai.blocked': 'AI がこのリクエストを拒否しました。別の書き方でお試しください。',
      'ai.tool_unknown': 'AI が存在しない操作を要求しました。何も変更されていません。',
      'ai.tool_args_invalid': 'AI が無効な値を含む変更を送信しました。何も変更されていません。',
      'ai.tool_target_missing': 'AI がこのページにないものを指定しました。何も変更されていません。',
      'ai.tool_rejected': 'AI の変更はページのルールに反するため、適用されませんでした。',
      'ai.catalog_full':
        'このカタログはいっぱいです。新しく作るには専用スタイルを1つ削除してください。',
      'ai.stale':
        'AI の作業中にページが変更されたため、変更は適用されませんでした。もう一度お試しください。',
      'ai.tool_limit': 'AI が一度に多すぎる変更を要求しました。超過分は適用されませんでした。',
      'ai.quota_reached':
        '本日の AI クレジットをすべて使い切りました。明日またお試しいただくか、手動で編集を続けてください。',
      'ai.request_conflict':
        'このリクエストは別の操作ですでに送信されています。もう一度お試しください。',
      'ai.replace_confirm':
        'このサイトにはすでにコンテンツがあります。現在のページを新しいページに置き換えることを確認してください。',
      'ai.busy': 'すでにページを作成中です。終わるまでお待ちください。',
      'ai.description_unclear':
        'どのようなお店やプロジェクトなのかが分かりませんでした。提供するものと対象のお客様を書いて、もう一度お試しください。',
      'ai.request_unsupported':
        '説明が、お店やプロジェクトのページを求める内容ではありません。作りたいサイトを説明して、もう一度お試しください。',
      'ai.answer_invalid':
        'AIの回答を使えなかったため、何も変更されていません。もう一度試すか、手動で編集してください。',
      'booking.unavailable': 'このサイトは現在、予約を受け付けていません。',
      'booking.stale':
        '予約の内容が変更されました。ページを再読み込みして、もう一度お試しください。',
      'booking.taken': 'その時間はたった今埋まりました。別の時間を選んでください。',
      'booking.not_offered': 'その時間は予約できなくなりました。別の時間を選んでください。',
      'booking.full':
        'このサイトは本日、これ以上予約を受け付けられません。明日もう一度お試しください。',
      'booking.changed':
        'リストを開いてからこの予約が変更されました。リストを更新したので、確認してもう一度お試しください。',
      'booking.expired':
        'この依頼は48時間以上返答がなく期限切れになりました。もう時間を確保していません。',
      'booking.start_passed': 'この依頼の開始時刻はすでに過ぎています。承認できません。',
      'statistics.unavailable': 'このサイトは現在、訪問を集計していません。',
      'testimonial.unavailable': 'このサイトは現在、お客様の声を受け付けていません。',
      'testimonial.stale':
        'フォームが変更されました。ページを再読み込みして、もう一度お試しください。',
      'testimonial.changed':
        'リストを開いてからこの投稿が変更されました。ページを再読み込みして確認してください。',
      'testimonial.full':
        'このサイトでは確認待ちの投稿が多くなっています。しばらくしてからもう一度お試しください。',
      'newsletter.unavailable': 'このサイトは現在、登録を受け付けていません。',
      'newsletter.stale':
        '登録フォームが変更されました。ページを再読み込みして、もう一度お試しください。',
      'newsletter.full': 'このサイトのリストは満員です。しばらくしてからもう一度お試しください。',
      'error.unexpected': '問題が発生しました。もう一度お試しください。',
      'name.invalid': '60文字以内で名前を入力してください。',
      'slug.invalid':
        '3〜32文字の英小文字、数字、ハイフンを使ってください。先頭と末尾のハイフン、連続するハイフンは使えません。',
      'slug.reserved': 'このアドレスは予約されています。別のものを選んでください。',
      'slug.taken': 'このアドレスは使われています。別のものを選んでください。',
      'site.limit_reached': 'プランの上限である{max}件のサイトがすでにあります。',
      'site.not_found': 'このサイトは存在しません。',
      'site.suspended': 'このサイトは停止されています。サポートにお問い合わせください。',
      'site.update_required':
        'このサイトは、このバージョンのエディターで開ける形式より新しい形式です。数分後にページを再読み込みしてください。',
      'draft.conflict': 'このサイトは別のタブで保存されました。再読み込みして続けてください。',
      'draft.too_large': 'サイトが大きすぎて保存できません。',
      'draft.style_too_large':
        '要素のスタイルがサイトの上限を超えています。効果を1つ外して、もう一度お試しください。',
      'publish.no_visible_section': '公開するには、少なくとも1つのセクションを表示してください。',
      'publish.font_missing_glyphs':
        'フォントを変更してください。サイトの言語の文字が不足しています。',
      'publish.too_soon': '数秒待ってから、もう一度公開してください。',
      'unpublish.too_soon': 'もう一度公開を停止する前に、数秒お待ちください。',
      'unpublish.daily_limit':
        '今日はすでに{max}回公開を停止しました。明日もう一度お試しください。',
      'publish.daily_limit': '今日はすでに{max}回公開しました。明日もう一度お試しください。',
      'address.daily_limit':
        '今日はこれ以上アドレスの作成や変更ができません。明日もう一度お試しください。',
      'assistant.notice_required': 'アシスタントを使う前に、案内を読んで同意してください。',
      'assistant.daily_limit':
        'チームの本日のアシスタント利用上限に達しました。明日もう一度お試しください。',
      'assistant.not_understood':
        '理解できませんでした。購読者、請求、メッセージ、連絡先リストについて聞いてみてください。',
      'assistant.owner_unavailable':
        'サイトの AI の上限のため、アシスタントは今は答えられません。サイトの所有者にご連絡ください。',
      'domain.invalid':
        'https:// やスラッシュを付けず、www.mystore.com のようにドメイン名だけを入力してください。',
      'domain.limit_site': '1つのサイトに接続できる独自ドメインは最大{max}件です。',
      'domain.limit_full': '独自ドメインの空きがなくなりました。無料のアドレスをご利用ください。',
      'domain.daily_limit':
        '今日はすでに{max}件のドメインを接続しました。明日もう一度お試しください。',
      'domain.unavailable':
        'ドメインのサービスに接続できませんでした。しばらくしてからもう一度お試しください。',
    },
    ko: {
      'email.invalid': '올바른 이메일을 입력하세요.',
      'captcha.failed': '로봇이 아닌지 확인하지 못했습니다. 다시 시도하세요.',
      'request.rate_limited': '요청이 너무 많습니다. 잠시 후 다시 시도하세요.',
      'code.daily_limit': '오늘 코드 발송 한도에 도달했습니다. "Google로 로그인"을 이용하세요.',
      'code.send_failed': '지금은 코드를 보낼 수 없습니다. 다시 시도하거나 Google을 이용하세요.',
      'code.invalid': '코드가 올바르지 않습니다.',
      'code.expired': '만료된 코드입니다. 새 코드를 요청하세요.',
      'code.too_many_attempts': '잘못된 시도가 너무 많습니다. 새 코드를 요청하세요.',
      'google.failed': 'Google로 로그인하지 못했습니다.',
      'delete.confirmation_mismatch': '입력한 텍스트가 사이트 이름 또는 주소와 일치하지 않습니다.',
      'delete.daily_limit': '오늘 이미 사이트를 {max}개 삭제했습니다. 내일 다시 시도하세요.',
      'delete.incomplete': '아직 삭제할 파일이 남아 있습니다. 사이트를 다시 삭제해 주세요.',
      'delete.live_subscribers':
        '결제가 활성화된 구독자: {count}. 사이트를 삭제해도 Asaas의 구독은 해지되지 않아 결제가 계속됩니다. 그래도 삭제하려면 이해했음을 확인해 주세요.',
      'image.invalid': '사용할 수 있는 이미지가 아닙니다. JPG, PNG 또는 WebP를 보내 주세요.',
      'image.too_large': '이미지가 너무 큽니다. 더 작은 이미지를 사용해 보세요.',
      'image.daily_limit': '오늘 이미 이미지 {max}개를 올렸습니다. 내일 다시 시도해 주세요.',
      'slug.change_too_soon':
        '주소는 30일에 한 번만 변경할 수 있습니다. 다음 변경까지 남은 일수: {days}.',
      'slug.change_daily_limit': '오늘 이미 주소를 {max}번 변경했습니다. 내일 다시 시도하세요.',
      'address.incomplete': '새 주소가 아직 준비되지 않았습니다. 다시 저장해 보세요.',
      'image.limit_reached':
        '이 사이트는 이미지 한도 {max}개에 도달했습니다. 페이지와 게시된 사이트 어디에도 없는 이미지는 하루 뒤에 삭제됩니다.',
      'image.storage_full':
        '이 사이트의 이미지가 한도 {max}MB에 도달했습니다. 페이지와 게시된 사이트 어디에도 없는 이미지는 하루 뒤에 삭제됩니다.',
      'request.invalid': '잘못된 요청입니다. 페이지를 새로 고친 후 다시 시도하세요.',
      'request.forbidden': '허용되지 않는 요청입니다.',
      'ai.exhausted':
        'AI가 오늘 한도에 도달했습니다. 내일 다시 오시거나 Gemini 키를 연결하세요. 직접 편집은 계속할 수 있습니다.',
      'ai.own_key_exhausted':
        'Gemini 키가 오늘의 Google 한도에 도달했습니다. 내일 다시 오거나 직접 계속 편집하세요.',
      'asaas.key_rejected':
        'Asaas가 키를 거부했습니다. 키와 환경(샌드박스 또는 운영)을 확인하세요.',
      'asaas.unavailable': 'Asaas가 지금 응답하지 않았습니다. 잠시 후 다시 시도하세요.',
      'team.daily_limit': '초대 발송이 오늘 한도에 도달했습니다. 내일 다시 시도하세요.',
      'team.send_failed': '지금은 초대를 보낼 수 없습니다. 잠시 후 다시 시도하세요.',
      'team.name_has_link':
        '사이트 이름에 웹 주소가 들어 있습니다. 초대를 보내려면 사이트 이름을 바꾸세요.',
      'team.already_member': '이 사람은 이미 팀에 있습니다.',
      'team.invitation_invalid': '이 초대는 유효하지 않거나 만료되었거나 다른 이메일용입니다.',
      'subscribe.unavailable': '이 사이트는 지금 구독을 받지 않습니다.',
      'subscribe.duplicate': '이 이메일로 이미 활성 구독이 있습니다.',
      'contact.unavailable': '이 사이트는 지금 메시지를 받지 않습니다.',
      'contact.stale': '양식이 변경되었습니다. 페이지를 새로 고친 뒤 다시 보내 주세요.',
      'contact.inbox_full': '이 사이트의 메시지함이 가득 찼습니다. 나중에 다시 시도해 주세요.',
      'translation.output_invalid': '이 필드의 번역이 올바르지 않아 보류 상태로 남습니다.',
      'translation.language_incomplete': '모든 필드가 번역된 언어만 공개됩니다.',
      'translation.batch_limit':
        '한 번의 게시에서 번역 요청이 너무 많습니다. 계속하려면 다시 게시하세요.',
      'panel.state_invalid': '현재 상태에서는 이 작업을 할 수 없습니다. 페이지를 새로고침하세요.',
      'panel.due_date_changed':
        '이 작업을 준비한 뒤 만기일이 바뀌었습니다. 페이지를 새로고침하고 확인하세요.',
      'subscribe.rejected':
        'Asaas가 정보를 거부했습니다. CPF 또는 CNPJ를 확인하고 다시 시도하세요.',
      'ai.unavailable':
        'AI가 지금 응답하지 않았습니다. 잠시 후 다시 시도하세요. 직접 편집은 계속할 수 있습니다.',
      'ai.key_rejected': 'Google이 Gemini 키를 거부했습니다. 키를 확인하거나 다른 키를 연결하세요.',
      'ai.blocked': 'AI가 이 요청을 거부했습니다. 다른 방식으로 작성해 보세요.',
      'ai.tool_unknown': 'AI가 존재하지 않는 작업을 요청했습니다. 아무것도 변경되지 않았습니다.',
      'ai.tool_args_invalid':
        'AI가 잘못된 값이 포함된 변경을 보냈습니다. 아무것도 변경되지 않았습니다.',
      'ai.tool_target_missing':
        'AI가 이 페이지에 없는 항목을 가리켰습니다. 아무것도 변경되지 않았습니다.',
      'ai.tool_rejected': 'AI의 변경이 페이지 규칙을 위반하여 적용되지 않았습니다.',
      'ai.catalog_full': '이 카탈로그는 가득 찼습니다. 새로 만들려면 스타일 하나를 삭제하세요.',
      'ai.stale':
        'AI가 작업하는 동안 페이지가 바뀌어 변경이 적용되지 않았습니다. 다시 시도해 보세요.',
      'ai.tool_limit':
        'AI가 한 번에 너무 많은 변경을 요청했습니다. 초과한 변경은 적용되지 않았습니다.',
      'ai.quota_reached':
        '오늘의 AI 크레딧을 모두 사용했습니다. 내일 다시 오거나 직접 계속 편집하세요.',
      'ai.request_conflict': '이 요청은 이미 다른 작업으로 전송되었습니다. 다시 시도하세요.',
      'ai.replace_confirm':
        '이 사이트에는 이미 콘텐츠가 있습니다. 현재 페이지를 새 페이지로 바꾸는 것을 확인하세요.',
      'ai.busy': '이미 페이지를 만드는 중입니다. 끝날 때까지 기다리세요.',
      'ai.description_unclear':
        '어떤 사업이나 프로젝트인지 분명하지 않습니다. 무엇을 누구에게 제공하는지 적고 다시 시도하세요.',
      'ai.request_unsupported':
        '설명이 사업이나 프로젝트 페이지를 요청하는 내용이 아닙니다. 원하는 사이트를 설명하고 다시 시도하세요.',
      'ai.answer_invalid':
        'AI 답변을 사용할 수 없어 아무것도 바뀌지 않았습니다. 다시 시도하거나 직접 편집하세요.',
      'booking.unavailable': '이 사이트는 지금 예약을 받지 않습니다.',
      'booking.stale': '예약 옵션이 변경되었습니다. 페이지를 새로고침한 뒤 다시 시도하세요.',
      'booking.taken': '그 시간은 방금 예약되었습니다. 다른 시간을 선택하세요.',
      'booking.not_offered': '그 시간은 더 이상 예약할 수 없습니다. 다른 시간을 선택하세요.',
      'booking.full': '이 사이트는 오늘 더 이상 예약을 받을 수 없습니다. 내일 다시 시도하세요.',
      'booking.changed':
        '목록을 연 뒤 이 예약이 바뀌었습니다. 목록을 새로 고쳤으니 확인한 뒤 다시 시도하세요.',
      'booking.expired':
        '이 요청은 48시간 넘게 답이 없어 만료되었습니다. 더 이상 시간을 잡고 있지 않습니다.',
      'booking.start_passed': '이 요청의 시작 시간이 이미 지났습니다. 더 이상 승인할 수 없습니다.',
      'statistics.unavailable': '이 사이트는 지금 방문을 집계하지 않습니다.',
      'testimonial.unavailable': '이 사이트는 지금 후기를 받지 않습니다.',
      'testimonial.stale': '양식이 변경되었습니다. 페이지를 새로고침한 뒤 다시 시도하세요.',
      'testimonial.changed': '목록을 연 뒤 이 후기가 바뀌었습니다. 페이지를 새로고침해 확인하세요.',
      'testimonial.full': '이 사이트에는 검토 대기 중인 후기가 많습니다. 나중에 다시 시도하세요.',
      'newsletter.unavailable': '이 사이트는 지금 가입을 받지 않습니다.',
      'newsletter.stale': '가입 양식이 변경되었습니다. 페이지를 새로고침한 뒤 다시 시도하세요.',
      'newsletter.full': '이 사이트의 목록이 가득 찼습니다. 나중에 다시 시도하세요.',
      'error.unexpected': '문제가 발생했습니다. 다시 시도하세요.',
      'name.invalid': '60자 이내의 이름을 입력해 주세요.',
      'slug.invalid':
        '3~32자의 영문 소문자, 숫자, 하이픈을 사용해 주세요. 처음과 끝, 연속 하이픈은 안 됩니다.',
      'slug.reserved': '예약된 주소입니다. 다른 주소를 선택해 주세요.',
      'slug.taken': '이미 사용 중인 주소입니다. 다른 주소를 선택해 주세요.',
      'site.limit_reached': '이미 요금제 한도인 {max}개의 사이트가 있습니다.',
      'site.not_found': '존재하지 않는 사이트입니다.',
      'site.suspended': '이 사이트는 정지되었습니다. 지원팀에 문의하세요.',
      'site.update_required':
        '이 사이트는 이 버전의 편집기가 열 수 있는 형식보다 새로운 형식입니다. 몇 분 후에 페이지를 새로고침해 주세요.',
      'draft.conflict': '이 사이트는 다른 탭에서 저장되었습니다. 새로고침 후 계속하세요.',
      'draft.too_large': '사이트가 너무 커서 저장할 수 없습니다.',
      'draft.style_too_large':
        '요소 스타일이 사이트 한도를 넘었습니다. 효과를 하나 제거하고 다시 시도하세요.',
      'publish.no_visible_section': '게시하려면 섹션을 하나 이상 표시해 두세요.',
      'publish.font_missing_glyphs': '글꼴을 바꾸세요. 사이트 언어의 글자가 없습니다.',
      'publish.too_soon': '몇 초 후에 다시 게시하세요.',
      'unpublish.too_soon': '다시 게시를 취소하기 전에 몇 초 기다려 주세요.',
      'unpublish.daily_limit': '오늘 이미 {max}번 게시를 취소했습니다. 내일 다시 시도하세요.',
      'publish.daily_limit': '오늘 이미 {max}번 게시했습니다. 내일 다시 시도하세요.',
      'address.daily_limit':
        '오늘은 더 이상 주소를 만들거나 바꿀 수 없습니다. 내일 다시 시도하세요.',
      'assistant.notice_required': '어시스턴트를 사용하기 전에 안내를 읽고 동의해 주세요.',
      'assistant.daily_limit':
        '팀의 오늘 어시스턴트 사용 한도에 도달했습니다. 내일 다시 시도해 주세요.',
      'assistant.not_understood':
        '이해하지 못했습니다. 구독자, 청구, 메시지, 연락처 목록에 대해 물어보세요.',
      'assistant.owner_unavailable':
        '사이트의 AI 한도 때문에 지금은 어시스턴트가 답할 수 없습니다. 사이트 소유자에게 문의하세요.',
      'domain.invalid': 'https://나 슬래시 없이 www.mystore.com처럼 도메인 이름만 입력하세요.',
      'domain.limit_site': '사이트마다 사용자 도메인을 최대 {max}개까지 연결할 수 있습니다.',
      'domain.limit_full': '사용자 도메인 자리가 모두 찼습니다. 무료 주소를 사용하세요.',
      'domain.daily_limit': '오늘 이미 도메인을 {max}개 연결했습니다. 내일 다시 시도하세요.',
      'domain.unavailable': '지금은 도메인 서비스에 연결할 수 없습니다. 잠시 후 다시 시도하세요.',
    },
    'zh-Hans': {
      'email.invalid': '请输入有效的邮箱地址。',
      'captcha.failed': '无法确认你不是机器人，请重试。',
      'request.rate_limited': '请求过于频繁，请稍候再试。',
      'code.daily_limit': '今天的验证码发送量已达上限，请使用“使用 Google 登录”。',
      'code.send_failed': '暂时无法发送验证码，请重试或使用 Google 登录。',
      'code.invalid': '验证码错误。',
      'code.expired': '验证码已过期，请重新获取。',
      'code.too_many_attempts': '错误次数过多，请重新获取验证码。',
      'google.failed': '无法使用 Google 登录。',
      'delete.confirmation_mismatch': '输入的文字与网站名称或地址不一致。',
      'delete.daily_limit': '你今天已删除 {max} 个网站。请明天再试。',
      'delete.incomplete': '仍有文件待删除。请再次尝试删除网站。',
      'delete.live_subscribers':
        '仍在计费的订阅者：{count}。删除网站不会取消他们在 Asaas 中的订阅，扣款会继续。请确认你已了解，以便仍然删除。',
      'image.invalid': '此文件不是可用的图片。请发送 JPG、PNG 或 WebP。',
      'image.too_large': '图片太大了。请换一张小一点的。',
      'image.daily_limit': '你今天已上传 {max} 张图片。请明天再试。',
      'slug.change_too_soon': '网址每 30 天只能更改一次。距下次可更改还有 {days} 天。',
      'slug.change_daily_limit': '你今天已更改网址 {max} 次。请明天再试。',
      'address.incomplete': '新网址尚未就绪。请再次保存。',
      'image.limit_reached':
        '此网站的图片已达上限 {max} 张。页面和已发布网站都未使用的图片会在一天后删除。',
      'image.storage_full':
        '此网站的图片已达上限 {max} MB。页面和已发布网站都未使用的图片会在一天后删除。',
      'request.invalid': '请求无效，请刷新页面后重试。',
      'request.forbidden': '不允许执行此请求。',
      'ai.exhausted':
        'AI 已达到今天的上限。请明天再来，或连接你的 Gemini 密钥。你可以继续手动编辑。',
      'ai.own_key_exhausted':
        '您的 Gemini 密钥今天已达到 Google 的使用上限。请明天再来，或继续手动编辑。',
      'asaas.key_rejected': 'Asaas 拒绝了你的密钥。请检查密钥和环境（沙盒或正式环境）。',
      'asaas.unavailable': 'Asaas 暂时没有响应。请稍后再试。',
      'team.daily_limit': '邀请已达到今日上限。请明天再试。',
      'team.send_failed': '暂时无法发送邀请。请稍后再试。',
      'team.name_has_link': '网站名称包含网址。请先修改网站名称再发送邀请。',
      'team.already_member': '此人已在团队中。',
      'team.invitation_invalid': '此邀请无效、已过期，或是发给其他邮箱的。',
      'subscribe.unavailable': '此网站目前不接受订阅。',
      'subscribe.duplicate': '此邮箱已有一个有效订阅。',
      'contact.unavailable': '此网站目前不接收消息。',
      'contact.stale': '表单已更改。请刷新页面后重新发送。',
      'contact.inbox_full': '此网站的收件箱已满。请稍后再试。',
      'translation.output_invalid': '此字段的翻译无效，仍处于待处理状态。',
      'translation.language_incomplete': '只有所有字段都已翻译，语言才会公开。',
      'translation.batch_limit': '一次发布中的翻译请求过多。请再次发布以继续。',
      'panel.state_invalid': '当前状态下无法执行此操作。请刷新页面。',
      'panel.due_date_changed': '准备此操作后到期日发生了变化。请刷新页面并检查。',
      'subscribe.rejected': 'Asaas 拒绝了这些信息。请检查 CPF 或 CNPJ 后重试。',
      'ai.unavailable': 'AI 暂时没有回应。请稍后再试。你可以继续手动编辑。',
      'ai.key_rejected': 'Google 拒绝了你的 Gemini 密钥。请检查密钥或连接另一个。',
      'ai.blocked': 'AI 拒绝了此请求。请换一种方式描述。',
      'ai.tool_unknown': 'AI 请求了不存在的操作。未做任何更改。',
      'ai.tool_args_invalid': 'AI 发送的更改包含无效的值。未做任何更改。',
      'ai.tool_target_missing': 'AI 指向了此页面上不存在的内容。未做任何更改。',
      'ai.tool_rejected': 'AI 的更改会违反页面规则，因此未应用。',
      'ai.catalog_full': '此目录已满。删除一个专属样式后才能再创建。',
      'ai.stale': 'AI 工作期间页面已发生变化，因此更改未应用。请重试。',
      'ai.tool_limit': 'AI 一次请求了过多更改。多出的更改未应用。',
      'ai.quota_reached': '今天的 AI 额度已用完。请明天再来，或继续手动编辑。',
      'ai.request_conflict': '此请求已用其他操作提交过。请重试。',
      'ai.replace_confirm': '此网站已有内容。请确认要用新页面替换当前页面。',
      'ai.busy': '已有页面正在创建。请等待完成。',
      'ai.description_unclear': '无法判断是什么业务或项目。请说明您提供什么、面向谁，然后重试。',
      'ai.request_unsupported':
        '该描述不是在请求创建业务或项目页面。请描述您想要的网站，然后重试。',
      'ai.answer_invalid': '无法使用 AI 的回答，未做任何更改。请重试或手动编辑。',
      'booking.unavailable': '该网站目前不接受预约。',
      'booking.stale': '预约选项已更改。请刷新页面后重试。',
      'booking.taken': '该时间刚刚被预约。请选择其他时间。',
      'booking.not_offered': '该时间已无法预约。请选择其他时间。',
      'booking.full': '该网站今天无法再接受预约。请明天再试。',
      'booking.changed': '自你打开列表后，这条预约已发生变化。列表已刷新，请确认后再试。',
      'booking.expired': '这条请求超过 48 小时未回复，已过期，不再占用时间。',
      'booking.start_passed': '这条请求的开始时间已过，无法再批准。',
      'statistics.unavailable': '该网站目前不统计访问。',
      'testimonial.unavailable': '该网站目前不接受评价。',
      'testimonial.stale': '表单已更改。请刷新页面后重试。',
      'testimonial.changed': '自你打开列表后，这条评价已发生变化。请刷新页面后再确认。',
      'testimonial.full': '该网站有许多评价正在等待审核。请稍后再试。',
      'newsletter.unavailable': '该网站目前不接受订阅。',
      'newsletter.stale': '订阅表单已更改。请刷新页面后重试。',
      'newsletter.full': '该网站的订阅名单已满。请稍后再试。',
      'error.unexpected': '出了点问题，请重试。',
      'name.invalid': '请输入不超过60个字符的名称。',
      'slug.invalid':
        '请使用3到32个小写字母、数字或连字符，开头、结尾不能是连字符，也不能连续使用。',
      'slug.reserved': '该地址为保留地址，请换一个。',
      'slug.taken': '该地址已被使用，请换一个。',
      'site.limit_reached': '您已有 {max} 个网站，达到套餐上限。',
      'site.not_found': '该网站不存在。',
      'site.suspended': '该网站已被暂停。请联系支持团队。',
      'site.update_required':
        '该网站使用的格式比此版本编辑器能打开的更新。请几分钟后重新加载页面。',
      'draft.conflict': '该网站已在另一个标签页中保存。请重新加载后继续。',
      'draft.too_large': '网站过大，无法保存。',
      'draft.style_too_large': '元素样式超出了网站上限。请移除一个效果后重试。',
      'publish.no_visible_section': '至少保留一个可见版块才能发布。',
      'publish.font_missing_glyphs': '请更换字体：它缺少网站语言使用的字母。',
      'publish.too_soon': '请稍等几秒后再发布。',
      'unpublish.too_soon': '请等几秒钟再取消发布。',
      'unpublish.daily_limit': '你今天已取消发布 {max} 次。请明天再试。',
      'publish.daily_limit': '你今天已发布 {max} 次。请明天再试。',
      'address.daily_limit': '今天无法再创建或更改网址。请明天再试。',
      'assistant.notice_required': '使用助手前，请先阅读并接受提示。',
      'assistant.daily_limit': '您的团队今天已达到助手的使用上限。请明天再试。',
      'assistant.not_understood': '我没能理解。请试着询问订阅者、扣款、消息或联系人名单。',
      'assistant.owner_unavailable': '由于网站的 AI 限额，助手现在无法回答。请联系网站所有者。',
      'domain.invalid': '只需填写域名，例如 www.mystore.com，不要带 https:// 或斜杠。',
      'domain.limit_site': '每个网站最多可绑定 {max} 个自有域名。',
      'domain.limit_full': '自有域名名额已满，请使用免费地址。',
      'domain.daily_limit': '你今天已经绑定了 {max} 个域名，请明天再试。',
      'domain.unavailable': '暂时无法连接域名服务，请稍后再试。',
    },
  },
});

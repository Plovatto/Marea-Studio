import { defineCatalog } from '../catalog.ts';

export const studio = defineCatalog({
  locales: ['pt-BR'],
  messages: {
    'pt-BR': {
      signInTitle: 'Entrar no Marea Studio',
      emailLabel: 'Seu e-mail',
      sendCode: 'Receber código',
      codeLabel: 'Código de 6 dígitos',
      codeSent: 'Enviamos um código para {email}.',
      confirmCode: 'Entrar',
      changeEmail: 'Usar outro e-mail',
      google: 'Entrar com Google',
      signedInAs: 'Você entrou como {email}.',
      signOut: 'Sair',
      invalid_email: 'Informe um e-mail válido.',
      captcha: 'Não foi possível confirmar que você não é um robô. Tente de novo.',
      rate_limited: 'Muitos pedidos. Espere um pouco e tente de novo.',
      daily_limit: 'O envio de códigos atingiu o limite de hoje. Use "Entrar com Google".',
      send_failed: 'Não foi possível enviar o código agora. Tente de novo ou use o Google.',
      invalid_code: 'Código incorreto.',
      expired_code: 'Este código expirou. Peça um novo.',
      too_many_attempts: 'Muitas tentativas erradas. Peça um novo código.',
      google_failed: 'Não foi possível entrar com o Google.',
    },
  },
});

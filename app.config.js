/**
 * Config dinâmica por cima do app.json. O google-services.json (Firebase, usado pelo push no
 * Android) fica fora do repositório: quem gera o APK aponta o arquivo em GOOGLE_SERVICES_JSON.
 * Sem a variável, o app é gerado sem push.
 */
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
});

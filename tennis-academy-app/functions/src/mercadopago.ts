import { HttpsError } from 'firebase-functions/v2/https';
import { MercadoPagoConfig } from 'mercadopago';

// MERCADOPAGO_ACCESS_TOKEN: credencial unica de Mercado Pago (TEST-... en sandbox,
// APP_USR-... en produccion). A diferencia de Transbank no hace falta distinguir
// ambiente/comercio/api-key por separado, el prefijo del token ya lo indica.
export function getMercadoPagoClient(): MercadoPagoConfig {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    throw new HttpsError('failed-precondition', 'Falta configurar MERCADOPAGO_ACCESS_TOKEN.');
  }
  return new MercadoPagoConfig({ accessToken });
}

// URL publica del webhook (mercadoPagoWebhook en payments.ts) que Mercado Pago llama
// servidor-a-servidor cuando el estado de un pago cambia. Se conoce recien despues del
// primer deploy (las Cloud Functions v2 generan su URL con un hash), por eso se deja
// como variable de entorno a completar luego.
export function getNotificationUrl(): string {
  const url = process.env.MERCADOPAGO_NOTIFICATION_URL;
  if (!url) {
    throw new HttpsError('failed-precondition', 'Falta configurar MERCADOPAGO_NOTIFICATION_URL.');
  }
  return url;
}

// URL publica a la que Mercado Pago redirige el navegador del usuario (back_urls) luego
// de pagar. Es solo para la UX del WebView -- la confirmacion real del pago llega por el
// webhook de arriba, nunca por esta redireccion del navegador.
export function getReturnUrl(): string {
  const url = process.env.MERCADOPAGO_RETURN_URL;
  if (!url) {
    throw new HttpsError('failed-precondition', 'Falta configurar MERCADOPAGO_RETURN_URL.');
  }
  return url;
}

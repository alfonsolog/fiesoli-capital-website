/* Site settings — edit these values, no other file needs to change.
   phone / email: shown in the header, apply section and links.
   formEndpoint: URL that receives application + newsletter submissions as JSON (POST).
     Works with Formspree, Make/Zapier webhooks, n8n, or your CRM's webhook.
     Leave empty to run in demo mode (form validates and shows a thank-you, nothing is sent). */
window.FIESOLI_CONFIG = {
  phone: "",            // e.g. "(555) 123-4567"
  email: "",            // e.g. "info@fiesolicapital.com"
  formEndpoint: ""      // e.g. "https://formspree.io/f/xxxxxxx"
};

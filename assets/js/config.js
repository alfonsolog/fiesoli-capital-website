/* Site settings — edit these values, no other file needs to change.
   phone:     shown in the header and apply section; click-to-call link.
   whatsapp:  number in international format, digits only (used for wa.me links).
   email:     shown in the apply section; mailto link.
   formEndpoint: URL that receives application + newsletter submissions as JSON (POST).
     Works with Formspree, Make/Zapier webhooks, n8n, or your CRM's webhook.
     Leave empty and applications are sent to WhatsApp instead (the applicant's
     WhatsApp opens with their details pre-filled), so no lead is lost. */
window.FIESOLI_CONFIG = {
  phone: "+1 (475) 218-6555",
  whatsapp: "14752186555",
  email: "info@fiesolicapital.com",
  formEndpoint: ""
};

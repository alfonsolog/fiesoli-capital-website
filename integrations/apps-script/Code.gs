/**
 * Fiesoli Capital — funding application receiver (Google Apps Script web app).
 *
 * Receives the application posted by www.fiesolicapital.com/apply.html, then:
 *   1. builds a branded PDF of the application (with the applicant's signature),
 *   2. saves the PDF and uploaded documents to a private Google Drive folder,
 *   3. emails the PDF + documents to NOTIFY_TO,
 *   4. sends the applicant a short confirmation (no sensitive data).
 *
 * Deploy: Deploy > New deployment > Web app · Execute as: Me · Who has access: Anyone.
 * Put the web app URL in assets/js/config.js -> applyEndpoint.
 */
var NOTIFY_TO = "sales@fiesolicapital.com,info@fiesolicapital.com"; // comma-separated
var REPLY_TO = "info@fiesolicapital.com";  // where applicant replies go
var DRIVE_FOLDER = "Fiesoli Capital Applications";
var LOGO_URL = "https://www.fiesolicapital.com/assets/img/logo.png";
var MAX_EMAIL_ATTACH = 22 * 1024 * 1024; // Gmail limit is 25 MB

var SECTIONS = [
  ["Business information", [
    ["legal_business_name", "Legal business name"], ["dba", "DBA"], ["business_address", "Business address"],
    ["business_city", "City"], ["business_state", "State"], ["business_zip", "ZIP"],
    ["business_phone", "Business phone"], ["business_email", "Business email"], ["ein", "EIN"], ["industry", "Industry"], ["business_start", "Business started (MM/YYYY)"]]],
  ["Owner information", [
    ["owner_name", "Full name (owner)"], ["owner_dob", "Date of birth (MM/DD/YYYY)"], ["owner_ssn", "SSN / ITIN"],
    ["owner_ownership", "Ownership %"], ["owner_address", "Home address"], ["owner_phone", "Phone"], ["owner_email", "Email"]]],
  ["Business financial information", [
    ["monthly_revenue", "Monthly revenue ($)"], ["amount_required", "Amount required ($)"], ["time_in_business", "Time in business"],
    ["bank_name", "Business bank name"], ["bank_active", "Active business bank account"]]],
  ["Authorization", [["signature_date", "Signature date (MM/DD/YYYY)"], ["authorization", "Credit & contact authorization"]]]
];
var FILE_LABELS = { bank_statements: "Bank statement", id_document: "Driver license / passport", voided_check: "Voided check" };

function doGet() {
  return json_({ ok: true, service: "Fiesoli Capital application receiver" });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var f = body.fields || {};
    if (!f.legal_business_name || !f.owner_name || !f.owner_email) throw new Error("Missing required fields");
    var ref = String(body.reference || ("FC-" + new Date().getTime())).replace(/[^A-Z0-9-]/gi, "").slice(0, 30);
    var business = String(f.legal_business_name).slice(0, 80);
    var es = body.lang === "es";

    // Documents
    var docs = (body.files || []).map(function (d, i) {
      var label = FILE_LABELS[d.field] || "Document";
      var safe = String(d.name || ("file-" + i)).replace(/[^\w.\- ]/g, "_");
      return Utilities.newBlob(Utilities.base64Decode(d.data), d.type || "application/octet-stream", label + " - " + safe);
    });

    // PDF
    var pdf = Utilities.newBlob(applicationHtml_(f, body, ref, docs), MimeType.HTML, "application.html")
      .getAs(MimeType.PDF).setName("Application " + ref + " - " + business + ".pdf");

    // Drive copy
    var folder = getFolder_(DRIVE_FOLDER).createFolder(Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd") + " " + business + " " + ref);
    folder.createFile(pdf);
    docs.forEach(function (b) { folder.createFile(b); });

    // Email to Fiesoli
    var attachments = [pdf], size = pdf.getBytes().length, skipped = [];
    docs.forEach(function (b) {
      var s = b.getBytes().length;
      if (size + s <= MAX_EMAIL_ATTACH) { attachments.push(b); size += s; } else { skipped.push(b.getName()); }
    });
    var ssn = String(f.owner_ssn || "");
    var html =
      '<div style="font-family:Arial,sans-serif;color:#17210A">' +
      '<h2 style="margin:0 0 8px">New funding application</h2>' +
      '<p style="margin:0 0 16px;color:#4B5640">Reference <b>' + esc_(ref) + "</b>" + (es ? ' · <b style="color:#8A6512">Applied in SPANISH — reply in Spanish</b>' : "") + "</p>" +
      row_("Business", business) + row_("Owner", f.owner_name) + row_("Amount required", "$" + (f.amount_required || "")) +
      row_("Monthly revenue", "$" + (f.monthly_revenue || "")) + row_("Time in business", f.time_in_business + (f.business_start ? " (since " + f.business_start + ")" : "")) +
      row_("Industry", f.industry) + row_("Phone", f.owner_phone) + row_("Email", f.owner_email) +
      row_("SSN / ITIN", ssn ? "***-**-" + ssn.slice(-4) + " (full number in the PDF)" : "") +
      '<p style="margin-top:16px">The full application PDF and documents are attached and saved in Google Drive: <a href="' + folder.getUrl() + '">' + esc_(folder.getName()) + "</a></p>" +
      (skipped.length ? '<p style="color:#8A6512">Too large to attach (saved in Drive): ' + esc_(skipped.join(", ")) + "</p>" : "") +
      "</div>";
    MailApp.sendEmail({
      to: NOTIFY_TO,
      replyTo: f.owner_email,
      subject: (es ? "[ES] " : "") + "New funding application — " + business + " — $" + (f.amount_required || "") + " (" + ref + ")",
      htmlBody: html,
      attachments: attachments,
      name: "Fiesoli Capital Website"
    });

    // Confirmation to applicant (no sensitive data)
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.owner_email)) {
      MailApp.sendEmail(es ? {
        to: f.owner_email,
        replyTo: REPLY_TO,
        subject: "Recibimos su solicitud — Fiesoli Capital",
        htmlBody: '<div style="font-family:Arial,sans-serif;color:#17210A;line-height:1.6">' +
          "<p>Hola " + esc_(String(f.owner_name).split(" ")[0]) + ",</p>" +
          "<p>Gracias por aplicar con Fiesoli Capital. Recibimos su solicitud de financiamiento para <b>" + esc_(business) + "</b> (referencia <b>" + esc_(ref) + "</b>).</p>" +
          "<p>Un asesor de financiamiento la revisará y le contactará pronto — normalmente en menos de 24 horas.</p>" +
          "<p>¿Preguntas? Llámenos o escríbanos por WhatsApp al +1 (475) 218-6555, o responda a este correo. Le atendemos en español.</p>" +
          "<p>— Fiesoli Capital</p></div>",
        name: "Fiesoli Capital"
      } : {
        to: f.owner_email,
        replyTo: REPLY_TO,
        subject: "We received your application — Fiesoli Capital",
        htmlBody: '<div style="font-family:Arial,sans-serif;color:#17210A;line-height:1.6">' +
          "<p>Hi " + esc_(String(f.owner_name).split(" ")[0]) + ",</p>" +
          "<p>Thank you for applying with Fiesoli Capital. We received your funding application for <b>" + esc_(business) + "</b> (reference <b>" + esc_(ref) + "</b>).</p>" +
          "<p>A funding advisor will review it and contact you shortly — usually in less than 24 hours.</p>" +
          "<p>Questions? Call or WhatsApp us at +1 (475) 218-6555 or reply to this email.</p>" +
          "<p>— Fiesoli Capital</p></div>",
        name: "Fiesoli Capital"
      });
    }
    return json_({ ok: true, reference: ref });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: "Could not process application" });
  }
}

function applicationHtml_(f, body, ref, docs) {
  var logo = "";
  try {
    var img = UrlFetchApp.fetch(LOGO_URL).getBlob();
    logo = '<img src="data:image/png;base64,' + Utilities.base64Encode(img.getBytes()) + '" style="height:70px">';
  } catch (e) { logo = '<b style="font-size:20px">FIESOLI CAPITAL</b>'; }
  var submitted = Utilities.formatDate(new Date(body.submitted_at || new Date()), "America/New_York", "MM/dd/yyyy 'at' h:mm a 'ET'");
  var h = '<html><head><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#17210A;font-size:11pt;margin:28px}' +
    '.top{display:block;border-bottom:3px solid #C99A2C;padding-bottom:12px;margin-bottom:18px}' +
    'h1{font-size:18pt;margin:10px 0 2px}h2{font-size:12pt;background:#17210A;color:#F2C14E;padding:7px 10px;margin:22px 0 0}' +
    'table{width:100%;border-collapse:collapse}td{border:1px solid #DDE4CA;padding:7px 10px;vertical-align:top}' +
    'td.k{width:38%;background:#F4F6EC;font-weight:bold}.meta{color:#4B5640;font-size:10pt}' +
    '.legal{font-size:9pt;color:#4B5640;margin-top:14px}' +
    '</style></head><body>' +
    '<div class="top">' + logo + '<h1>Commercial Funding Application</h1>' +
    '<div class="meta">Reference ' + esc_(ref) + ' · Submitted ' + esc_(submitted) + (body.lang === "es" ? " · Applied in Spanish" : "") + '</div></div>';
  SECTIONS.forEach(function (s) {
    h += "<h2>" + esc_(s[0]) + "</h2><table>";
    s[1].forEach(function (kv) { h += '<tr><td class="k">' + esc_(kv[1]) + "</td><td>" + esc_(f[kv[0]] || "—") + "</td></tr>"; });
    h += "</table>";
  });
  h += "<h2>Documents</h2><table>";
  if (docs.length) docs.forEach(function (b) { h += '<tr><td class="k">Attached</td><td>' + esc_(b.getName()) + "</td></tr>"; });
  else h += '<tr><td class="k">Attached</td><td>None</td></tr>';
  h += "</table><h2>Applicant signature</h2>";
  if (body.signature && /^data:image\/png;base64,/.test(body.signature)) {
    h += '<div style="border:1px solid #DDE4CA;padding:8px;margin-top:0"><img src="' + body.signature + '" style="height:90px"></div>';
  }
  h += '<p class="legal">By signing, the applicant authorized Fiesoli Capital and its funding partners to obtain consumer and business credit reports, verify the information provided and share this application with funding sources for evaluation, and agreed to be contacted by phone, text or email.</p>';
  h += '<p class="legal">CONFIDENTIAL — contains personal information. Store and share securely.</p></body></html>';
  return h;
}

function getFolder_(name) {
  var it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}
function row_(k, v) {
  return '<div style="margin:2px 0"><span style="display:inline-block;width:150px;color:#4B5640">' + esc_(k) + "</span><b>" + esc_(v || "—") + "</b></div>";
}
function esc_(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor to grant permissions (Drive, Gmail send, fetch). */
function authorize() {
  getFolder_(DRIVE_FOLDER);
  UrlFetchApp.fetch(LOGO_URL);
  MailApp.getRemainingDailyQuota();
}

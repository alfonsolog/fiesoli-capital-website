/* Fiesoli Capital — multi-step funding application.
   Sends the application (fields, signature, documents) as JSON to the Google Apps Script
   web app set in config.js (applyEndpoint). The script builds the PDF and emails it. */
(function () {
  "use strict";
  var cfg = window.FIESOLI_CONFIG || {};
  var ES = document.documentElement.lang === "es";
  var T = function (en, es) { return ES ? es : en; };
  var form = document.getElementById("appform");
  if (!form) return;

  var STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","PR"];
  var MAX_TOTAL = 30 * 1024 * 1024;
  var steps = form.querySelectorAll(".appstep");
  var nav = document.querySelectorAll("#steps-nav li");
  var bar = document.getElementById("appform-bar");
  var count = document.getElementById("appform-count");
  var err = document.getElementById("appform-err");
  var back = document.getElementById("app-back");
  var next = document.getElementById("app-next");
  var submit = document.getElementById("app-submit");
  var current = 0;
  var files = { bank_statements: [], id_document: [], voided_check: [] };

  /* States + today's date */
  form.querySelectorAll("[data-states]").forEach(function (s) {
    s.innerHTML = '<option value="">' + T("Select…", "Seleccione…") + '</option>' + STATES.map(function (x) { return "<option>" + x + "</option>"; }).join("");
  });
  var d = new Date();
  /* Business start: month + year */
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  form.querySelectorAll("[data-months]").forEach(function (s) {
    s.innerHTML = '<option value="">' + T("Month", "Mes") + '</option>' + MONTHS.map(function (m, i) { return '<option value="' + m + '">' + (ES ? MESES[i] : m) + "</option>"; }).join("");
  });
  form.querySelectorAll("[data-years]").forEach(function (s) {
    var html = '<option value="">' + T("Year", "Año") + '</option>';
    for (var y = d.getFullYear(); y >= 1950; y--) html += "<option>" + y + "</option>";
    s.innerHTML = html;
  });
  function startMonths() { // months in business, or null
    var m = MONTHS.indexOf(form.business_start_month.value), y = Number(form.business_start_year.value);
    if (m < 0 || !y) return null;
    return (d.getFullYear() - y) * 12 + (d.getMonth() - m);
  }
  function syncTib() { // suggest "time in business" on step 3 from the start date
    var n = startMonths(); if (n === null || n < 0) return;
    var v = n < 6 ? "3–6 months" : n < 12 ? "6–12 months" : n < 24 ? "1–2 years" : n < 36 ? "2–3 years" : "3+ years";
    Array.prototype.forEach.call(form.time_in_business.options, function (o, i) { if (o.value === v) form.time_in_business.selectedIndex = i; });
  }
  form.business_start_year.addEventListener("change", syncTib);
  form.business_start_month.addEventListener("change", syncTib);
  var today = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  form.signature_date.value = today;
  /* Date fields: open the calendar on click; birth date can't be in the future */
  form.owner_dob.max = today;
  form.querySelectorAll('input[type="date"]').forEach(function (inp) {
    inp.addEventListener("click", function () { try { if (inp.showPicker) inp.showPicker(); } catch (e) {} });
  });
  function usDate(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? m[2] + "/" + m[3] + "/" + m[1] : v; } // MM/DD/YYYY

  /* Prefill from the qualify tool: /apply.html?amount=100000&tib=6–12 months */
  var qs = new URLSearchParams(location.search);
  if (qs.get("amount")) form.amount_required.value = Number(qs.get("amount")).toLocaleString("en-US");
  if (qs.get("tib")) Array.prototype.forEach.call(form.time_in_business.options, function (o, i) { if (o.value === qs.get("tib")) form.time_in_business.selectedIndex = i; });

  /* Input masks */
  function digits(v) { return v.replace(/\D/g, ""); }
  form.addEventListener("input", function (e) {
    var t = e.target, m = t.getAttribute("data-mask"), v;
    if (!m) return;
    v = digits(t.value);
    if (m === "ein") t.value = v.slice(0, 9).replace(/^(\d{2})(\d)/, "$1-$2");
    if (m === "ssn") t.value = v.slice(0, 9).replace(/^(\d{3})(\d)/, "$1-$2").replace(/^(\d{3}-\d{2})(\d)/, "$1-$2");
    if (m === "phone") { v = v.replace(/^1(?=\d{10})/, "").slice(0, 10); t.value = v.length > 6 ? "(" + v.slice(0, 3) + ") " + v.slice(3, 6) + "-" + v.slice(6) : v.length > 3 ? "(" + v.slice(0, 3) + ") " + v.slice(3) : v; }
    if (m === "money") t.value = v ? Number(v.slice(0, 10)).toLocaleString("en-US") : "";
  });

  /* Steps */
  function show(i) {
    current = i;
    steps.forEach(function (s, n) { s.classList.toggle("is-active", n === i); });
    nav.forEach(function (li, n) { li.classList.toggle("is-current", n === i); li.classList.toggle("is-done", n < i); });
    bar.style.width = ((i + 1) / steps.length * 100) + "%";
    count.textContent = T("Step ", "Paso ") + (i + 1) + T(" of ", " de ") + steps.length;
    back.hidden = i === 0;
    next.hidden = i === steps.length - 1;
    submit.hidden = i !== steps.length - 1;
    err.textContent = "";
    if (i === steps.length - 1) sizeCanvas();
    var top = form.getBoundingClientRect().top + window.scrollY - 110;
    if (window.scrollY > top) window.scrollTo({ top: top, behavior: "smooth" });
  }

  function validStep(i) {
    var bad = [];
    steps[i].querySelectorAll("input[required], select[required]").forEach(function (f) {
      var ok;
      if (f.type === "radio") ok = !!form.querySelector('input[name="' + f.name + '"]:checked');
      else if (f.type === "checkbox") ok = f.checked;
      else ok = f.value.trim() !== "" && f.checkValidity();
      if (ok && f.dataset.min) { var n = Number(digits(f.value)); ok = n >= Number(f.dataset.min) && n <= Number(f.dataset.max); }
      if (ok && f.type === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value);
      if (ok && f.dataset.mask === "phone") ok = digits(f.value).length === 10;
      if (ok && (f.name === "business_start_month" || f.name === "business_start_year")) ok = startMonths() === null || startMonths() >= 0;
      var holder = f.type === "radio" ? f.closest(".achoice") : f;
      holder.classList.toggle("is-invalid", !ok);
      if (!ok) bad.push(f);
    });
    steps[i].querySelectorAll("input[type=file][data-required]").forEach(function (f) {
      var ok = files[f.name].length > 0;
      f.closest(".drop").classList.toggle("is-invalid", !ok);
      if (!ok) bad.push(f);
    });
    if (i === steps.length - 1 && !signed) { document.getElementById("sig").classList.add("is-invalid"); bad.push(document.getElementById("sig")); }
    if (bad.length) {
      err.textContent = T("Please complete the highlighted fields.", "Por favor complete los campos resaltados.");
      if (bad[0].focus && bad[0].type !== "file") bad[0].focus();
      return false;
    }
    return true;
  }

  next.addEventListener("click", function () { if (validStep(current)) show(current + 1); });
  back.addEventListener("click", function () { show(current - 1); });
  form.addEventListener("change", function (e) {
    var h = e.target.type === "radio" ? e.target.closest(".achoice") : e.target;
    if (h) h.classList.remove("is-invalid");
  });

  /* Files */
  function totalSize() {
    return Object.keys(files).reduce(function (s, k) { return s + files[k].reduce(function (a, f) { return a + f.size; }, 0); }, 0);
  }
  function renderFiles(name) {
    var box = form.querySelector('[data-drop="' + name + '"]'), ul = box.querySelector(".drop__files");
    ul.innerHTML = "";
    files[name].forEach(function (f, i) {
      var li = document.createElement("li");
      var label = document.createElement("span");
      label.textContent = f.name + " · " + (f.size / 1048576).toFixed(1) + " MB";
      var rm = document.createElement("button");
      rm.type = "button"; rm.textContent = T("Remove", "Quitar"); rm.setAttribute("aria-label", T("Remove ", "Quitar ") + f.name);
      rm.addEventListener("click", function () { files[name].splice(i, 1); renderFiles(name); });
      li.appendChild(label); li.appendChild(rm); ul.appendChild(li);
    });
    if (files[name].length) box.classList.remove("is-invalid");
  }
  function addFiles(name, list, multiple) {
    var added = Array.prototype.slice.call(list).filter(function (f) { return /pdf|image/.test(f.type) || /\.(pdf|jpe?g|png|heic)$/i.test(f.name); });
    files[name] = multiple ? files[name].concat(added) : added.slice(0, 1);
    if (totalSize() > MAX_TOTAL) {
      files[name] = files[name].slice(0, files[name].length - added.length);
      err.textContent = T("Files are too large. Keep the total under 30 MB, or email large statements to ", "Los archivos son muy grandes. Mantenga el total por debajo de 30 MB, o envíe los estados de cuenta grandes por correo a ") + (cfg.email || "") + ".";
    } else { err.textContent = ""; }
    renderFiles(name);
  }
  form.querySelectorAll(".drop").forEach(function (box) {
    var input = box.querySelector("input[type=file]"), zone = box.querySelector(".drop__zone");
    input.addEventListener("change", function () { addFiles(input.name, input.files, input.multiple); input.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add("is-over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove("is-over"); }); });
    zone.addEventListener("drop", function (e) { addFiles(input.name, e.dataTransfer.files, input.multiple); });
  });

  /* Signature pad */
  var canvas = document.getElementById("sig"), ctx = canvas.getContext("2d"), drawing = false, signed = false, last = null;
  function sizeCanvas() {
    var r = canvas.getBoundingClientRect(); if (!r.width) return;
    var data = signed ? canvas.toDataURL() : null, ratio = window.devicePixelRatio || 1;
    canvas.width = r.width * ratio; canvas.height = r.height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#17210A";
    if (data) { var img = new Image(); img.onload = function () { ctx.drawImage(img, 0, 0, r.width, r.height); }; img.src = data; }
  }
  function pos(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  canvas.addEventListener("pointerdown", function (e) { drawing = true; last = pos(e); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", function (e) {
    if (!drawing) return; var p = pos(e);
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p;
    if (!signed) { signed = true; canvas.classList.remove("is-invalid"); }
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { canvas.addEventListener(ev, function () { drawing = false; }); });
  document.getElementById("sig-clear").addEventListener("click", function () { ctx.clearRect(0, 0, canvas.width, canvas.height); signed = false; });
  window.addEventListener("resize", function () { if (current === steps.length - 1) sizeCanvas(); });

  /* Submit */
  function toBase64(f) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res({ field: f._field, name: f.name, type: f.type || "application/octet-stream", data: String(r.result).split(",")[1] }); };
      r.onerror = rej; r.readAsDataURL(f);
    });
  }
  function signaturePng() {
    // white background so it prints well in the PDF
    var c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0);
    return c.toDataURL("image/png");
  }
  function ref() {
    var t = new Date();
    return "FC-" + t.getFullYear().toString().slice(2) + String(t.getMonth() + 1).padStart(2, "0") + String(t.getDate()).padStart(2, "0") + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validStep(current)) return;
    if (form.website.value) return; // spam trap
    if (!cfg.applyEndpoint) {
      err.textContent = T("Online submissions are being set up. Please call or WhatsApp us at ", "Las solicitudes en línea se están configurando. Llámenos o escríbanos por WhatsApp al ") + (cfg.phone || "") + ".";
      return;
    }
    var fields = {};
    new FormData(form).forEach(function (v, k) { if (typeof v === "string" && k !== "website") fields[k] = v; });
    fields.authorization = form.authorization.checked ? "Accepted" : "";
    fields.business_start = String(MONTHS.indexOf(fields.business_start_month) + 1).padStart(2, "0") + "/" + fields.business_start_year; // MM/YYYY
    fields.owner_dob = usDate(fields.owner_dob);
    fields.signature_date = usDate(fields.signature_date);
    delete fields.business_start_month; delete fields.business_start_year;
    var reference = ref();
    var list = [];
    Object.keys(files).forEach(function (k) { files[k].forEach(function (f) { f._field = k; list.push(f); }); });
    submit.disabled = true; back.disabled = true;
    submit.textContent = T("Sending…", "Enviando…");
    err.textContent = "";
    Promise.all(list.map(toBase64)).then(function (docs) {
      return fetch(cfg.applyEndpoint, {
        method: "POST",
        body: JSON.stringify({ reference: reference, lang: ES ? "es" : "en", submitted_at: new Date().toISOString(), page: location.href, fields: fields, signature: signaturePng(), files: docs })
      });
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (!res || !res.ok) throw new Error(res && res.error || "Server error");
      form.hidden = true;
      document.getElementById("appdone-ref").textContent = res.reference || reference;
      var done = document.getElementById("appdone"); done.hidden = false; done.focus();
      nav.forEach(function (li) { li.classList.remove("is-current"); li.classList.add("is-done"); });
      window.scrollTo({ top: done.getBoundingClientRect().top + window.scrollY - 120, behavior: "smooth" });
    }).catch(function () {
      submit.disabled = false; back.disabled = false; submit.textContent = T("Submit application", "Enviar solicitud");
      err.textContent = T("We couldn't send your application. Please try again, or call / WhatsApp us at ", "No pudimos enviar su solicitud. Intente de nuevo, o llámenos / escríbanos por WhatsApp al ") + (cfg.phone || "") + ".";
    });
  });

  show(0);
})();

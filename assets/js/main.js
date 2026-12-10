(function () {
  "use strict";
  var cfg = window.FIESOLI_CONFIG || {};
  var ES = document.documentElement.lang === "es";
  var T = function (en, es) { return ES ? es : en; };
  var P = ES ? "/es" : "";

  /* Contact details from config */
  if (cfg.phone) {
    var tel = "tel:+1" + cfg.phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    document.querySelectorAll('[data-config="phone"]').forEach(function (el) {
      el.textContent = cfg.phone;
      var a = el.closest("a");
      if (a) a.setAttribute("href", tel);
    });
  }
  var waBase = cfg.whatsapp ? "https://wa.me/" + String(cfg.whatsapp).replace(/\D/g, "") : "";
  document.querySelectorAll('[data-config="whatsapp"]').forEach(function (el) {
    if (waBase) { el.setAttribute("href", waBase + "?text=" + encodeURIComponent(T("Hi Fiesoli Capital, I'd like to learn about business funding.", "Hola Fiesoli Capital, quisiera información sobre financiamiento para mi negocio."))); }
    else { el.hidden = true; }
  });
  if (cfg.email) {
    document.querySelectorAll('[data-config="email"]').forEach(function (el) {
      el.textContent = cfg.email;
      el.setAttribute("href", "mailto:" + cfg.email);
    });
  }

  /* Year */
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  /* Mobile menu */
  var btn = document.querySelector(".menu-btn");
  var nav = document.getElementById("nav");
  if (btn && nav) {
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? T("Close menu", "Cerrar menú") : T("Open menu", "Abrir menú"));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("is-open");
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", T("Open menu", "Abrir menú"));
      }
    });
  }

  /* Qualify tool */
  var AMOUNTS = [5e3, 1e4, 25e3, 5e4, 75e3, 1e5, 15e4, 25e4, 5e5, 75e4, 1e6, 2e6, 3e6, 4e6, 5e6];
  var fmt = function (a) { return a >= 1e6 ? "$" + a / 1e6 + "M" : "$" + a / 1e3 + "K"; };
  var q = document.getElementById("qualify");
  var amt = document.getElementById("amt");
  var out = document.getElementById("amt-out");
  var verdict = document.getElementById("verdict");
  var state = {};

  function update() {
    var tib = q.querySelector('input[name="tib"]:checked');
    var rev = q.querySelector('input[name="rev"]:checked');
    var label = fmt(AMOUNTS[+amt.value]);
    out.textContent = label;
    verdict.className = "verdict";
    state = { tib: tib && tib.parentNode.textContent.trim(), rev: rev && rev.parentNode.textContent.trim(), amount: label };
    if (!tib || !rev) { verdict.textContent = T("Pick your time in business and monthly revenue.", "Elija su tiempo en el negocio y sus ingresos mensuales."); return; }
    var revOk = rev.value !== "lt10";
    if (revOk && tib.value !== "3to6") {
      verdict.textContent = T("You meet the basic requirements. Apply to see your " + label + " options.", "Cumple con los requisitos básicos. Aplique para ver sus opciones de " + label + ".");
      verdict.classList.add("is-good");
    } else if (revOk) {
      verdict.textContent = T("You qualify to apply if you've been in business 4+ months. Continue to see your " + label + " options.", "Puede aplicar si su negocio tiene 4+ meses operando. Continúe para ver sus opciones de " + label + ".");
      verdict.classList.add("is-good");
    } else {
      verdict.textContent = T("Most programs need 4+ months in business and $10K+ monthly revenue. Talk to an advisor about your options.", "La mayoría de los programas requieren 4+ meses operando y $10K+ en ingresos mensuales. Hable con un asesor sobre sus opciones.");
      verdict.classList.add("is-maybe");
    }
  }
  if (q && amt) {
    q.addEventListener("input", update);
    q.addEventListener("submit", function (e) { e.preventDefault(); });
    update();
  }

  /* Carry qualify answers into the application form */
  var form = document.getElementById("apply-form");
  var cont = document.getElementById("q-continue");
  var pick = function (select, text) {
    if (!select || !text) return;
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value.replace(/\s/g, "") === text.replace(/\s/g, "")) { select.selectedIndex = i; return; }
    }
  };
  if (cont && amt) {
    cont.addEventListener("click", function () {
      var tibText = { "3to6": "3–6 months", "6to12": "6–12 months", "1to3": "1–2 years", "3p": "3+ years" };
      var t = q.querySelector('input[name="tib"]:checked');
      cont.href = P + "/apply.html?amount=" + AMOUNTS[+amt.value] + (t ? "&tib=" + encodeURIComponent(tibText[t.value]) : "");
    });
  }
  if (cont && form) {
    cont.addEventListener("click", function () {
      var tibMap = { "3to6": "3–6 months", "6to12": "6–12 months", "1to3": "1–2 years", "3p": "2+ years" };
      var revMap = { lt10: "Under $10K", "10to25": "$10K – $25K", "25to100": "$50K – $100K", "100p": "$100K – $250K" };
      var t = q.querySelector('input[name="tib"]:checked'), r = q.querySelector('input[name="rev"]:checked');
      var a = AMOUNTS[+amt.value];
      var amtText = a <= 25e3 ? "$5K – $25K" : a <= 1e5 ? "$25K – $100K" : a <= 5e5 ? "$100K – $500K" : a <= 1e6 ? "$500K – $1M" : "$1M – $5M";
      pick(form.time_in_business, t && tibMap[t.value]);
      pick(form.monthly_revenue, r && revMap[r.value]);
      pick(form.amount_needed, amtText);
    });
  }

  /* Submit helper */
  function send(payload) {
    if (!cfg.formEndpoint) return Promise.resolve({ demo: true });
    return fetch(cfg.formEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r; });
  }

  /* Application form */
  if (form) {
    var msg = document.getElementById("form-msg");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = [];
      form.querySelectorAll("[required]").forEach(function (f) {
        var ok = f.type === "checkbox" ? f.checked : f.value.trim() !== "" && (f.type !== "email" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value));
        f.classList.toggle("is-invalid", !ok);
        if (!ok) bad.push(f);
      });
      if (bad.length) {
        msg.className = "form-msg is-error";
        msg.textContent = T("Please complete the highlighted fields.", "Por favor complete los campos resaltados.");
        bad[0].focus();
        return;
      }
      var data = { source: "fiesolicapital.com", form: "application", lang: ES ? "es" : "en", submitted_at: new Date().toISOString(), qualify_tool: state };
      new FormData(form).forEach(function (v, k) { data[k] = v; });

      /* No endpoint configured: hand the application to WhatsApp so the lead is never lost */
      if (!cfg.formEndpoint && waBase) {
        var text = (ES ? [
          "Nueva solicitud de financiamiento — fiesolicapital.com (español)",
          "Nombre: " + data.full_name,
          "Negocio: " + data.business_name,
          "Teléfono: " + data.phone,
          "Correo: " + data.email,
          "Tiempo en el negocio: " + data.time_in_business,
          "Ingresos mensuales: " + data.monthly_revenue,
          "Monto: " + data.amount_needed,
          "Industria: " + data.industry
        ] : [
          "New funding application — fiesolicapital.com",
          "Name: " + data.full_name,
          "Business: " + data.business_name,
          "Phone: " + data.phone,
          "Email: " + data.email,
          "Time in business: " + data.time_in_business,
          "Monthly revenue: " + data.monthly_revenue,
          "Amount needed: " + data.amount_needed,
          "Industry: " + data.industry
        ]).join("\n");
        var url = waBase + "?text=" + encodeURIComponent(text);
        var win = window.open(url, "_blank");
        if (win) { try { win.opener = null; } catch (err) {} } else { window.location.href = url; }
        msg.className = "form-msg is-ok";
        msg.innerHTML = "";
        msg.appendChild(document.createTextNode(T("WhatsApp opened with your details — press Send to submit your application. ", "WhatsApp se abrió con sus datos — presione Enviar para mandar su solicitud. ")));
        var again = document.createElement("a");
        again.href = url; again.target = "_blank"; again.rel = "noopener"; again.textContent = T("Open WhatsApp again", "Abrir WhatsApp de nuevo");
        msg.appendChild(again);
        return;
      }

      var submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      msg.className = "form-msg";
      msg.textContent = T("Sending…", "Enviando…");
      send(data).then(function () {
        form.reset();
        msg.className = "form-msg is-ok";
        msg.textContent = T("Thank you! A Fiesoli Capital advisor will contact you shortly with your funding options.", "¡Gracias! Un asesor de Fiesoli Capital le contactará pronto con sus opciones de financiamiento.");
      }).catch(function () {
        msg.className = "form-msg is-error";
        msg.textContent = T("Something went wrong. Please try again or call us.", "Algo salió mal. Intente de nuevo o llámenos.");
      }).then(function () { submit.disabled = false; });
    });
  }

  /* Reveal animated sections when they scroll into view */
  var reveal = document.querySelectorAll(".journey");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in-view"); io.unobserve(en.target); } });
    }, { threshold: 0.35 });
    reveal.forEach(function (el) { io.observe(el); });
  } else {
    reveal.forEach(function (el) { el.classList.add("in-view"); });
  }

  /* Newsletter */
  var nl = document.getElementById("newsletter");
  if (nl) {
    nl.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = nl.querySelector("input");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value)) { input.focus(); return; }
      var b = nl.querySelector("button");
      if (!cfg.formEndpoint && cfg.email) {
        window.location.href = "mailto:" + cfg.email + "?subject=" + encodeURIComponent(T("Subscribe: funding tips", "Suscripción: consejos de financiamiento")) + "&body=" + encodeURIComponent(T("Please add " + input.value + " to the Fiesoli Capital newsletter.", "Por favor agreguen " + input.value + " al boletín de Fiesoli Capital (español)."));
        b.textContent = T("Thanks ✓", "Gracias ✓");
        return;
      }
      send({ source: "fiesolicapital.com", form: "newsletter", email: input.value, submitted_at: new Date().toISOString() })
        .then(function () { b.textContent = T("Subscribed ✓", "Suscrito ✓"); input.value = ""; })
        .catch(function () { b.textContent = T("Try again", "Intente de nuevo"); });
    });
  }
})();

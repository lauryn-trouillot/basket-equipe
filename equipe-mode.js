/* Version équipe : on ouvre directement les systèmes, «&nbsp;Accueil&nbsp;» ramène à la liste, et un tuto explique l'appli. */
(() => {
  const $ = s => document.querySelector(s);
  const toList = () => { const b = $('[data-sys="open"]'); if (b) b.click(); };
  const markSeen = () => { try { localStorage.setItem('tm_tuto_vu', '1'); } catch (e) { /* stockage bloqué */ } };

  /* ---------- Le tuto ---------- */
  const leg = (d, txt) => `<svg viewBox="0 0 46 14" aria-hidden="true"><path d="${d}"/></svg><span>${txt}</span>`;
  const SLIDES = [
    { titre: 'Bienvenue !', html: `
      <p>Cette appli sert à <b>apprendre les systèmes de l’équipe</b>, à ton poste.</p>
      <p>Pour chaque système, il y a trois façons de réviser :</p>
      <ol class="tuto-steps">
        <li><b>Film</b> : tu regardes le système, temps par temps.</li>
        <li><b>Mon poste</b> : à chaque temps, tu montres ce que fait ton numéro.</li>
        <li><b>Quiz</b> : tu réponds à des questions sur qui fait quoi.</li>
      </ol>
      <p class="tuto-note">Ça marche sur téléphone et sur ordinateur. Rien à installer, pas de compte.</p>` },
    { titre: 'Choisis ton poste', html: `
      <ol class="tuto-steps">
        <li>Sur la page <b>Mes systèmes</b>, touche ton numéro, de <b>1</b> à <b>5</b>.</li>
        <li>Touche <b>Réviser</b> sous le système que tu veux travailler.</li>
        <li>Choisis l’exercice : <b>Film</b>, <b>Mon poste</b> ou <b>Quiz</b>.</li>
        <li>Les <b>réglages</b> : le côté, la vue, et si tu veux, les prénoms. Puis <b>C’est parti</b>.</li>
        <li>La <b>séance</b> prend tout l’écran : le terrain, et le texte à côté (dessous si ton téléphone est debout). <b>← Réglages</b> pour changer.</li>
      </ol>
      <p>Tout s’adapte à ton numéro : dans le film, ta joueuse est marquée <b>«&nbsp;Toi&nbsp;»</b>, et les questions portent sur ton poste.</p>
      <p class="tuto-note">Tu joues plusieurs postes ? Change de numéro sur la page du choix de l’exercice. Astuce : tourne ton téléphone pour voir le terrain en grand.</p>` },
    { titre: 'Le film', html: `
      <ol class="tuto-steps">
        <li><b>Lire le film</b> joue tout le système. Les flèches <b>◀</b> et <b>▶</b> avancent ou reculent d’un temps.</li>
        <li><b>Lent</b>, <b>Normal</b>, <b>Rapide</b> : la vitesse.</li>
        <li>Le cadre <b>Temps 3 / 8</b> explique ce qui se passe. En <b style="color:var(--blue)">bleu</b> : ce que <b>toi</b> tu fais, avec le conseil du coach.</li>
        <li>À la fin, les <b>finitions possibles</b> : touche-en une pour voir comment l’action se termine.</li>
      </ol>
      <div class="tuto-leg">
        ${leg('M2 7H38M33 2l5 5-5 5', 'course')}
        ${leg('M2 7l4-4 4 8 4-8 4 8 4-8 4 8 4-8 4 4M38 2l5 5-5 5', 'dribble')}
        ${leg('M2 7H8M13 7H19M24 7H30M35 7H40M36 3l4 4-4 4', 'passe')}
        ${leg('M2 7H40M40 1v12', 'écran')}
      </div>
      <p class="tuto-note">Les croix rouges sont les défenseuses. «&nbsp;Masquer la défense&nbsp;» les enlève.</p>` },
    { titre: 'Voir autrement', html: `
      <p>Sur la page des <b>réglages</b>, avant la séance :</p>
      <ol class="tuto-steps">
        <li><b>Tableau</b> : le terrain vu du dessus, comme sur une feuille.</li>
        <li><b>Derrière moi</b> : en 3D, comme si tu étais sur le terrain.</li>
        <li><b>Tribune</b> : en 3D, vu des gradins. Glisse l’image pour tourner.</li>
      </ol>
      <p><b>Côté joué</b> : <b>Miroir</b> montre le système joué de l’autre côté du terrain. <b>Au hasard</b> choisit pour toi : c’est le meilleur entraînement.</p>
      <p><b>Prénoms</b> : tu peux écrire le prénom de chaque poste pour mieux te repérer. Ils restent sur ton téléphone.</p>
      <p class="tuto-note"><b>Postes interchangeables</b> : dans certains systèmes, deux joueuses peuvent échanger leurs places. «&nbsp;Autre tirage&nbsp;» change qui est où, «&nbsp;Placement d’origine&nbsp;» revient au départ.</p>` },
    { titre: 'Mon poste', html: `
      <p>À chaque temps, l’appli te demande : <b>que fait ton numéro ?</b></p>
      <ol class="tuto-steps">
        <li>Choisis <b>Course</b>, <b>Écran</b> ou <b>Passe</b>.</li>
        <li><b>Course ou écran</b> : glisse ton rond bleu <span class="tuto-tok">5</span> jusqu’à l’endroit où tu arrives.</li>
        <li>Pour <b>contourner</b> une joueuse, glisse le <b>petit rond blanc</b> <span class="tuto-tok blanc"></span> au milieu de ta flèche : la course se courbe.</li>
        <li><b>Passe</b> : touche la coéquipière qui reçoit.</li>
        <li>Tu ne bouges pas à ce temps ? Touche <b>Je reste en place</b>.</li>
        <li>Touche <b>Valider</b>. La bonne place apparaît en <b style="color:var(--green)">vert</b>, avec une explication. Puis <b>Temps suivant</b>.</li>
      </ol>
      <p class="tuto-note">Pas besoin d’être au centimètre près : si tu arrives dans la bonne zone, c’est bon.</p>` },
    { titre: 'Le quiz', html: `
      <p>Des questions à choix sur le système : <b>que fait ton poste</b> à tel temps, <b>qui pose l’écran</b>, <b>qui reçoit la passe</b>…</p>
      <ol class="tuto-steps">
        <li>Lis la question, regarde le terrain.</li>
        <li>Touche ta réponse : elle devient verte si c’est juste, sinon la bonne s’affiche.</li>
        <li>À la fin, ton score. <b>Recommencer</b> pour une nouvelle série.</li>
      </ol>
      <p class="tuto-note">Le bon ordre pour apprendre un système : <b>Film</b>, puis <b>Mon poste</b>, puis <b>Quiz</b>.</p>` },
    { titre: 'Bon à savoir', html: `
      <ol class="tuto-steps">
        <li><b>Ta progression</b> s’affiche sous chaque système. Elle est gardée sur <b>ton</b> téléphone ou ordinateur, dans ce navigateur. Si tu effaces les données du navigateur, elle repart de zéro.</li>
        <li>Le bouton <b>g</b>, en haut : le <b>glossaire</b>, pour les mots du basket (back pick, écran, coupe…).</li>
        <li><b>Triple Menace</b>, en haut à gauche, ramène à la liste des systèmes.</li>
        <li>Pendant la séance, <b>← Réglages</b> ramène aux réglages, puis <b>← Changer d’exercice</b>.</li>
        <li>Pour revoir ce tuto : le bouton <b>Tuto</b> en haut (sur téléphone, le petit chapeau).</li>
      </ol>` }
  ];
  let at = 0;
  function showTuto(i) {
    at = Math.max(0, Math.min(SLIDES.length - 1, i));
    const s = SLIDES[at], last = at === SLIDES.length - 1;
    const body = `<div class="slide"><div class="slide-no"><b>${String(at + 1).padStart(2, '0')}</b><span>/ ${String(SLIDES.length).padStart(2, '0')} · tuto</span></div>${s.html}</div>
      <div class="dots">${SLIDES.map((_, k) => `<i class="${k === at ? 'on' : ''}"></i>`).join('')}</div>`;
    const foot = `<div class="btn-row">${at > 0 ? '<button class="btn ghost" data-tuto="prev">Retour</button>' : '<button class="btn ghost" data-cmd="close">Passer</button>'}
      <button class="btn primary" data-${last ? 'cmd="close"' : 'tuto="next"'}>${last ? 'C’est parti !' : 'Suivant →'}</button></div>`;
    try { ui.modalOnClose = markSeen; } catch (e) { markSeen(); }   // ui est une constante de la page, pas une propriété de window
    openModal(s.titre, body, foot);
    const b = $('#modalBody'); if (b) b.scrollTop = 0;
  }
  function addButton() {
    const tools = $('.topbar .tools');
    if (!tools || $('[data-tuto="open"]')) return;
    tools.insertAdjacentHTML('afterbegin', '<button class="tool" data-tuto="open" title="Comment utiliser l’appli" aria-label="Tuto : comment utiliser l’appli"><svg class="ico" viewBox="0 0 24 24"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.2v4.8c3.2 2.6 8.8 2.6 12 0v-4.8"/><path d="M22 9v6"/></svg><span class="lbl">Tuto</span></button>');
  }

  /* ---------- Clics ---------- */
  document.addEventListener('click', e => {
    const tu = e.target.closest('[data-tuto]');
    if (tu) {
      e.preventDefault();
      const v = tu.dataset.tuto;
      if (v === 'open') showTuto(0); else if (v === 'next') showTuto(at + 1); else if (v === 'prev') showTuto(at - 1);
      return;
    }
    const t = e.target.closest('[data-cmd="home"], [data-sys="mode"][data-v="play"]');
    if (!t) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (t.dataset.cmd === 'home') { if (window.closeModal) closeModal(); if (window.Systemes) Systemes.stop(); toList(); }
  }, true);

  /* ---------- Parcours en trois étapes : 1 choix (film, mon poste, quiz), 2 réglages, 3 séance plein écran ---------- */
  const REVUE = ['film', 'place', 'quiz'];
  const MODE_NOM = { film: 'Film', place: 'Mon poste', quiz: 'Quiz' };
  const MODE_TXT = { film: 'Regarde le système, temps par temps.', place: 'À chaque temps, montre ce que fait ton numéro.', quiz: 'Réponds aux questions : qui fait quoi ?' };
  let step = 0, lastView = null;
  const V = () => (window.Systemes && Systemes._test ? Systemes._test.V : null);
  const view = () => { const v = V(); return v && $('#screenSystems.active') && REVUE.includes(v.view) ? v.view : null; };

  /* Prénoms : seulement sur cet appareil (rien n'est envoyé nulle part) */
  const team = () => { try { return Systemes._test.team; } catch (e) { return null; } };
  const nomAuPoste = r => { const t = team(); const j = t && t.joueuses.find(x => x.id === t.terrain[r]); return j ? j.nom : ''; };
  function setNom(r, nom) {
    const t = team(); if (!t) return;
    nom = nom.replace(/[<>"&]/g, '').trim().slice(0, 16);
    const id = 'jeq' + r;
    t.joueuses = t.joueuses.filter(j => j.id !== id);
    delete t.terrain[r];
    if (nom) { t.joueuses.push({ id, nom, postes: [r], tir: 3, cercle: 3, passe: 3 }); t.terrain[r] = id; }
    t.montrer = true; t.updatedAt = Date.now();
    try { store.set('tm_effectif', t); } catch (e) { /* stockage bloqué */ }
  }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const nomsHTML = () => `<details class="eq-noms"${[1, 2, 3, 4, 5].some(nomAuPoste) ? ' open' : ''}><summary>Prénoms des joueuses <span class="muted">(facultatif)</span></summary>
    <p class="small muted">Pour mieux te repérer. Ils restent sur ce téléphone, personne d’autre ne les voit.</p>
    <div class="eq-noms-grid">${[1, 2, 3, 4, 5].map(r => `<label><b>${r}</b><input data-eqnom="${r}" maxlength="16" autocomplete="off" placeholder="Poste ${r}" value="${esc(nomAuPoste(r))}"></label>`).join('')}</div></details>`;

  function decorate() {
    const root = $('#sysRoot'), v = view();
    if (!root || !v) return;
    const mark = root.querySelector(':scope > .eq-mark');
    if (mark && mark.dataset.s === String(step)) return;   // déjà fait pour cette étape (sinon : la page vient d'être redessinée)
    root.querySelectorAll('.eq-mark,.eq-s1-head,.eq-s2-head,.eq-back,.eq-noms,.eq-go,.eq-s3-bar,.eq-conseil').forEach(x => x.remove());
    root.insertAdjacentHTML('afterbegin', `<i class="eq-mark" hidden data-s="${step}"></i>`);
    if (step === 1) {
      const seg = root.querySelector('.seg[aria-label="Mode de révision"]');
      if (seg) {
        seg.insertAdjacentHTML('beforebegin', '<p class="eq-s1-head">Que veux-tu faire ?</p>');
        seg.querySelectorAll('[data-sys="mode"]').forEach(b => { if (MODE_TXT[b.dataset.v]) b.innerHTML = `<b>${MODE_NOM[b.dataset.v]}</b><small>${MODE_TXT[b.dataset.v]}</small>`; });
      }
    }
    if (step === 2) {
      root.insertAdjacentHTML('afterbegin', `<button class="link eq-back" data-eq="choix">← Changer d’exercice</button>`);
      const top = root.querySelector('.sx-top');
      const head = root.querySelector('.sx-head');
      if (head) head.insertAdjacentHTML('afterend', `<p class="eq-s2-head"><b>${MODE_NOM[v]}</b> · poste ${V().role}. Choisis comment tu veux voir le terrain.</p>`);
      const side = root.querySelector('.sx-side');
      const bar = root.querySelector('.v3-bar');
      if (side && bar) side.insertAdjacentHTML('afterend', `<div class="eq-vue"><span class="small"><b>Vue</b></span></div>`), root.querySelector('.eq-vue').appendChild(bar);
      if (v === 'place' && root.querySelector('.eq-vue')) root.querySelector('.eq-vue').insertAdjacentHTML('beforeend', '<p class="small muted eq-conseil">Pour glisser ta joueuse, le <b>Tableau</b> est le plus pratique.</p>');
      const def = root.querySelector('[data-sys="show-def"]');
      if (def) root.querySelector('.eq-vue') ? root.querySelector('.eq-vue').appendChild(def) : null;
      root.insertAdjacentHTML('beforeend', `${nomsHTML()}<button class="btn primary eq-go" data-eq="go">C’est parti →</button>`);
    }
    if (step === 3) {
      const grid = root.querySelector('.sx-grid');
      const sys = root.querySelector('#sysTitle');
      if (grid) grid.insertAdjacentHTML('afterbegin', `<div class="eq-s3-bar"><button class="link" data-eq="reglages">← Réglages</button><span><b>${sys ? esc(sys.textContent) : ''}</b> · ${MODE_NOM[v]}</span></div>`);
    }
  }
  function apply() {
    const v = view();
    if (!v) step = 0;
    else if (!lastView || !REVUE.includes(lastView)) step = 1;   // on arrive d'une liste : on commence par le choix
    lastView = v;
    ['eq-s1', 'eq-s2', 'eq-s3'].forEach((c, i) => document.body.classList.toggle(c, step === i + 1));
    decorate();
    checkTip();
  }
  let inner = false;
  function goStep(n) {
    step = n;
    // On redessine la page sans rien retirer au sort (postes interchangeables, côté) : les prénoms
    // et la vue choisie sont pris en compte, et le terrain prend sa taille. « toggle-alt » ne sert qu'à l'éditeur.
    const root = $('#sysRoot'), v = V();
    if (root && v) {
      const alt = v.showAlt, b = document.createElement('button');
      b.dataset.sys = 'toggle-alt'; b.hidden = true; root.appendChild(b);
      inner = true; b.click(); inner = false;
      v.showAlt = alt; b.remove();
    }
    apply();
    window.scrollTo(0, 0);
    setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
  }
  // En capture : avant que l'appli redessine la page (sinon le bouton cliqué n'est plus dans la page)
  document.addEventListener('click', e => {
    const m = e.target.closest('#sysRoot [data-sys="mode"]');
    if (m && step === 1 && !inner) { step = 2; setTimeout(apply, 0); }   // on passe aux réglages
  }, true);
  document.addEventListener('click', e => {
    const q = e.target.closest('[data-eq]');
    if (!q) return;
    e.preventDefault();
    const a = q.dataset.eq;
    if (a === 'choix') goStep(1); else if (a === 'go') goStep(3); else if (a === 'reglages') goStep(2);
  });
  document.addEventListener('change', e => { const i = e.target.closest('[data-eqnom]'); if (i) setNom(+i.dataset.eqnom, i.value); });

  /* ---------- Astuces : quelques mots, la première fois qu'on arrive sur chaque page ---------- */
  const TIPS = {
    list: { t: 'Pour commencer', s: 1, h: 'Touche ton <b>numéro</b> (1 à 5), puis <b>Réviser</b> sous un système.' },
    film: { t: 'Le film', s: 2, h: '<b>Lire le film</b>, ou <b>◀ ▶</b> pour avancer temps par temps. En <b style="color:var(--blue)">bleu</b> : ce que <b>toi</b> tu fais.' },
    place: { t: 'Mon poste', s: 4, h: 'Choisis <b>Course</b>, <b>Écran</b> ou <b>Passe</b>, glisse ton rond bleu jusqu’à ton arrivée, puis <b>Valider</b>. Le petit rond blanc courbe ta course.' },
    quiz: { t: 'Le quiz', s: 5, h: 'Touche ta réponse : elle devient verte si c’est juste. Le bon ordre : Film, Mon poste, puis Quiz.' }
  };
  const tipKey = p => 'tm_astuce_' + p;
  const tipSeen = p => { try { return localStorage.getItem(tipKey(p)) === '1'; } catch (e) { return true; } };
  let tipPage = null;
  function hideTip() { const el = $('#eqTip'); if (el) el.remove(); }
  function checkTip() {
    const v = window.Systemes && Systemes._test && Systemes._test.V ? Systemes._test.V.view : null;
    const page = !$('#screenSystems.active') || !TIPS[v] ? null : v === 'list' || step === 3 ? v : null;   // l'astuce d'un exercice : pendant la séance
    if (page === tipPage) return;
    if ($('#eqTip')) { try { localStorage.setItem(tipKey(tipPage), '1'); } catch (e) { /* stockage bloqué */ } }   // vue une fois : elle ne revient pas
    tipPage = page; hideTip();
    if (!page || tipSeen(page)) return;
    const x = TIPS[page];
    document.body.insertAdjacentHTML('beforeend', `<aside id="eqTip" class="eq-tip" role="status"><p><b class="eq-tip-t">${x.t}</b> ${x.h}</p>
      <div class="eq-tip-row"><button class="link" data-astuce="plus" data-s="${x.s}">En savoir plus</button><button class="btn primary" data-astuce="ok">Compris</button></div></aside>`);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-astuce]');
    if (!b) return;
    e.preventDefault();
    try { localStorage.setItem(tipKey(tipPage), '1'); } catch (err) { /* stockage bloqué */ }
    hideTip();
    if (b.dataset.astuce === 'plus') showTuto(+b.dataset.s);
  });

  // Les systèmes se chargent au DOMContentLoaded : on ouvre la liste juste après
  const start = () => {
    if (window.closeModal) closeModal();
    toList(); addButton();
    const root = $('#sysRoot');
    if (root) new MutationObserver(apply).observe(root, { childList: true });
    document.querySelectorAll('main > .screen').forEach(sc => new MutationObserver(apply).observe(sc, { attributes: true, attributeFilter: ['class'] }));
    apply();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0)); else start();
})();

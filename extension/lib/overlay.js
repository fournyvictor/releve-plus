// Ajoute nos repères dans le relevé affiché par ScoDoc (composant <releve-but>, shadow DOM ouvert).
// Styles posés via element.style : la politique de sécurité du site refuse les <style> injectés.
(function (root) {
  const clean = (code) => code.replace(/[^a-zA-Z0-9]/g, '');
  const fmt = (v, d = 2) => (v === null || v === undefined ? '–' : v.toFixed(d).replace('.', ','));

  function tag(text, css) {
    const el = document.createElement('span');
    el.className = 'rp-tag';
    el.textContent = text;
    el.style.cssText = 'display:inline-block;margin-left:8px;padding:1px 7px;border-radius:4px;font:600 11.5px/1.6 system-ui,sans-serif;white-space:nowrap;' + css;
    return el;
  }
  const QUIET = 'background:#e9f2ed;color:#0c5c46;';

  // Le semestre affiché est celui dont les codes de modules figurent dans la page.
  function match(shadow, semesters) {
    const shown = new Set([...shadow.querySelectorAll('[id^="Module_"]')].map((el) => el.id.slice(7)));
    return semesters.find((s) => s.modules.length && s.modules.every((m) => shown.has(clean(m.code))));
  }

  function decorate(shadow, semesters) {
    shadow.querySelectorAll('.rp-tag, .rp-band').forEach((el) => el.remove());
    const sem = match(shadow, semesters);
    if (!sem) return false;
    const calc = root.RPCalc;
    const weights = calc.weights(sem);
    const byId = new Map(sem.modules.map((m) => [clean(m.code), m]));

    for (const [id, m] of byId) {
      const title = shadow.querySelector(`#Module_${id} h3`);
      if (!title) continue;
      title.append(tag(`${fmt(weights[m.code] * 100, 1)} % de la moyenne`, QUIET));
    }

    const synthesis = shadow.querySelector('.synthese');
    for (const block of synthesis?.children ?? []) {
      const rows = [...block.querySelectorAll('.syntheseModule[data-module]')];
      const ue = sem.ues.find((u) => rows.length && block.querySelector('h3')?.textContent.trim().startsWith(u.code));
      if (!ue) continue;
      const total = sem.modules.reduce((s, m) => s + (m.coefs[ue.code] || 0), 0);
      for (const row of rows) {
        const m = byId.get(row.dataset.module);
        if (m?.coefs[ue.code]) row.firstElementChild.append(tag(`${fmt((m.coefs[ue.code] / total) * 100, 0)} % de l’UE`, QUIET));
      }
      block.querySelector('h3').append(tag(`possible : ${fmt(calc.ueAverage(sem, ue, 0))} à ${fmt(calc.ueAverage(sem, ue, 20))}`, 'background:#fff;color:#0c5c46;'));
    }

    if (synthesis) {
      const band = document.createElement('div');
      band.className = 'rp-band';
      band.style.cssText = 'margin:8px 0 14px;padding:12px 16px;border-radius:8px;background:#e9f2ed;color:#17201c;font:14px/1.5 system-ui,sans-serif;';
      band.textContent = `Moyenne actuelle : ${fmt(calc.general(sem))} · possible : ${fmt(calc.general(sem, 0))} à ${fmt(calc.general(sem, 20))}`;
      synthesis.before(band);
    }
    return true;
  }

  root.RPOverlay = { decorate };
})(globalThis);

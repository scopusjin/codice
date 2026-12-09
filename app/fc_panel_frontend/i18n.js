// Presentation only: option values, FC rules, drafts and event payloads stay unchanged.
(() => {
  // Keep compact card copy and its translations in the same frontend rollout.
  const compactExamples = {
    "Mutanda contenitiva, pantaloni e tre camici bagnati": "Supportive undergarment, trousers and three wet laboratory coats",
    "Un camice completamente bagnato": "One wet-through laboratory coat",
    "Superficie corporea bagnata; ambiente chiuso": "Wet body surface; indoors",
    "Slip; appoggio termicamente neutro": "Briefs; thermally indifferent base",
    "Pantaloni e mutande corte; appoggio neutro": "Trousers and short underpants; thermally indifferent base",
    "Pantaloni e due paia di mutande lunghe; appoggio neutro": "Trousers and two pairs of long underpants; thermally indifferent base",
    "Cardigan lungo, pantaloni e mutande lunghe spesse; appoggio neutro": "Long cardigan, trousers and thick long underpants; thermally indifferent base",
    "Mutande lunghe e slip, coperta leggera, appoggio termicamente indifferente": "Long underpants and briefs, a light blanket, thermally indifferent base",
    "Pantaloncini; giacca e pantaloni spostati, canottiera. Asciutto, appoggio neutro": "Shorts; displaced jacket and trousers, vest. Dry, thermally indifferent base",
    "Mutande lunghe e pantaloncini; maglione e canottiera. Asciutto, appoggio neutro": "Long underpants and shorts; jumper and vest. Dry, thermally indifferent base",
    "Pantaloncini e pantaloni; camicia spostata verso l’alto e canottiera. Asciutto, appoggio neutro": "Shorts and trousers; shirt displaced upwards and vest. Dry, thermally indifferent base",
    "Pantaloni e mutande lunghe; giacca a vento aperta e maglione. Asciutto, appoggio neutro": "Trousers and long underpants; unfastened windproof jacket and jumper. Dry, thermally indifferent base",
    "Pantaloni e mutande lunghe; giacca a vento, giacca, maglione e canottiera. Asciutto, appoggio neutro": "Trousers and long underpants; windproof jacket, jacket, jumper and vest. Dry, thermally indifferent base",
    "Pantaloni e mutande lunghe; giacca, felpa, camicia e canottiera. Asciutto, appoggio neutro": "Trousers and long underpants; jacket, sweatshirt, shirt and vest. Dry, thermally indifferent base",
    "Pantaloni, mutanda contenitiva e due paia di pantaloncini; giacca e canottiera. Asciutto, appoggio neutro": "Trousers, supportive undergarment and two pairs of shorts; jacket and vest. Dry, thermally indifferent base",
    "Pantaloni, corsetto, collant e pantaloncini; gilet, camicia e due canottiere. Asciutto, appoggio neutro": "Trousers, corset, tights and shorts; waistcoat, shirt and two vests. Dry, thermally indifferent base",
    "Cappotto di lana, pantaloni e pantaloncini; giacca, gilet, canottiera e camicia. Asciutto, appoggio neutro": "Woollen coat, trousers and shorts; jacket, waistcoat, vest and shirt. Dry, thermally indifferent base",
    "Pantaloni, mutande lunghe e cinto con cuscinetto; giacca, maglione e canottiera. Asciutto, appoggio neutro": "Trousers, long underpants and a padded truss; jacket, jumper and vest. Dry, thermally indifferent base",
    "Impermeabile foderato, abito di lana spesso, sottoveste, slip e collant. Asciutto, appoggio neutro": "Lined raincoat, thick woollen dress, petticoat, briefs and tights. Dry, thermally indifferent base",
    "Due camici completamente bagnati": "Two wet-through laboratory coats",
    "Mutande lunghe, abito e un camice; prova notturna su prato bagnato, cielo sereno": "Long underpants, dress and a laboratory coat; night-time experiment on wet grass, clear sky",
    "Mutande lunghe, gonna e un camice; prova notturna su prato bagnato, cielo sereno": "Long underpants, skirt and a laboratory coat; night-time experiment on wet grass, clear sky",
    "Corpo con indosso biancheria intima, su materassi con strati isolanti e sotto due coperte ordinarie e altri strati": "Body wearing underwear, on mattresses with insulating layers and covered by two ordinary blankets and other layers",
    "Indumenti asciutti in più strati non uniformemente distribuiti; appoggio neutro": "Multiple unevenly distributed dry clothing layers; thermally indifferent base",
    "Corpo nudo su materasso, sotto due coperte spesse": "Naked body on a mattress, covered by two thick blankets",
    "): corpo nudo su materasso, sotto due coperte spesse. FC: 1.44. Verifica se l’isolamento è comparabile al tuo caso.": "): naked body on a mattress, covered by two thick blankets. CF: 1.44. Check whether the insulation is comparable to your case."
};
  let language = 'it', dictionary = {}, pattern = null, observer = null;
  const originals = new WeakMap();
  const attributes = new WeakMap();
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function tr(text) {
    if (language !== 'en' || !text) return text;
    if (Object.hasOwn(dictionary, text)) return dictionary[text];
    return pattern ? text.replace(pattern, (key, offset, source) => {
      if (offset && /[\p{L}\p{N}]/u.test(source[offset-1]) && /[\p{L}\p{N}]/u.test(key[0])) return key;
      if (offset+key.length < source.length && /[\p{L}\p{N}]/u.test(source[offset+key.length]) && /[\p{L}\p{N}]/u.test(key.at(-1))) return key;
      return dictionary[key];
    }) : text;
  }
  function update() {
    observer?.disconnect();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement?.closest('script,style,textarea,[data-no-translate]')) continue;
      const old = originals.get(node);
      const source = old && node.data === old.rendered ? old.source : node.data;
      const rendered = tr(source);
      if (node.data !== rendered) node.data = rendered;
      originals.set(node, {source, rendered});
    }
    for (const element of document.querySelectorAll('[aria-label],[title],[placeholder]')) {
      const saved = attributes.get(element) || {};
      for (const name of ['aria-label','title','placeholder']) {
        if (!element.hasAttribute(name)) continue;
        const current = element.getAttribute(name), old = saved[name];
        const source = old && current === old.rendered ? old.source : current;
        const rendered = tr(source);
        if (current !== rendered) element.setAttribute(name, rendered);
        saved[name] = {source, rendered};
      }
      attributes.set(element, saved);
    }
    document.documentElement.lang = language;
    observer?.observe(document.body, {subtree:true, childList:true, characterData:true,
      attributes:true, attributeFilter:['aria-label','title','placeholder']});
  }
  window.FCTranslation = {set(languageCode, texts) {
    language = languageCode === 'en' ? 'en' : 'it';
    dictionary = {...texts, ...compactExamples};
    pattern = new RegExp(Object.keys(dictionary).filter(key=>!['Data','Rigor'].includes(key)).sort((a,b)=>b.length-a.length).map(escape).join('|'), 'gu');
    observer ||= new MutationObserver(update);
    update();
  }, text:tr};
})();

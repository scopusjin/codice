const assert=require('node:assert/strict');
const {api,base,panel,nodes}=require('./fc_panel_harness.cjs');
const ids=c=>Array.from(api.exampleMatches({...base,...c}),e=>e.id);
for(const [conditions,expected] of [
  [{state:'Immerso',water:'stagnante',waterNearZero:false,air:'unknown'},['t6_7-01','t6_7-10']],
  [{state:'Immerso',water:'stagnante',waterNearZero:true},['t6_7-15','t6_7-16']],
  [{state:'Immerso',water:'corrente',waterNearZero:false},[]],
  [{air:'continuous',wind:true},['t6_3-28']],
  [{surf:3},['t6_10-200']],
  [{surf:10},['t6_10-230']],
  [{surf:4},['t6_10-260']],
  [{surf:7},['t6_10-290']],
  [{surf:8,leaf:'wet',leafCover:'no'},['t6_11-riga-1']],
  [{surf:8,leaf:'humid',leafCover:'no'},['t6_11-riga-2']],
  [{surf:8,leaf:'dry',leafCover:'no'},['t6_11-riga-5']],
  [{surf:8,leaf:'dry',leafCover:'yes'},['t6_12-riga-1','t6_12-riga-13']],
  [{surf:8,leaf:'dry',leafCover:''},[]],
  [{air:'intermittent',wind:false},['t6_3-01']],
  [{state:'Bagnato',air:'continuous',wind:true,p:2},['t6_8-55']],
  [{state:'Bagnato',air:'continuous',wind:true,s:3},['t6_8-47']],
]) {
  const found=ids(conditions);
  if(!expected.length)assert.deepEqual(found,expected,JSON.stringify(conditions));
  else for(const id of expected)assert(found.includes(id),id+' '+JSON.stringify(conditions));
}

// Exercise the visible source section: immersion must work despite stale,
// hidden land controls; sources stay available in the collapsed source section.
const text=node=>[node.textContent,...node.children.map(text)].join('\n');
const links=node=>[...(node.href?[node.href]:[]),...node.children.flatMap(links)];
const fields={thin:'0',thick:'0',medium:'0',heavy:'0',surface:'0',air:'still',water:'stagnante'};
function show(state,extra){
  panel.restore({state,temperature:extra['scenario-temperature']??'20',fields:{...fields,...extra}},70,20);
  return text(nodes['example-list']);
}
let rendered=show('Immerso',{'scenario-temperature':'10',air:'unknown',surface:'metal','metal-type':'',thin:'invalid'});
assert.equal(nodes['source-examples'].hidden,false);
assert.match(rendered,/Caso 01/);assert.match(rendered,/Caso 10/);
// Compact summaries omit documentary weights; source records retain them.
assert.doesNotMatch(rendered,/Peso:/);
assert.equal(api.EXAMPLES.find(e=>e.id==='t6_7-01').weight,65);assert.match(rendered,/19\.3 °C/);
const items=node=>node.children.flatMap(child=>[child,...items(child)]);
const compactWater=items(nodes['example-list']).find(row=>
  row.children?.[0]?.textContent==='Prova con corpo nudo in acqua quasi ferma, 20 °C. ' &&
  row.children[1]?.textContent==='FC: 0.536.');
assert.ok(compactWater,'Show the recorded conditions and temperature, with the exact observed FC');
const waterDetails=compactWater.children[2];
assert.equal(waterDetails.className,'example-details');
assert.equal(waterDetails.open,false,'Keep explanatory notes collapsed by default');
assert.match(text(waterDetails),/sospeso in acqua quasi ferma/);
assert.match(text(waterDetails),/Valore individuale, non soglia universale/);
assert.doesNotMatch(rendered,/tab\. 6\.7|Riferimento:|intervallo di confidenza/);
assert.match(text(nodes['source-full-citations']),/Henssge/);
assert(!nodes['source-full-citations'].children.some(n=>n.children.some(x=>x.children.length)));
assert(links(nodes['source-full-citations']).every(link=>link==='#reference-page'));
rendered=show('Immerso',{'scenario-temperature':'0'});
assert.match(rendered,/Caso 15/);assert.match(rendered,/FC: 1\.040/);
assert.doesNotMatch(rendered,/Caso 01(?:\s|—)/);
show('Immerso',{water:'corrente','scenario-temperature':'0'});
assert.equal(nodes['source-examples'].hidden,true);
assert.match(text(nodes['source-full-citations']),/acqua corrente/);
rendered=show('Asciutto',{surface:'8',leaf:'dry','leaf-cover':'no'});
assert.match(rendered,/Simulatore (?:appoggiato|su)/);
assert.doesNotMatch(rendered,/Peso virtuale standard:/);
assert.doesNotMatch(rendered,/tab\. 6\.11|non quantifica altre combinazioni/);
assert.match(text(nodes['source-full-citations']),/Althaus/);
assert.doesNotMatch(text(nodes['source-full-citations']),/Cooling experiments using dummies/);
assert.doesNotMatch(rendered,/Esperimento su cadavere|undefined/);
rendered=show('Asciutto',{surface:'8',leaf:'dry','leaf-cover':'yes',air:'intermittent'});
assert.match(rendered,/FC: 1\.77/);assert.match(rendered,/FC: 2\.72/);
assert.match(rendered,/foglie/);
// Every documented still-air clause is omitted in the short cards only.
const stillAir=/aria ferma|senza correnti|assenza di correnti/i;
const stillExamples=api.EXAMPLES.filter(e=>stillAir.test(e.conditions));
assert(stillExamples.length>20);
for(const e of stillExamples)assert.doesNotMatch(api.exampleSummary(e).description,stillAir,e.id);
for(const e of api.EXAMPLES.filter(e=>/correnti continue|aria mobile|vento e pioggia|correnti d’aria/i.test(e.conditions)&&!stillAir.test(e.conditions))){
  assert.match(api.exampleSummary(e).description,/correnti|vento/i,e.id);
}
show('Bagnato',{thin:'1'});
const coat=items(nodes['example-list']).find(row=>row.children?.[0]?.textContent==='Prova: Un camice completamente bagnato. ');
assert.ok(coat,'Still air should not appear in the visible description');
assert.match(text(coat.children[2]),/aria ferma/);
console.log('Contextual examples: condition matching, immersion, source links and simulator labels passed.');

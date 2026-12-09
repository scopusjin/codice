const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../app/fc_panel_frontend/index.html'),'utf8'),nodes={},buttons=[],inputs=[];
class El{
  constructor(id){this.classList={values:new Set(),toggle(name,force){const active=force===undefined?!this.values.has(name):force;active?this.values.add(name):this.values.delete(name);},contains(name){return this.values.has(name);}};this.events={};this.dataset={};this.style={};this.children=[];this.value='';this.hidden=false;this.open=false;this.textContent='';if(id)this.id=id;}
  set id(v){this._id=v;nodes[v]=this;}get id(){return this._id;}
  set value(v){this._value=String(v);}get value(){return this._value;}
  set innerHTML(s){parseInputs(s);parseButtons(s);}
  append(...els){for(const e of els){e.parent=this;this.children.push(e);}}
  replaceChildren(...els){this.children=[];this.append(...els);}
  addEventListener(e,f){this.events[e]=f;}setAttribute(k,v){this[k]=v;}getAttribute(k){return this[k]??null;}focus(){}
  showPopover(){this._popoverOpen=true;this.events.toggle?.({newState:'open'});}
  hidePopover(){this._popoverOpen=false;this.events.toggle?.({newState:'closed'});}
  matches(selector){return selector===':popover-open'&&!!this._popoverOpen;}
  getBoundingClientRect(){return {left:8,bottom:32,width:240,height:80};}
  click(){
    if(this.disabled)return;
    if(this.popovertarget){
      const popup=nodes[this.popovertarget];
      popup.matches(':popover-open')?popup.hidePopover():popup.showPopover();
    }
    this.events.click?.();
  }
  querySelector(s){if(s.endsWith('-control .step')){const id=s.slice(1).split(' ')[0];assert(nodes[id]);return nodes[id].step||(nodes[id].step=new El());}if(s.startsWith('label['))return new El();if(s==='#source-examples .hint')return nodes['example-hint']||(nodes['example-hint']=new El());assert(nodes[s.slice(1)],'Missing DOM element '+s);return nodes[s.slice(1)];}
  querySelectorAll(s){if(s==='input')return inputs;const map={'[data-input]':'input','[data-state]':'state','[data-weight]':'weight','[data-temperature]':'temperature'};assert(map[s],'Unexpected selector '+s);return buttons.filter(b=>b.dataset[map[s]]!==undefined);}
}
function parseInputs(s){for(const m of s.matchAll(/<input\b([^>]*)>/g)){const id=m[1].match(/id="([^"]+)"/);if(!id)continue;const e=nodes[id[1]]||new El(id[1]);const val=m[1].match(/value="([^"]*)"/);if(val)e.value=val[1];inputs.push(e);}}
function parseButtons(s){for(const m of s.matchAll(/<button\b([^>]*)>/g)){const id=m[1].match(/id="([^"]+)"/),e=id?nodes[id[1]]||new El(id[1]):new El();for(const d of m[1].matchAll(/data-(\w+)="([^"]+)"/g))e.dataset[d[1]]=d[2];buttons.push(e);}}
for(const m of html.matchAll(/id="([^"]+)"/g)){assert(!nodes[m[1]],'Duplicate ID '+m[1]);new El(m[1]);}
const markup=html.slice(0,html.indexOf('<script>'));parseInputs(markup);parseButtons(markup);
for(const match of markup.matchAll(/<select\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g))
  nodes[match[1]].options=[...match[2].matchAll(/<option\b[^>]*>(.*?)<\/option>/g)].map(option=>({textContent:option[1]}));
nodes['weight-data'].textContent=html.match(/id="weight-data">(.*?)<\/script>/s)[1];
nodes.surface.value='0';nodes.water.value='stagnante';nodes.air.value='still';
const code=html.match(/<script>(.*?)<\/script>/s)[1].replace('})();','globalThis.api={renderFCProvenance,evaluateFC,exampleMatches,adjust,bounds,referenceLabel,wetSupportDecision,roundFC,roundRange,onFCGrid,airChangesSuggestion,RULES,EXAMPLES,EXAMPLE_MATCHERS,exampleFCText,exampleConditions,exampleSummary,SOURCES,table,sourceDetails};})();');
const media={matches:false,events:{},addEventListener(event,handler){this.events[event]=handler;}};
const ctx={document:{getElementById:id=>nodes[id],createElement:()=>new El(),createTextNode:text=>({textContent:text,children:[]})},console,
  window:{innerWidth:420,innerHeight:800,matchMedia:()=>media}};
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../app/fc_panel_frontend/descriptions.js'),'utf8'),ctx);
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../app/fc_panel_frontend/counters.js'),'utf8'),ctx);
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../app/fc_panel_frontend/example_comparisons.js'),'utf8'),ctx);
vm.runInNewContext(code,ctx);
const review=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../data/fc_example_review.json'),'utf8'));
const examples=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../data/fc_examples.json'),'utf8'));
for(const e of examples){const entry=review.entries[e.id];e.contextualReview={...entry,...(entry.profile?{criteria:review.profiles[entry.profile]}:{})};}
ctx.window.FCPanel.setExamples(examples);
const api=ctx.api,base={state:'Asciutto',s:0,p:0,m:0,h:0,surf:0,air:'still',wind:false,strongWind:false,isolation:'',volume:'',water:'stagnante',feather:'no',leaf:'wet'};
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../app/fc_panel_frontend/scenarios.js'),'utf8'),ctx);
const run=c=>JSON.parse(JSON.stringify(api.evaluateFC({...base,...c}))),eq=(c,expected)=>assert.deepEqual(run(c).range,expected,JSON.stringify(c));


module.exports={api,base,run,nodes,buttons,html,panel:ctx.window.FCPanel,context:ctx,media};

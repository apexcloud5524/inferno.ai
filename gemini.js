(() => {
  const KEY = 'inferno.gemini.apiKey.v1';
  const MODEL_KEY = 'inferno.gemini.model.v1';
  const PROXY_KEY = 'inferno.gemini.proxy.v1';
  const DEFAULT_MODEL = 'gemini-2.5-flash';

  const style = document.createElement('style');
  style.textContent = `
    .workspaceTabs{height:42px;display:flex;gap:4px;padding:7px 10px;border-bottom:1px solid #292929}.workspaceTabs button{border:1px solid transparent;background:transparent;color:#999;border-radius:6px;padding:5px 10px}.workspaceTabs button.active{color:#fff;border-color:#ff7548;background:#241510}
    .previewWrap{position:relative}.previewWrap #preview{height:calc(100% - 42px)!important}.filesPane,.simulationPane{position:absolute;inset:42px 0 0;display:flex}.filesPane{background:#0d0d10}.filesPane[hidden],.simulationPane[hidden]{display:none}
    .fileTree{width:220px;border-right:1px solid #292929;padding:10px;overflow:auto}.fileTree button{display:block;width:100%;text-align:left;color:#bbb;background:transparent;border:0;border-radius:5px;padding:8px}.fileTree button.active{background:#241510;color:#fff}
    .fileEditor{flex:1;display:grid;grid-template-rows:auto 1fr}.fileEditorHead{height:42px;border-bottom:1px solid #292929;display:flex;align-items:center;justify-content:space-between;padding:0 12px}.fileEditorHead b{font-size:12px}.fileEditor pre{margin:0;padding:16px;overflow:auto;color:#d7dde5;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap}
    .validation{width:260px;border-left:1px solid #292929;padding:12px;overflow:auto}.validation h4{margin:0 0 10px}.check{border:1px solid #292929;border-radius:7px;padding:8px;margin:6px 0;font-size:11px}.check.pass{border-color:#2d6b50}.check.fail{border-color:#76443a}.check b{display:block;margin-bottom:3px}
    .simulationPane{align-items:center;justify-content:center;text-align:center;flex-direction:column;background:radial-gradient(circle,#17130f,#090909 58%);padding:30px}.simulationPane h3{margin:14px 0 5px}.simulationPane p{max-width:520px;color:#9b9b9b}.constructionOrb{width:100px;height:100px;border:1px solid #ff75484d;border-radius:50%;position:relative;animation:dyson 8s linear infinite}.constructionOrb i{position:absolute;inset:18px;border:1px solid #ff754899;border-radius:50%;animation:dyson 3s linear infinite reverse}.constructionOrb i:nth-child(2){inset:32px}.constructionOrb i:nth-child(3){inset:43px;background:#ff7548;box-shadow:0 0 24px #ff7548}@keyframes dyson{to{transform:rotate(360deg)}}
    .dysonThinking{height:18px;width:86px;display:inline-flex;align-items:center;justify-content:center;gap:4px}.dysonThinking i{width:5px;height:5px;border:1px solid #ff7548;border-radius:50%;box-shadow:0 0 8px #ff7548;animation:think 1.2s infinite}.dysonThinking i:nth-child(2){animation-delay:.15s}.dysonThinking i:nth-child(3){animation-delay:.3s}@keyframes think{50%{transform:scale(1.8);background:#ff7548}}
    .geminiModal{position:fixed;z-index:30;inset:0;background:#000b;display:grid;place-items:center}.geminiModal[hidden]{display:none}.geminiCard{width:min(440px,calc(100% - 30px));background:#121216;border:1px solid #383840;border-radius:12px;padding:18px}.geminiCard h3{margin-top:0}.geminiCard label{display:block;font-size:11px;color:#aaa;margin:12px 0 5px}.geminiCard input{width:100%;padding:10px;border:1px solid #34343b;border-radius:7px;background:#09090a;color:#eee}.geminiActions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}.geminiActions button{padding:8px 12px;border:1px solid #34343b;border-radius7px;background:#1a1a1d;color:#fff}.geminiActions .save{background:#a94425;border-color:#ff7548}.geminiCard small{display:block;margin-top:10px;color:#888;line-height:1.45}
  `;
  document.head.append(style);

  const state = { files: {}, title: 'Untitled project', kind: null };
  const $ = (q, root = document) => root.querySelector(q);

  function escapeHtml(v) {
    return String(v).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  }

  function getKey() { return localStorage.getItem(KEY) || ''; }
  function getModel() { return localStorage.getItem(MODEL_KEY) || DEFAULT_MODEL; }

  function addGeminiModal() {
    const modal = document.createElement('div');
    modal.id = 'geminiModal'; modal.className = 'geminiModal'; modal.hidden = true;
    modal.innerHTML = `<div class="geminiCard"><h3>Gemini connection</h3><label for="geminiKey">Google AI Studio API key</label><input id="geminiKey" type="password" autocomplete="off" placeholder="AIza…"><label for="geminiModel">Model</label><input id="geminiModel" value="${escapeHtml(getModel())}"><label for="geminiProxy">Optional Gemini proxy URL</label><input id="geminiProxy" placeholder="https://your-service.example/api/gemini"><small>The browser key is stored locally on this device. Production deployments should use a private proxy; never publish a key in public source.</small><div class="geminiActions"><button type="button" id="geminiCancel">Cancel</button><button type="button" id="geminiSave" class="save">Save</button></div></div>`;
    document.body.append(modal);
    $('#geminiKey', modal).value = getKey();
    $('#geminiProxy', modal).value = localStorage.getItem(PROXY_KEY) || '';
    $('#geminiSettingsBtn').addEventListener('click', () => { modal.hidden = false; $('#geminiKey', modal).focus(); });
    $('#geminiCancel', modal).addEventListener('click', () => modal.hidden = true);
    $('#geminiSave', modal).addEventListener('click', () => {
      localStorage.setItem(KEY, $('#geminiKey', modal).value.trim());
      localStorage.setItem(MODEL_KEY, ($('#geminiModel', modal).value.trim() || DEFAULT_MODEL));
      localStorage.setItem(PROXY_KEY, $('#geminiProxy', modal).value.trim());
      modal.hidden = true;
      updateStatus();
    });
  }

  function updateStatus() {
    const el = $('#aiStatus');
    if (el) el.textContent = getKey() || localStorage.getItem(PROXY_KEY) ? 'Gemini · configured' : 'Gemini · setup needed';
  }

  async function geminiRequest(prompt) {
    const proxy = localStorage.getItem(PROXY_KEY) || '';
    const payload = { contents:[{ role:'user', parts:[{ text:prompt }]}], generationConfig:{ temperature:.4, maxOutputTokens:8192 } };
    let response;
    if (proxy) {
      response = await fetch(proxy, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) });
    } else {
      const key = getKey();
      if (!key) throw new Error('Gemini is not configured. Click Gemini in the top-right and enter an API key or proxy URL.');
      const model = encodeURIComponent(getModel());
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':key}, body:JSON.stringify(payload) });
    }
    if (!response.ok) throw new Error(`Gemini request failed (${response.status}). ${await response.text()}`);
    const data = await response.json();
    if (proxy) {
      return data.text || data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
    }
    return data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  }

  function extractFiles(text) {
    const files = {};
    const re = /```([a-zA-Z0-9_.+/#-]*)\n([\s\S]*?)```/g;
    let match;
    while ((match = re.exec(text))) {
      const lang = (match[1] || '').toLowerCase();
      let name = lang.includes('/') || lang === 'csharp' || lang === 'cs' ? 'Program.cs' : lang.includes('cpp') || lang === 'c++' ? 'main.cpp' : lang === 'json' ? 'config.json' : lang === 'stl' ? 'model.stl' : lang === 'obj' ? 'model.obj' : lang === 'html' ? 'index.html' : lang === 'css' ? 'styles.css' : lang === 'js' || lang === 'javascript' ? 'app.js' : 'PicoGK-generated.txt';
      if (lang.includes(':')) name = lang.split(':').pop();
      if (name === 'PicoGK-generated.txt' && Object.hasOwn(files, name)) name = `PicoGK-generated-${Object.keys(files).length + 1}.txt`;
      files[name] = match[2].replace(/\n$/, '');
    }
    if (!Object.keys(files).length) files['PicoGK-result.txt'] = text.trim();
    return files;
  }

  function checks(files) {
    const combined = Object.values(files).join('\n');
    const stl = Object.entries(files).find(([n]) => /\.stl$/i.test(n));
    const obj = Object.entries(files).find(([n]) => /\.obj$/i.test(n));
    const c = [];
    c.push({ label:'PicoGK/source entry found', ok:/PicoGK|Voxel|Mesh|LEAP71/i.test(combined) || Object.keys(files).length > 0, detail:'The result contains source or generated file content.' });
    c.push({ label:'Source is editable', ok:Object.keys(files).every(n => /\.(cs|cpp|txt|json|obj|stl)$/i.test(n)), detail:'Generated files are reviewable and not executed.' });
    c.push({ label:'Code block is not auto-run', ok:true, detail:'No generated code is sent to a compiler or native process.' });
    c.push({ label:'Closed-surface indicator', ok:/closed|water.?tight|solid/i.test(combined) || Boolean(stl || obj), detail:stl||obj ? 'A mesh file was found; topology still needs native CAD verification.' : 'No explicit solid/closed-surface evidence found.' });
    c.push({ label:'Overlap/feature check', ok:!/overlap|intersection detected/i.test(combined), detail:'Text search only; native overlap checking is not available.' });
    const dimensions = [...combined.matchAll(/(\d+(?:\.\d+)?)\s*(mm|cm|m)/gi)].map(m => `${m[1]} ${m[2].toLower}`);
    c.push({ label:'Dimension parsing', ok:dimensions.length > 0, detail:dimensions.length ? `Found: ${dimensions.slice(0,8).join(', ')}` : 'No explicit dimensions detected.' });

    let bounds = null, volume = null;
    if (obj) {
      const vertices=[...obj[1].matchAll(/^v\s+([-+.\d]+)\s+([-+.\d]+)\s+([-+.\d]+)/gm)].map(m=>m.slice(1).map(Number));
      if(vertices.length){const axes=[0,1,2].map(a=>({min:Math.min(...vertices.map(v=>v[a])),max:Math.max(...vertices.map(v=>v[a]))}));bounds=`${(axes[0].max-axes[0].min).toFixed(3)} × ${(axes[1].max-axes[1].min).toFixed(3)} × ${(axes[2].max-axes[2].min).toFixed(3)}`;}
    }
    c.push({ label:'Bounding box', ok:Boolean(bounds), detail:bounds ? `${bounds} units` : 'Upload or generate an OBJ/STL to estimate bounds.' });

    if (stl) {
      const nums=[...stl[1].matchAll(/vertex\s+([-+.\d]+)\s+([-+.\d]+)\s+([-+.\d]+)/gi)].map(m=>m.slice(1).map(Number));
      if(nums.length>=3){let signed=0;for(let i=0;i+2<nums.length;i+=3){const [a,b,c]=nums.slice(i,i+3);signed+=(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;}volume=Math.abs(signed);}
    }
    c.push({ label:'Estimated volume', ok:volume !== null, detail:volume !== null ? `${volume.toFixed(6)} cubic units` : 'ASCII STL required for a volume estimate.' });
    return c;
  }

  function renderFiles() {
    const pane = $('#filesPane'); pane.replaceChildren();
    if (!Object.keys(state.files).length) { pane.innerHTML = '<p style="padding:20px;color:#999">No generated files yet.</p>'; return; }
    const tree=document.createElement('aside');tree.className='fileTree';
    const editor=document.createElement('div');editor.className='fileEditor';
    const validation=document.createElement('aside');validation.className='validation';
    pane.append(tree,editor,validation);

    function select(name) {
      tree.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.name === name));
      editor.innerHTML=`<div class="fileEditorHead"><b>${escapeHtml(name)}</b><button id="downloadFile" type="button">Download</button></div><pre></pre>`;
      $('pre',editor).textContent=state.files[name] || '';
      $('#downloadFile',editor).onclick=()=>{const blob=new Blob([state.files[name]],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);};
      validation.innerHTML='<h4>Geometry checks</h4>'+checks(state.files).map(c=>`<div class="check ${c.ok?'pass':'fail'}"><b>${c.ok?'PASS':'REVIEW' } · ${escapeHtml(c.label)}</b>${escapeHtml(c.detail)}</div>`).join('');
    }

    Object.keys(state.files).forEach(name=>{const b=document.createElement('button');b.type='button';b.dataset.name=name;b.textContent=name;b.onclick=()=>select(name);tree.append(b);});
    select(Object.keys(state.files)[0]);
  }

  function setTab(tab) {
    ['preview','files','simulation'].forEach(name=>{$('#'+name+'Tab').classList.toggle('active',name===tab);$('#'+name+'Pane').hidden=name!==tab;});
    if(tab==='preview'){$('#preview').hidden=false;}else{$('#preview').hidden=true;}
  }

  function thinkingMessage() {
    const root=$('#messages');const article=document.createElement('article');article.className='message ai';article.innerHTML=`<div class="avatar">✦</div><div><b>Inferno</b><p class="dysonThinking"><i></i><i></i><i></i></p></div>`;root.append(article);root.scrollTop=root.scrollHeight;return article;
  }

  function replaceThinking(article, text) {
    const p=$('p',article);if(p)p.textContent=text;
  }

  addGeminiModal();updateStatus();
  $('#previewTab').addEventListener('click',()=>setTab('preview'));
  $('#filesTab').addEventListener('click',()=>{renderFiles();setTab('files');});
  $('#simulationTab').addEventListener('click',()=>setTab('simulation'));

  $('#composer').addEventListener('submit', async event => {
    event.preventEvent?.();
  }, true);

  // Gemini owns project prompts while preserving the existing app for ordinary local actions.
  $('#composer').addEventListener('submit', async event => {
    event.preventDefault();event.stopImmediatePropagation();
    const input=$('#prompt');const text=input.value.trim();if(!text)return;
    input.value='';
    const messages=$('#messages');
    const user=document.createElement('article');user.className='message user';user.innerHTML=`<div class="avatar">YOU</div><div><b>You</b><p>${escapeHtml(text)}</p></div>`;messages.append(user);
    $('#chatTitle').textContent=text.length>32?text.slice(0,29)+'…':text;
    const think=thinkingMessage();$('#status').textContent='Gemini thinking';
    try {
      const prompt=`You are Inferno, a careful browser-code and PicoGK assistant. User request: ${text}\n\nFor PicoGK/CAD requests, produce reviewable source in labeled Markdown code blocks and explain validation limits. Never claim a native CAD kernel, solver, certification, or executable result. Do not include instructions to execute code.\nFor ordinary web-project requests, provide one HTML file, CSS file, and JS file in labeled code blocks.`;
      const answer=await geminiRequest(prompt);
      replaceThinking(think,answer);
      state.files=extractFiles(answer);
      state.title=text.length>32?text.slice(0,29)+'…':text;
      $('#projectTitle').textContent=state.title;
      $('#exportBtn').disabled=false;
      $('#status').textContent='Response complete · generated files require review';
      $('#metrics').textContent=`${Object.keys(state.files).length} generated file${Object.keys(state.files).length===1?'':'s'} · static checks`;
      renderFiles();

      const html=state.files['index.html'];
      if(html){$('#preview').srcdoc=html.replace(/<script/gi,'&lt;script');$('#preview').hidden=false;$('#empty').hidden=true;setTab('preview');}
      const source=Object.entries(state.files).map(([n,v])=>`// ${n}\n${v}`).join('\n');
      if(/picogk|pico[gk]|leap71|cad model|bracket|voxel|mesh/i.test(text+answer)){
        $('#modeLabel').textContent='PICO GK';
        if(!html){$('#empty').hidden=true;$('#preview').hidden=true;setTab('files');}
      }else{$('#modeLabel').textContent='CREATION';}
    } catch(error) {
      replaceThinking(think,`Unable to use Gemini: ${error.message}`);
      $('#status').textContent='Gemini error';
      $('#metrics').textContent='No generated files';
    }
  }, true);

  $('#exportBtn').addEventListener('click',()=>{
    if(!Object.keys(state.files).length)return;
    Object.entries(state.files).forEach(([name,content])=>{const blob=new Blob([content],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),300);});
  });
})();

(() => {
  const form=document.querySelector('#promptForm');
  const input=document.querySelector('#promptInput');
  const log=document.querySelector('#conversation');
  const status=document.querySelector('#modelStatus');
  if(!form||!input||!log||!status)return;

  const style=document.createElement('style');
  style.textContent=`.chat-loading{color:#ffbd80!important}.chat-error{color:#ff9b8c!important}.assistant-panel .message-body p{white-space:pre-wrap}.assistant-panel .message-body p a{color:#ffad82}`;
  document.head.append(style);

  const CHAT_KEY='inferno.chat.context.v1';
  let turns=readTurns();
  let modelPromise=null;
  let running=false;

  function readTurns(){try{const data=JSON.parse(localStorage.getItem(CHAT_KEY)||'[]');return Array.isArray(data)?data.slice(-8):[]}catch{return[]}}
  function saveTurns(){try{localStorage.setItem(CHAT_KEY,JSON.stringify(turns.slice(-8)))}catch{/* Chat still works when storage is disabled. */}}
  function addMessage(role,text,kind=''){
    const article=document.createElement('article');article.className=`message ${role==='user'?'user-message':'assistant-message'}`;
    const mark=document.createElement('div');mark.className='message-mark';mark.textContent=role==='user'?'YOU':'✦';
    const body=document.createElement('div');body.className='message-body';
    const name=document.createElement('b');name.textContent=role==='user'?'You':'Inferno';
    const p=document.createElement('p');p.textContent=text;if(kind)p.classList.add(kind);
    body.append(name,p);article.append(mark,body);log.append(article);log.scrollTop=log.scrollHeight;return p;
  }
  function isConversationalQuestion(text){
    const q=text.trim().toLowerCase();
    if(/^(hi|hello|hey|yo|good morning|good afternoon|good evening|how are you|who are you|what can you do|thanks|thank you|goodbye)\b/.test(q))return true;
    if(/\b(create|build|make|generate|design|code|write|update|change|add|remove|modify|edit|fix)\b/.test(q))return false;
    return /^(what|why|how|when|where|who|which|can you explain|could you explain|tell me|define|is it|are there|do you|does|would|should)\b/.test(q)||/[?]$/.test(q);
  }
  function localAnswer(text){
    const q=text.toLowerCase();
    if(/^(hi|hello|hey|yo)\b/.test(q))return 'Hey! What are you curious about, or what would you like to make? I can chat, explain concepts, and build a few kinds of browser projects.';
    if(/how are you/.test(q))return 'I’m ready to help. What are we exploring or building today?';
    if(/who are you|what can you do/.test(q))return 'I’m Inferno, a lightweight assistant inside a browser creation studio. I can chat and explain things, and I can build starter websites, mini-games, dashboards, utilities, and simple physics demos. I’ll be upfront when a request needs tools I don’t have yet.';
    if(/thank/.test(q))return 'You’re welcome! What would you like to try next?';
    if(/\b(pi|circle|circumference)\b/.test(q))return 'Pi (π) is the ratio of a circle’s circumference to its diameter: C ÷ d = π, approximately 3.14159. It is the same for every circle, no matter its size.';
    if(/\b(gravity|orbit|planet)\b/.test(q))return 'Gravity is an attraction between masses. A planet with enough sideways speed keeps falling around its star instead of straight into it; too little speed can make it fall inward. I can make a simple interactive orbit demo if you describe one.';
    if(/\b(black hole|event horizon|singularity)\b/.test(q))return 'A black hole is a region where mass is compressed so strongly that inside its event horizon, light cannot escape. Outside the horizon, objects can orbit, but their paths depend on speed and distance. Our visual demos are simplified, not general-relativity calculations.';
    if(/\b(nuclear|reactor|critical|fission)\b/.test(q))return 'A fission chain reaction is critical when, on average, each generation of fissions sustains the next. Real reactor operation involves detailed neutron physics and engineered safety systems; this app is not a reactor simulator.';
    if(/\b(website|game|dashboard|project|create|build)\b/.test(q))return 'Tell me the goal and a couple of details—style, audience, or key interaction—and I can build a supported starter project with a live preview. Current built-in templates cover websites, mini-games, dashboards, utilities, and a small physics demo.';
    return 'I’m here. I can answer questions, brainstorm, explain science, or help plan a project. What would you like to know?';
  }
  async function getModel(){
    if(!modelPromise){
      status.textContent='Loading small local chat model… first download may take a few minutes.';
      modelPromise=(async()=>{
        const {pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
        const options={dtype:'q4f16',progress_callback:p=>{
          if(p?.status==='progress'&&Number.isFinite(p.progress))status.textContent=`Downloading chat model… ${Math.round(p.progress)}%`;
          else if(p?.status)status.textContent=`Preparing chat model: ${p.status}`;
        }};
        if(navigator.gpu)options.device='webgpu';
        try{return await pipeline('text-generation','onnx-community/SmolLM2-360M-ONNX',options)}
        catch(error){if(!options.device)throw error;delete options.device;status.textContent='WebGPU unavailable; trying CPU mode (slower)…';return pipeline('text-generation','onnx-community/SmolLM2-360M-ONNX',options)}
      })().catch(error=>{modelPromise=null;throw error});
    }
    return modelPromise;
  }
  async function makeReply(text){
    const model=await getModel();
    const history=turns.slice(-6).map(turn=>`${turn.role==='user'?'User':'Inferno'}: ${turn.content}`).join('\n');
    const prompt=`<|im_start|>system\nYou are Inferno, a warm, clear, useful chatbot and creative assistant. Answer the newest message directly and naturally. Keep ordinary replies concise, but explain when asked. Remember the conversation context. Be honest about limitations: this browser app builds starter HTML/CSS/JavaScript projects only; do not claim to have performed actions that did not happen. Physics outputs are educational approximations. If you do not know, say so.<|im_end|>\n${history?`<|im_start|>user\nConversation so far:\n${history}<|im_end|>\n`:''}<|im_start|>user\n${text}<|im_end|>\n<|im_start|>assistant\n`;
    const result=await model(prompt,{max_new_tokens:180,do_sample:true,temperature:.65,top_p:.9,repetition_penalty:1.08,return_full_text:false});
    const generated=result?.[0]?.generated_text;
    const answer=typeof generated==='string'?generated:Array.isArray(generated)?(generated.at(-1)?.content||generated.at(-1)?.text||''):'';
    if(!answer.trim())throw new Error('The local model returned an empty answer.');
    return answer.replace(/<\|im_end\|>|<\|im_start\|>assistant/g,'').trim();
  }
  async function onSubmit(event){
    if(running)return;
    const text=input.value.trim();
    if(!text||!isConversationalQuestion(text))return; // Let the creation workflow handle build/edit prompts.
    event.preventDefault();event.stopImmediatePropagation();
    input.value='';running=true;
    const send=form.querySelector('button[type="submit"]');if(send)send.disabled=true;
    addMessage('user',text);
    const output=addMessage('assistant','Thinking…','chat-loading');
    status.textContent='Thinking…';
    const answer=localAnswer(text);
    // Always give an immediate helpful answer. Upgrade it with the local LLM when loading succeeds.
    output.textContent=answer;
    output.classList.remove('chat-loading');
    turns.push({role:'user',content:text},{role:'assistant',content:answer});saveTurns();
    try{
      const modelAnswer=await makeReply(text);
      output.textContent=modelAnswer;
      turns[turns.length-1]={role:'assistant',content:modelAnswer};saveTurns();
      status.textContent='Chat ready · SmolLM2-360M runs in this browser';
    }catch(error){
      status.textContent='Chat ready · built-in answers active (local model unavailable)';
      console.warn('Inferno local chat model unavailable; keeping built-in response.',error);
    }finally{running=false;if(send)send.disabled=false;log.scrollTop=log.scrollHeight;input.focus()}
  }
  // Capture before the project builder's submit listener. Only ordinary chat/questions are handled here.
  form.addEventListener('submit',onSubmit,true);
  document.querySelector('#clearChatButton')?.addEventListener('click',()=>{turns=[];saveTurns();status.textContent='Chat context cleared'});
  document.querySelector('#newProjectButton')?.addEventListener('click',()=>{turns=[];saveTurns()});
  document.querySelectorAll('[data-seed]').forEach(button=>button.addEventListener('click',()=>{
    const prompt=button.dataset.seed||'';if(isConversationalQuestion(prompt))return;
    // The existing creation handler owns project prompts; nothing to intercept here.
  },true));
})();

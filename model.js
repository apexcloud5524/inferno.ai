(() => {
  const form = document.querySelector('#chatForm');
  const input = document.querySelector('#promptInput');
  const log = document.querySelector('#chatLog');
  const status = document.querySelector('#modelStatus');
  if (!form || !input || !log || !status) return;

  const style = document.createElement('style');
  style.textContent = `#modelStatus{min-height:12px}.chat-message p{white-space:pre-wrap}.chat-message.pending p{color:#ffbd80}.chat-message.error p{color:#ff9187}`;
  document.head.append(style);

  let generatorPromise;
  let busy = false;
  function addMessage(role, text, extraClass = '') {
    const item = document.createElement('article');
    item.className = `chat-message ${role} ${extraClass}`.trim();
    const avatar = document.createElement('span');
    avatar.className = 'message-avatar';
    avatar.textContent = role === 'assistant' ? '✦' : 'You';
    const body = document.createElement('div');
    const name = document.createElement('b');
    name.textContent = role === 'assistant' ? 'Inferno · SmolLM2' : 'You';
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    body.append(name, paragraph);
    item.append(avatar, body);
    log.append(item);
    log.scrollTop = log.scrollHeight;
    return paragraph;
  }
  function routeSimulation(text) {
    const q = text.toLowerCase();
    const select = document.querySelector('#sceneSelect');
    if (!select) return;
    if (/\b(add|spawn|put|send|drop|throw|insert)\b/.test(q) && /\bplanet\b/.test(q) && /black.?hole|horizon/.test(q)) {
      document.querySelector('#addPlanetButton')?.click();
      return;
    }
    let key = null;
    if (/\b(pi|circle|circumference)\b/.test(q)) key = 'pi';
    else if (/critical|nuclear reactor|chain reaction|fission/.test(q)) key = 'criticality';
    else if (/projectile|cannon|trajectory/.test(q)) key = 'projectile';
    else if (/airfoil|wing|lift|aerodynamic/.test(q)) key = 'airfoil';
    else if (/fusion|tokamak|plasma/.test(q)) key = 'fusion';
    else if (/pendulum|swing/.test(q)) key = 'pendulum';
    else if (/particle|atom|electron|quantum/.test(q)) key = 'particles';
    else if (/orbit|planet|solar|satellite|moon/.test(q)) key = 'orbital';
    else if (/black.?hole|singularity|accretion/.test(q)) key = 'blackhole';
    if (key && select.value !== key) {
      select.value = key;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  async function getGenerator() {
    if (!generatorPromise) {
      status.textContent = 'Loading browser AI… download is only needed once per browser.';
      generatorPromise = (async () => {
        const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
        const model = 'onnx-community/SmolLM2-360M-Instruct';
        const options = {
          dtype: 'q4',
          progress_callback: (progress) => {
            if (progress && progress.status === 'progress' && Number.isFinite(progress.progress)) {
              status.textContent = `Downloading small AI model… ${Math.round(progress.progress)}%`;
            } else if (progress && progress.status) {
              status.textContent = `Preparing browser AI… ${progress.status}`;
            }
          }
        };
        if (navigator.gpu) options.device = 'webgpu';
        try {
          return await pipeline('text-generation', model, options);
        } catch (gpuError) {
          if (!options.device) throw gpuError;
          status.textContent = 'WebGPU unavailable for this model; trying the slower CPU/WASM mode…';
          delete options.device;
          return await pipeline('text-generation', model, options);
        }
      })().catch(error => { generatorPromise = null; throw error; });
    }
    return generatorPromise;
  }
  async function answer(question, output) {
    const generator = await getGenerator();
    status.textContent = 'Thinking locally in your browser…';
    const prompt = `<|im_start|>system\nYou are Inferno, a concise and friendly physics tutor. Explain clearly in plain text. Be honest about uncertainty. For requests to build or change a simulation, explain what the playground model shows and its limitations. Do not claim this is a 50B model or a precise scientific simulator.<|im_end|>\n<|im_start|>user\n${question}<|im_end|>\n<|im_start|>assistant\n`;
    const result = await generator(prompt, {
      max_new_tokens: 180,
      do_sample: true,
      temperature: 0.65,
      top_p: 0.9,
      repetition_penalty: 1.08,
      return_full_text: false
    });
    const text = result?.[0]?.generated_text;
    if (typeof text !== 'string' || !text.trim()) throw new Error('The model returned an empty answer. Try a shorter prompt.');
    output.textContent = text.replace(/<\|im_end\|>|<\|im_start\|>assistant/g, '').trim();
    status.textContent = 'SmolLM2-360M · running locally in this browser';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (busy) return;
    const question = input.value.trim();
    if (!question) return;
    input.value = '';
    addMessage('user', question);
    routeSimulation(question);
    const pending = addMessage('assistant', 'Loading the small model… first run can take a minute.', 'pending');
    busy = true;
    const send = form.querySelector('button[type="submit"]');
    if (send) send.disabled = true;
    try {
      await answer(question, pending);
      pending.parentElement.parentElement.classList.remove('pending');
    } catch (error) {
      const message = error && error.message ? error.message : String(error);
      pending.textContent = `I couldn't load the browser model. Check your internet connection, then retry. Details: ${message}`;
      pending.parentElement.parentElement.classList.remove('pending');
      pending.parentElement.parentElement.classList.add('error');
      status.textContent = 'Model load failed · check connection and retry';
      console.error('Inferno browser model error:', error);
    } finally {
      busy = false;
      if (send) send.disabled = false;
      input.focus();
    }
  }, true);
})();

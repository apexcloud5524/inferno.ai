(() => {
  const status=document.querySelector('#modelStatus');
  let generatorPromise;
  async function getGenerator(){
    if(!generatorPromise){
      if(status)status.textContent='Downloading small model on first question…';
      generatorPromise=(async()=>{
        const {pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
        const options={dtype:'q4f16',progress_callback:p=>{if(!status)return;if(p?.status==='progress'&&Number.isFinite(p.progress))status.textContent=`Downloading model ${Math.round(p.progress)}%`;else if(p?.status)status.textContent=`Preparing AI: ${p.status}`}};
        if(navigator.gpu)options.device='webgpu';
        try{return await pipeline('text-generation','onnx-community/SmolLM2-360M-ONNX',options)}
        catch(error){if(!options.device)throw error;delete options.device;status.textContent='WebGPU failed; retrying CPU/WASM (slower)…';return pipeline('text-generation','onnx-community/SmolLM2-360M-ONNX',options)}
      })().catch(error=>{generatorPromise=null;throw error});
    }
    return generatorPromise;
  }
  async function generate(question){
    const model=await getGenerator();if(status)status.textContent='Thinking locally…';
    const prompt=`<|im_start|>system\nYou are Inferno, a concise friendly science tutor. Answer clearly in plain text. Be honest about uncertainty. Describe the playground as a simplified educational model, not an exact scientific simulator.<|im_end|>\n<|im_start|>user\n${question}<|im_end|>\n<|im_start|>assistant\n`;
    const result=await model(prompt,{max_new_tokens:160,do_sample:true,temperature:.65,top_p:.9,repetition_penalty:1.08,return_full_text:false});
    const generated=result?.[0]?.generated_text;
    const text=typeof generated==='string'?generated:Array.isArray(generated)?(generated.at(-1)?.content||generated.at(-1)?.text||''):'';
    if(!text.trim())throw new Error('Empty model reply');if(status)status.textContent='SmolLM2-360M · running in your browser';return text.replace(/<\|im_end\|>|<\|im_start\|>assistant/g,'').trim();
  }
  window.InfernoModel={generate};
})();

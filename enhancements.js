(() => {
  const canvas = document.getElementById('playground');
  const stage = document.querySelector('.stage-panel');
  const topbar = document.querySelector('.topbar');
  const controlsPanel = document.querySelector('.controls-panel');
  const mainGrid = document.querySelector('.main-grid');
  if (!canvas || !stage || !topbar || !controlsPanel || !mainGrid) return;

  const style = document.createElement('style');
  style.textContent = `
    .experiment-picker{display:flex;align-items:center;gap:8px;margin-left:20px}
    .experiment-picker label{font-size:11px;color:#8e8e98;white-space:nowrap}
    .experiment-picker select{max-width:210px;height:34px;padding:0 10px;border:1px solid #34343b;border-radius:7px;background:#151519;color:#eee;outline:none}
    .topbar-title-group{display:flex;align-items:center;min-width:0}
    .panel-tabs{display:flex;gap:6px;border-bottom:1px solid #29292f;margin:0 -16px 16px;padding:0 16px 12px}
    .panel-tab{background:transparent;color:#92929b;border:0;border-radius:6px;padding:7px 9px;font-size:11px}
    .panel-tab.active{background:#242429;color:#fff}
    .telemetry{border:1px solid #2d2d34;border-radius:9px;background:#151519;padding:12px;margin-top:18px}
    .telemetry h3,.learn-card h3{margin:0 0 10px;font-size:12px;color:#f1f1f4}
    .telemetry-row{display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-top:1px solid #27272d;font-size:11px}
    .telemetry-row span{color:#9999a3}.telemetry-row strong{color:#ffb15a;font-variant-numeric:tabular-nums;text-align:right}
    .telemetry-note,.learn-card p,.learn-card li{font-size:11px;line-height:1.55;color:#a6a6af}
    .telemetry-note{margin:9px 0 0}.learn-card{border:1px solid #2d2d34;border-radius:9px;background:#151519;padding:13px}
    .learn-card p{margin:8px 0}.learn-card ul{margin:8px 0;padding-left:17px}.learn-card li{margin:6px 0}
    .canvas-watermark{position:absolute;left:16px;bottom:82px;color:rgba(225,225,235,.35);font-size:9px;font-weight:800;letter-spacing:1.7px;pointer-events:none}
    .object-info{bottom:16px}
    @media(max-width:850px){.experiment-picker{margin-left:10px}.experiment-picker label{display:none}.experiment-picker select{max-width:145px}}
    @media(max-width:620px){.experiment-picker select{max-width:120px}.topbar-title-group{gap:6px}}
  `;
  document.head.appendChild(style);

  const titleGroup = document.createElement('div');
  titleGroup.className = 'topbar-title-group';
  const titleBlock = topbar.querySelector(':scope > div');
  titleBlock.parentNode.insertBefore(titleGroup, titleBlock);
  titleGroup.appendChild(titleBlock);
  const pickerWrap = document.createElement('div');
  pickerWrap.className = 'experiment-picker';
  pickerWrap.innerHTML = '<label for="experimentPicker">SIMULATION</label><select id="experimentPicker" aria-label="Choose a simulation"><option value="blackhole">Black hole accretion</option><option value="projectile">Projectile motion</option><option value="orbital">Orbital mechanics</option><option value="airfoil">Airfoil lift</option><option value="fusion">Fusion reactor</option><option value="pendulum">Double pendulum</option></select>';
  titleGroup.appendChild(pickerWrap);

  const tabBar = document.createElement('div');
  tabBar.className = 'panel-tabs';
  tabBar.innerHTML = '<button class="panel-tab active" data-panel="controls">Controls</button><button class="panel-tab" data-panel="learn">Learn / Slides</button>';
  controlsPanel.insertBefore(tabBar, controlsPanel.children[0]);
  const controlsContent = controlsPanel.querySelector('#controls');
  const telemetry = document.createElement('section');
  telemetry.className = 'telemetry';
  telemetry.innerHTML = '<h3>Black hole telemetry <span style="color:#777;font-weight:400">· idealized</span></h3><div class="telemetry-row"><span>Schwarzschild radius</span><strong id="schwarzschildValue">—</strong></div><div class="telemetry-row"><span>Photon sphere radius</span><strong id="photonValue">—</strong></div><div class="telemetry-row"><span>Orbital speed near photon sphere</span><strong id="orbitalSpeedValue">—</strong></div><p class="telemetry-note">Values use a non-rotating Schwarzschild model; spin is visualized separately and does not alter these estimates.</p>';
  controlsPanel.appendChild(telemetry);
  const learn = document.createElement('article');
  learn.className = 'learn-card';
  learn.hidden = true;
  learn.innerHTML = '<h3>Black holes: a quick guide</h3><p><strong>Event horizon:</strong> the boundary beyond which no signal can escape. For a non-rotating black hole its radius is the Schwarzschild radius.</p><p><strong>Gravitational lensing:</strong> spacetime bends the paths of light near a massive object. Light can pass behind the black hole and curve toward the observer, creating distorted or ring-like views.</p><p><strong>Mass and scale:</strong> for a non-rotating black hole, <em>Rₛ = 2GM/c²</em>. Each solar mass adds about 2.953 km to the horizon radius.</p><ul><li>The photon sphere is at 1.5 × Rₛ in the ideal Schwarzschild model.</li><li>The accretion disk is hot matter outside the horizon; it is not the horizon itself.</li><li>This playground is an educational illustration, not a general-relativity solver.</li></ul>';
  controlsPanel.appendChild(learn);
  const watermark = document.createElement('div');
  watermark.className = 'canvas-watermark';
  watermark.textContent = 'APEX PHYSICS · V1';
  stage.appendChild(watermark);

  const picker = pickerWrap.querySelector('select');
  let selected = 'blackhole';
  let overlayFrame = 0;
  let overlayActive = false;
  const ctx = canvas.getContext('2d');

  function submitPrompt(text) {
    const input = document.getElementById('promptInput');
    const form = document.getElementById('chatForm');
    if (!input || !form) return;
    input.value = text;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }
  picker.addEventListener('change', () => {
    selected = picker.value;
    overlayFrame = 0;
    overlayActive = selected === 'projectile' || selected === 'airfoil';
    const prompts = {blackhole:'black hole', projectile:'projectile motion', orbital:'orbital mechanics solar system', airfoil:'airfoil lift', fusion:'fusion reactor', pendulum:'double pendulum'};
    submitPrompt(prompts[selected]);
    telemetry.hidden = selected !== 'blackhole';
    learn.hidden = selected !== 'blackhole';
    if (selected === 'projectile') setTimeout(addProjectileControls, 0);
    if (selected === 'airfoil') setTimeout(addAirfoilControls, 0);
  });

  function setControl(label, key, value, min, max, step, unit) {
    if (controlsContent.querySelector(`[data-key="${key}"]`)) return;
    const row = document.createElement('div'); row.className='control';
    row.innerHTML=`<div class="control-top"><label>${label}</label><output>${value}${unit ? ' '+unit : ''}</output></div><input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${value}">`;
    const range=row.querySelector('input');
    const update=()=>{const pct=(Number(range.value)-min)/(max-min)*100;range.style.setProperty('--fill',pct+'%');row.querySelector('output').textContent=range.value+(unit?' '+unit:'');};
    range.addEventListener('input',update); update(); controlsContent.appendChild(row);
  }
  function addProjectileControls(){
    controlsContent.innerHTML='';
    setControl('Launch speed','launchSpeed',45,10,90,1,'m/s');
    setControl('Angle','launchAngle',45,10,80,1,'°');
    setControl('Gravity','projectileGravity',9.8,1,20,.1,'m/s²');
    setControl('Air resistance','drag',0,0,80,1,'%');
    telemetry.hidden=true;learn.hidden=true;
  }
  function addAirfoilControls(){
    controlsContent.innerHTML='';
    setControl('Angle of attack','angleAttack',8,-5,25,1,'°');
    setControl('Air speed','airSpeed',45,10,120,1,'m/s');
    setControl('Air density','airDensity',1.225,.5,2,.025,'kg/m³');
    setControl('Wing area','wingArea',12,2,40,1,'m²');
    telemetry.hidden=true;learn.hidden=true;
  }

  function updateTelemetry(){
    const mass=Number(document.querySelector('[data-key="mass"]')?.value || 10);
    const spin=Number(document.querySelector('[data-key="spin"]')?.value || 0);
    const rs=2.95325008*mass;
    document.getElementById('schwarzschildValue').textContent=rs.toFixed(2)+' km';
    document.getElementById('photonValue').textContent=(rs*1.5).toFixed(2)+' km';
    const speed=299792.458/Math.sqrt(3)*(1+Math.min(spin,10)*0.002);
    document.getElementById('orbitalSpeedValue').textContent=Math.round(speed).toLocaleString()+' km/s';
  }
  controlsPanel.addEventListener('input',updateTelemetry);
  document.querySelectorAll('.panel-tab').forEach(button=>button.addEventListener('click',()=>{
    const showLearn=button.dataset.panel==='learn';
    document.querySelectorAll('.panel-tab').forEach(tab=>tab.classList.toggle('active',tab===button));
    controlsContent.hidden=showLearn;telemetry.hidden=showLearn||selected!=='blackhole';learn.hidden=!showLearn||selected!=='blackhole';
    if(showLearn&&selected!=='blackhole'){learn.hidden=false;learn.innerHTML='<h3>Learn / Slides</h3><p>Choose Black hole accretion to view its teaching card. More concept cards can be added as each simulation is built.</p>';}
  }));
  updateTelemetry();

  function drawProjectile(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    ctx.fillStyle='#080a10';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='rgba(180,190,210,.13)';ctx.lineWidth=1;
    for(let x=0;x<w;x+=48){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
    for(let y=0;y<h;y+=48){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
    const v=Number(document.querySelector('[data-key="launchSpeed"]')?.value||45);
    const deg=Number(document.querySelector('[data-key="launchAngle"]')?.value||45);
    const gravity=Number(document.querySelector('[data-key="projectileGravity"]')?.value||9.8);
    const angle=deg*Math.PI/180, flight=2*v*Math.sin(angle)/gravity;
    const range=v*Math.cos(angle)*flight, scale=Math.min((w-100)/Math.max(range,1),(h-100)/(v*v*Math.sin(angle)**2/(2*gravity)));
    const ox=48,oy=h-48;
    ctx.strokeStyle='rgba(255,131,75,.7)';ctx.lineWidth=2;ctx.beginPath();
    for(let i=0;i<=100;i++){const t=flight*i/100,x=ox+v*Math.cos(angle)*t*scale,y=oy-(v*Math.sin(angle)*t-.5*gravity*t*t)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();
    const t=(overlayFrame%240)/240*flight,x=ox+v*Math.cos(angle)*t*scale,y=oy-(v*Math.sin(angle)*t-.5*gravity*t*t)*scale;
    ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fillStyle='#ffb15a';ctx.shadowBlur=18;ctx.shadowColor='#ff6b39';ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle='#b9bac5';ctx.font='12px system-ui';ctx.fillText(`Range ≈ ${range.toFixed(1)} m`,ox,24);overlayFrame++;
  }
  function drawAirfoil(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    ctx.fillStyle='#080a10';ctx.fillRect(0,0,w,h);
    const angle=Number(document.querySelector('[data-key="angleAttack"]')?.value||8),speed=Number(document.querySelector('[data-key="airSpeed"]')?.value||45),density=Number(document.querySelector('[data-key="airDensity"]')?.value||1.225),area=Number(document.querySelector('[data-key="wingArea"]')?.value||12);
    const cx=w*.52,cy=h*.52,tilt=Math.atan(angle/35),lift=.5*density*speed*speed*area*(.08+Math.max(-5,angle)*.012);
    ctx.save();ctx.translate(cx,cy);ctx.rotate(-tilt);
    for(let i=-5;i<=5;i++){const y=i*25;ctx.beginPath();ctx.moveTo(-w*.43,y);ctx.bezierCurveTo(-w*.2,y-18,w*.1,y-18,w*.43,y);ctx.strokeStyle=`rgba(92,174,255,${.18+Math.min(speed/180,.35)})`;ctx.lineWidth=1.3;ctx.stroke();ctx.beginPath();ctx.moveTo(-w*.43,y+8);ctx.bezierCurveTo(-w*.2,y+26,w*.1,y+26,w*.43,y+8);ctx.strokeStyle='rgba(92,174,255,.16)';ctx.stroke()}
    ctx.beginPath();ctx.moveTo(-90,0);ctx.quadraticCurveTo(10,-22,105,-2);ctx.quadraticCurveTo(22,9,-90,0);ctx.closePath();ctx.fillStyle='#ff9a55';ctx.shadowBlur=24;ctx.shadowColor='#ff673f';ctx.fill();ctx.restore();ctx.shadowBlur=0;
    ctx.strokeStyle='#ffb15a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx+130,cy);ctx.lineTo(cx+130,cy-70);ctx.stroke();ctx.fillStyle='#ffb15a';ctx.font='12px system-ui';ctx.fillText(`Lift estimate: ${Math.round(lift).toLocaleString()} N`,18,24);overlayFrame++;
  }
  function drawOverlay(){
    if(overlayActive){if(selected==='projectile')drawProjectile();else if(selected==='airfoil')drawAirfoil();}
    requestAnimationFrame(drawOverlay);
  }
  requestAnimationFrame(drawOverlay);
})();

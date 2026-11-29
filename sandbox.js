(() => {
  const stage = document.querySelector('.stage-panel');
  const originalCanvas = document.querySelector('#playground');
  const select = document.querySelector('#sceneSelect');
  const controls = document.querySelector('#controls');
  const title = document.querySelector('#experimentTitle');
  const objectName = document.querySelector('#objectName');
  const description = document.querySelector('#objectDescription');
  if (!stage || !originalCanvas || !select || !controls) return;

  const styles = document.createElement('style');
  styles.textContent = `
    .sandbox-canvas{position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none;cursor:crosshair}
    .sandbox-toolbar{position:absolute;z-index:2;top:56px;left:14px;right:14px;display:none;gap:6px;flex-wrap:wrap;align-items:center;padding:8px;background:rgba(12,12,16,.88);border:1px solid #383840;border-radius:9px;backdrop-filter:blur(8px)}
    .sandbox-toolbar button{border:1px solid #383840;background:#19191e;color:#ddd;border-radius:6px;padding:6px 9px;font-size:10px}
    .sandbox-toolbar button.active{border-color:#ff8a50;color:#ffc18f;background:#2a1b15}
    .sandbox-hint{position:absolute;z-index:1;right:15px;bottom:15px;display:none;max-width:230px;padding:8px 10px;background:#0b0b0dd9;border:1px solid #34343b;border-radius:7px;color:#aaa;font-size:9px;pointer-events:none}
    .sandbox-panel{display:none}.sandbox-panel .control{margin-bottom:13px}
    .sandbox-panel .sandbox-note{font-size:9px;line-height:1.5;color:#9898a2;margin-top:12px}
    .sandbox-panel .sandbox-actions{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 14px}
    .sandbox-panel .sandbox-actions button{border:1px solid #383840;background:#19191e;color:#eee;border-radius:6px;padding:7px 8px;font-size:10px}
    .sandbox-panel .sandbox-actions button:hover,.sandbox-toolbar button:hover{border-color:#777}
    .sandbox-panel .sandbox-actions .boom{border-color:#79392e;color:#ffad8a}
    @media(max-width:640px){.sandbox-toolbar{top:43px;left:8px;right:8px;padding:5px;gap:4px}.sandbox-toolbar button{padding:5px 6px;font-size:9px}.sandbox-hint{bottom:8px;right:8px}}
  `;
  document.head.append(styles);

  const canvas = document.createElement('canvas');
  canvas.className = 'sandbox-canvas';
  canvas.setAttribute('aria-label', 'Interactive gravity sandbox. Click to add, drag to move objects.');
  stage.append(canvas);
  const ctx = canvas.getContext('2d');
  const toolbar = document.createElement('div');
  toolbar.className = 'sandbox-toolbar';
  toolbar.innerHTML = '<button data-tool="planet" class="active">＋ Planet</button><button data-tool="star">＋ Star</button><button data-tool="asteroid">＋ Asteroid</button><button data-tool="reactor">＋ Reactor</button><button data-action="boom">Trigger visual event</button>';
  stage.append(toolbar);
  const hint = document.createElement('div');
  hint.className = 'sandbox-hint';
  hint.textContent = 'Click empty space to add the selected body. Drag a body to move it; release to sling it. Bodies attract and collide. Toy model—not a real astrophysics or reactor simulator.';
  stage.append(hint);

  const selectOption = [...select.options].find(option => option.value === 'sandbox');
  if (!selectOption) select.add(new Option('Physics sandbox', 'sandbox'));
  let navButton = document.querySelector('.history-item[data-scene="sandbox"]');
  if (!navButton) {
    navButton = document.createElement('button');
    navButton.className = 'history-item'; navButton.dataset.scene = 'sandbox';
    navButton.innerHTML = '<span>✣</span> Physics sandbox';
    document.querySelector('.history')?.append(navButton);
  }

  const sandboxPanel = document.createElement('section');
  sandboxPanel.className = 'sandbox-panel';
  sandboxPanel.innerHTML = '<div class="controls-heading"><div><p class="eyebrow">INTERACTIVE MODE</p><h2>Sandbox tools</h2></div></div><div class="sandbox-actions"><button data-add="planet">＋ Planet</button><button data-add="star">＋ Star</button><button data-add="asteroid">＋ Asteroid</button><button data-add="reactor">＋ Reactor</button><button class="boom" data-action="boom">Visual event</button><button data-action="clear">Clear</button></div><div class="sandbox-sliders"></div><p class="sandbox-note">Drag bodies to move them; release to give them a fling. Click the canvas to place the selected body. Gravity, collisions, capture, and visual energy events are simplified educational effects—not predictions or engineering simulations.</p>';
  controls.append(sandboxPanel);
  const sliders = sandboxPanel.querySelector('.sandbox-sliders');
  const settings = { gravity: 1, time: 1, bounce: 45 };
  function addSlider(label, key, min, max, step, unit) {
    const row = document.createElement('div'); row.className = 'control';
    row.innerHTML = `<div class="control-top"><label>${label}</label><output></output></div><input type="range" min="${min}" max="${max}" step="${step}" value="${settings[key]}" style="--fill:50%">`;
    const input = row.querySelector('input'), output = row.querySelector('output');
    const update = () => { settings[key] = Number(input.value); output.textContent = `${input.value}${unit}`; input.style.setProperty('--fill', `${(settings[key]-min)/(max-min)*100}%`); };
    input.addEventListener('input', update); update(); sliders.append(row);
  }
  addSlider('Gravity strength', 'gravity', .2, 2.5, .05, '×');
  addSlider('Simulation speed', 'time', .2, 2.5, .05, '×');
  addSlider('Bounce', 'bounce', 0, 100, 1, '%');

  let width = 1, height = 1, dpr = 1, active = false, paused = false, tool = 'planet';
  let bodies = [], effects = [], stars = [], drag = null, last = 0, elapsed = 0;
  const colors = { planet: '#55b9ff', star: '#ffcb70', asteroid: '#b5a18e', reactor: '#62e6c1' };
  const massFor = { planet: 10, star: 3000, asteroid: 2, reactor: 35 };
  const radiusFor = { planet: 10, star: 22, asteroid: 6, reactor: 13 };

  function resize() {
    const rect = stage.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({length: 100}, (_, i) => ({x: (i * 157.3) % width, y: (i * i * 19.7) % height, r: i % 9 === 0 ? 1.3 : .7}));
  }
  function body(type, x, y, vx = 0, vy = 0, fixed = false) {
    return { type, x, y, vx, vy, mass: massFor[type], radius: radiusFor[type], fixed, trail: [], angle: Math.random() * 6.28, alive: true };
  }
  function seed() {
    bodies = []; effects = []; elapsed = 0;
    const cx = width * .5, cy = height * .53, sun = body('star', cx, cy, 0, 0, true);
    bodies.push(sun);
    [[.23, '#55b9ff'], [.36, '#d78fff']].forEach(([fraction, color], i) => {
      const r = Math.min(width, height) * fraction, v = Math.sqrt(1000 * sun.mass / Math.max(r, 40));
      const p = body('planet', cx + r, cy, 0, v * .72);
      p.color = color; p.radius = i ? 8 : 10; p.mass = i ? 7 : 12; bodies.push(p);
    });
    updateReadout('A star and two planets are ready. Add bodies, then drag orbits around.');
  }
  function updateReadout(text) {
    if (title) title.textContent = 'Interactive physics sandbox';
    if (objectName) objectName.textContent = 'Gravity sandbox';
    if (description) description.textContent = text;
  }
  function add(type, x, y) {
    const cx = width * .5, cy = height * .53;
    const px = Number.isFinite(x) ? x : cx + (Math.random() - .5) * width * .5;
    const py = Number.isFinite(y) ? y : cy + (Math.random() - .5) * height * .5;
    const source = bodies.find(b => b.type === 'star' || b.type === 'reactor');
    let vx = 0, vy = 0;
    if (source && type === 'planet') {
      const dx = px-source.x, dy=py-source.y, r=Math.max(24, Math.hypot(dx,dy));
      const speed = Math.sqrt(1000 * source.mass / r) * .68;
      vx = -dy/r*speed; vy = dx/r*speed;
    }
    const item = body(type, px, py, vx, vy, type === 'star');
    bodies.push(item);
    updateReadout(`${type[0].toUpperCase()+type.slice(1)} added. Drag it to change its position and velocity.`);
    return item;
  }
  function visualEvent(x = width*.5, y = height*.53, label = 'ENERGY RELEASE · VISUAL DEMO') {
    effects.push({x,y,r:2,life:1, label, bits:Array.from({length:45},()=>({a:Math.random()*Math.PI*2,s:40+Math.random()*230}))});
    updateReadout('Visual energy event triggered. This is an artistic effect, not a real reactor model.');
  }
  function activate() {
    if (active) return;
    active = true; paused = false;
    originalCanvas.style.display = 'none'; canvas.style.display = 'block'; toolbar.style.display = 'flex'; hint.style.display = 'block'; sandboxPanel.style.display = 'block';
    document.querySelector('#controls')?.setAttribute('hidden','');
    document.querySelector('#telemetry')?.setAttribute('hidden','');
    document.querySelector('#addPlanetButton')?.setAttribute('hidden','');
    document.querySelector('#randomizeButton')?.setAttribute('hidden','');
    document.querySelectorAll('.history-item').forEach(button => button.classList.toggle('active', button.dataset.scene === 'sandbox'));
    select.value = 'sandbox'; resize(); seed();
  }
  function deactivate() {
    if (!active) return;
    active = false; canvas.style.display='none'; originalCanvas.style.display='block'; toolbar.style.display='none'; hint.style.display='none'; sandboxPanel.style.display='none';
    document.querySelector('#controls')?.removeAttribute('hidden');
    document.querySelector('#addPlanetButton')?.removeAttribute('hidden');
    document.querySelector('#randomizeButton')?.removeAttribute('hidden');
    paused = false;
  }
  function toggleSandbox(event) {
    if (select.value === 'sandbox') { event.preventDefault(); event.stopImmediatePropagation(); activate(); }
    else deactivate();
  }
  select.addEventListener('change', toggleSandbox, true);
  navButton.addEventListener('click', event => { event.preventDefault(); select.value='sandbox'; activate(); });
  document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => {
    if (/sandbox|play with|add a planet anywhere/i.test(button.dataset.prompt || '')) { select.value='sandbox'; activate(); }
  }, true));
  toolbar.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.dataset.tool) { tool=button.dataset.tool; toolbar.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b===button)); }
    if (button.dataset.action === 'boom') visualEvent();
  });
  sandboxPanel.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.dataset.add) { tool=button.dataset.add; toolbar.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool)); add(tool); }
    if (button.dataset.action === 'boom') visualEvent();
    if (button.dataset.action === 'clear') { bodies=[]; effects=[]; updateReadout('Scene cleared. Choose an object and click the canvas to place it.'); }
  });
  function point(event) { const rect=canvas.getBoundingClientRect(); return {x:event.clientX-rect.left,y:event.clientY-rect.top}; }
  canvas.addEventListener('pointerdown', event => {
    if (!active) return;
    const p=point(event); let hit=null;
    for (let i=bodies.length-1;i>=0;i--) if(Math.hypot(bodies[i].x-p.x,bodies[i].y-p.y)<bodies[i].radius+8){hit=bodies[i];break;}
    if(hit){drag={body:hit,lastX:p.x,lastY:p.y,lastTime:performance.now()};canvas.setPointerCapture(event.pointerId);}
    else add(tool,p.x,p.y);
  });
  canvas.addEventListener('pointermove', event => {
    if(!drag)return;const p=point(event),now=performance.now(),dt=Math.max(.01,(now-drag.lastTime)/1000);
    drag.body.x=p.x;drag.body.y=p.y;drag.body.vx=(p.x-drag.lastX)/dt*.25;drag.body.vy=(p.y-drag.lastY)/dt*.25;
    drag.lastX=p.x;drag.lastY=p.y;drag.lastTime=now;drag.body.trail=[];
  });
  canvas.addEventListener('pointerup',()=>{drag=null});canvas.addEventListener('pointercancel',()=>{drag=null});
  document.querySelector('#resetButton')?.addEventListener('click', event => { if(!active)return; event.stopImmediatePropagation(); seed(); }, true);
  document.querySelector('#pauseButton')?.addEventListener('click', event => { if(!active)return; event.stopImmediatePropagation(); paused=!paused; event.currentTarget.textContent=paused?'▶':'Ⅱ'; document.querySelector('#runState').textContent=paused?'PAUSED':'LIVE'; }, true);
  document.querySelector('#fullscreenButton')?.addEventListener('click',()=>setTimeout(resize,100),true);
  window.addEventListener('resize',()=>{resize();if(active&&!bodies.length)seed()});

  function integrate(dt) {
    const movable=bodies.filter(b=>b.alive&&!b.fixed);
    for(const a of movable){let ax=0,ay=0;for(const b of bodies){if(!b.alive||a===b)continue;const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy+180;const accel=1000*settings.gravity*b.mass/d2;ax+=dx*accel;ay+=dy*accel;}const limit=500;const mag=Math.hypot(ax,ay);if(mag>limit){ax=ax/mag*limit;ay=ay/mag*limit;}a.vx+=ax*dt;a.vy+=ay*dt;a.x+=a.vx*dt*settings.time;a.y+=a.vy*dt*settings.time;a.angle+=dt*settings.time;a.trail.push([a.x,a.y]);if(a.trail.length>70)a.trail.shift();if(a.x<-100||a.x>width+100||a.y<-100||a.y>height+100)a.alive=false;}
    for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){const a=bodies[i],b=bodies[j];if(!a.alive||!b.alive)continue;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,min=a.radius+b.radius;if(d>=min)continue;
      if((a.type==='star'&&b.type!=='star')||(b.type==='star'&&a.type!=='star')){const victim=a.type==='star'?b:a;victim.alive=false;visualEvent(victim.x,victim.y,'BODY CAPTURED');updateReadout(`${victim.type} collided with the star and was absorbed in this simplified model.`);continue;}
      if(a.type==='reactor'||b.type==='reactor'){const target=a.type==='reactor'?a:b;visualEvent(target.x,target.y,'REACTOR DEMO · VISUAL EFFECT');target.alive=false;continue;}
      const overlap=(min-d)/2;a.x-=dx/d*overlap;a.y-=dy/d*overlap;b.x+=dx/d*overlap;b.y+=dy/d*overlap;const impulse=(a.vx-b.vx)*dx/d+(a.vy-b.vy)*dy/d;if(impulse>0){const bounce=settings.bounce/100;a.vx-=impulse*(1+bounce)*dx/d*.5;a.vy-=impulse*(1+bounce)*dy/d*.5;b.vx+=impulse*(1+bounce)*dx/d*.5;b.vy+=impulse*(1+bounce)*dy/d*.5;}
    }
    bodies=bodies.filter(b=>b.alive);
  }
  function drawBody(b){const palette=b.color||colors[b.type];if(b.trail.length>1){ctx.beginPath();ctx.moveTo(...b.trail[0]);for(let i=1;i<b.trail.length;i++)ctx.lineTo(...b.trail[i]);ctx.strokeStyle=b.type==='planet'?'rgba(85,185,255,.28)':'rgba(220,220,230,.16)';ctx.lineWidth=1;ctx.stroke();}
    ctx.save();ctx.translate(b.x,b.y);if(b.type==='reactor'){ctx.strokeStyle='rgba(98,230,193,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,b.radius*1.65,b.radius*.65,b.angle,0,Math.PI*2);ctx.stroke();}
    const g=ctx.createRadialGradient(-b.radius*.35,-b.radius*.35,1,0,0,b.radius*1.5);g.addColorStop(0,'#fff');g.addColorStop(.24,palette);g.addColorStop(1,'#111827');ctx.beginPath();ctx.arc(0,0,b.radius,0,Math.PI*2);ctx.fillStyle=g;ctx.shadowColor=palette;ctx.shadowBlur=b.type==='star'?26:14;ctx.fill();ctx.shadowBlur=0;ctx.restore();}
  function draw(now){requestAnimationFrame(draw);if(!active)return;const dt=Math.min(.025,Math.max(.001,(now-last)/1000||1/60));last=now;if(!paused)integrate(dt);
    ctx.fillStyle='#07080d';ctx.fillRect(0,0,width,height);ctx.fillStyle='rgba(210,220,255,.45)';for(const s of stars)ctx.fillRect(s.x,s.y,s.r,s.r);
    for(const b of bodies)drawBody(b);
    effects=effects.filter(e=>e.life>0);for(const e of effects){if(!paused){e.life-=dt*.7;e.r+=dt*170;}ctx.beginPath();ctx.arc(e.x,e.y,e.r,0,Math.PI*2);ctx.strokeStyle=`rgba(255,${Math.floor(150+80*e.life)},85,${Math.max(0,e.life)})`;ctx.lineWidth=5*e.life+1;ctx.shadowColor='#ff6a3d';ctx.shadowBlur=25;ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle=`rgba(255,210,155,${Math.max(0,e.life)})`;ctx.font='bold 11px system-ui';ctx.fillText(e.label,e.x+12,e.y-12);for(const bit of e.bits){const dist=(1-e.life)*bit.s;ctx.fillStyle=`rgba(255,${130+Math.floor(Math.random()*90)},85,${Math.max(0,e.life)})`;ctx.fillRect(e.x+Math.cos(bit.a)*dist,e.y+Math.sin(bit.a)*dist,2.5,2.5);}}
  }
  resize();requestAnimationFrame(draw);
  window.infernoSandbox={open:()=>{select.value='sandbox';activate()},add:(type='planet',x,y)=>{if(!active)activate();return add(type,x,y)},visualEvent};
})();

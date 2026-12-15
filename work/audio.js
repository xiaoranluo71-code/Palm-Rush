// LATE TIDE • original score and sound effects, synthesized locally.
function createAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx, master, road, music, pads, echo, noise, motor, intake, air, slip, turbo, surf, sandRush;
  let warm, bass, bell, reed, muted = false, radio = true, paused = false;
  let speed0 = 0, gear = 0, hitAt = -1, step = 0, next = 0;
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const tick = 60 / 104 / 4;
  function gain(dest, value = 1) {
    const g = ctx.createGain();
    g.gain.value = value; g.connect(dest); return g;
  }
  function filter(dest, type, hz, q) {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = hz; f.Q.value = q; f.connect(dest); return f;
  }
  function wave(partials) {
    return ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
  }
  function osc(dest, type, freq) {
    const o = ctx.createOscillator();
    if (typeof type === 'string') o.type = type;
    else o.setPeriodicWave(type);
    o.frequency.value = freq; o.connect(dest); return o;
  }
  function wind(dest, freq, q, offset) {
    const amp = gain(dest, 0), f = filter(amp, 'bandpass', freq, q);
    const s = ctx.createBufferSource();
    s.buffer = noise; s.loop = true; s.connect(f); s.start(0, offset);
    return {amp:amp.gain, freq:f.frequency};
  }
  function fade(param, value, tau = .04) {
    param.setTargetAtTime(value, ctx.currentTime, tau);
  }
  function mix() {
    if (!ctx) return;
    fade(master.gain, muted ? 0 : .68, .02);
    fade(road.gain, paused ? 0 : .86, .035);
    fade(music.gain, radio && !paused ? .69 : 0, .065);
  }
  function unlock() {
    if (!AC) return;
    if (!ctx) {
      try { ctx = new AC(); } catch (_) { return; }
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -9; comp.knee.value = 8; comp.ratio.value = 5; comp.release.value = .21;
      comp.connect(ctx.destination);
      master = gain(comp,0); road = gain(master,0); music = gain(master,0);
      pads = gain(music);
      // Short, dark dotted-eighth echo sits behind the melody.
      echo = ctx.createDelay(1); echo.delayTime.value = 3 * tick;
      const tail = filter(gain(music,.32),'lowpass',2850,.58);
      echo.connect(tail); tail.connect(gain(echo,.29));
      warm = wave([0,1,.32,.15,.09,.08,.04,.025]);
      bass = wave([0,1,.29,.14,.04,.023]);
      bell = wave([0,1,.1,.37,0,.075,0,.045]);
      reed = wave([0,1,.47,.11,.17,.03,.025,.06]);
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const a = noise.getChannelData(0);
      let seed = 23873;
      for (let i=0; i<a.length; i++) {
        seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
        a[i] = seed / 2147483648 - 1;
      }
      const exhaust = wave([0,.78,.56,.18,.82,.14,.16,.1,.3,.07,.08,.04,.1]);
      motor = [1,1.013].map(r => {
        const g = gain(road,0), low = filter(g,'lowpass',420,.6);
        const o = osc(low,exhaust,32*r); o.start();
        return {amp:g.gain, freq:o.frequency, tone:low.frequency, r};
      });
      intake = wind(road,115,1.3,0);
      air = wind(road,700,.52,.6);
      slip = wind(road,1760,5.5,1.3);
      turbo = wind(road,880,.68,2.1);
      surf=wind(road,650,.49,.51);sandRush=wind(road,190,.61,1.82);
      next = ctx.currentTime + .06;
      mix();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) ctx.suspend().catch(()=>{});
        else ctx.resume().catch(()=>{});
      });
    }
    if (ctx.state !== 'running') ctx.resume().catch(()=>{});
  }

  // Exponentially decaying one-shot with a ramp at either end.
  function env(dest,t,v,d,attack) {
    const g = gain(dest,0);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(v,t+attack);
    g.gain.exponentialRampToValueAtTime(.0001,t+d);
    g.gain.linearRampToValueAtTime(0,t+d+.012);
    return g;
  }
  function tone(dest,t,type,f,v,d,attack=.008,end=f,send=0,pan=0) {
    const g = env(dest,t,v,d,attack);
    if (send) g.connect(gain(echo,send));
    let out = g;
    if (pan && ctx.createStereoPanner) {
      out = ctx.createStereoPanner(); out.pan.value = pan; out.connect(g);
    }
    const o = osc(out,type,f);
    if (end !== f) {
      o.frequency.setValueAtTime(f,t);
      o.frequency.exponentialRampToValueAtTime(end,t+Math.min(.12,d*.65));
    }
    o.start(t); o.stop(t+d+.015);
  }
  function hiss(dest,t,f,v,d,sharp=1) {
    const s = ctx.createBufferSource(); s.buffer = noise;
    s.connect(filter(env(dest,t,v,d,.003),'bandpass',f,sharp));
    s.start(t,t%2); s.stop(t+d+.015);
  }
  // Bass note followed by close upper voicings. The second eight bars lift to A major.
  const progression = [
    [38,57,61,64,66],[40,56,59,62,66],[42,57,61,64,68],[37,56,59,64,68],
    [35,54,57,61,62],[37,56,59,64,68],[38,57,61,64,66],[40,57,59,62,66],
    [33,56,59,61,64],[32,56,59,64,66],[42,57,61,64,68],[38,57,61,64,66],
    [35,54,57,61,62],[37,56,59,64,68],[38,57,61,64,66],[40,56,59,62,66]
  ];
  // Phrase entries are sixteenth position, pitch and ring time in ticks.
  const hooks = [
    [[2,73,7],[8,76,4],[11,73,6],[14,69,7]], [[6,71,6],[10,68,6],[14,66,9]],
    [[6,69,5],[9,73,10]], [[7,71,4],[10,68,6],[13,64,7]],
    [[2,66,7],[7,69,5],[11,73,8]], [[3,71,6],[7,68,4],[10,64,6]],
    [[0,66,8],[6,69,5],[10,73,8]], [[2,71,7],[9,68,5],[12,71,4],[14,73,5]],
    [[0,76,10],[7,73,5],[10,71,5],[14,69,7]], [[6,68,6],[10,71,7]],
    [[0,73,7],[6,76,7],[12,80,7]], [[2,78,9],[9,76,7],[14,73,7]],
    [[3,71,5],[7,69,6],[11,66,7]], [[4,68,6],[8,71,6],[12,73,6]],
    [[2,69,9],[9,66,6],[13,64,7]], [[5,68,6],[9,71,7]]
  ];
  function sequence(k,t) {
    const bar = (k>>4)%32, i = bar%16, s = k%16, c = progression[i];
    const light = bar >= 24 && bar < 28;
    if (!s) {
      for (let n=1; n<=4; n++) {
        const f = hz(c[n]);
        tone(pads,t,warm,f,.049,5.8,.21,f,0,-.55);
        tone(pads,t,warm,f*1.004,.041,5.1,.29,f*1.004,0,.55);
      }
    }
    if (s%4===0 && !light) {
      tone(music,t,'sine',146,.42,.46,.003,48);
      hiss(music,t,3200,.051,.052);
      pads.gain.setValueAtTime(1,t);
      pads.gain.linearRampToValueAtTime(.5,t+.012);
      pads.gain.linearRampToValueAtTime(1,t+.265);
    }
    if (s%8===4 && !light) {
      hiss(music,t,2200,.28,.32,.65);
      hiss(music,t+.022,1600,.17,.42,.7);
      tone(music,t,'triangle',224,.132,.24,.003,155);
    }
    if (s%4===2 || (bar%4===3 && s===15)) hiss(music,t,8800,.082,s===14?.24:.13,.87);
    if (s===0 || (!light && [3,6,8,10,14].includes(s))) {
      const f = hz(c[0] + (s===3||s===10 ? 12 : 0));
      tone(music,t+.01,bass,f,s===3||s===10?.105:.217,light?1.9:.47,.018);
    }
    if (s%4===2 || (bar>=16 && s%4===0)) {
      const n = [1,3,2,4,1,3,4,2][s>>1];
      const f = hz(c[n]+12);
      tone(music,t,bell,f,.048,.73,.013,f,.57,s%4?.33:-.33);
    }
    if (bar<16 || bar>=28) for (const [at,n,len] of hooks[i]) {
      if (s!==at) continue;
      const f = hz(n);
      tone(music,t,reed,f*.976,.092,len*tick,.038,f,.82);
      tone(music,t,warm,f*1.005,.056,len*tick,.048);
    }
  }
  function cue(name) {
    if (!ctx || muted) return;
    const t = ctx.currentTime+.009;
    if (name==='crash') {
      if (t-hitAt<.29) return;
      hitAt = t;
      tone(road,t,'triangle',130,.41,.35,.004,39);
      hiss(road,t,530,.8,.44,.55); hiss(road,t+.034,3400,.23,.24);
    } else if (name==='boost') {
      hiss(road,t,1660,.35,.89,.5);
      tone(road,t,warm,78,.099,.44,.03,360);
    } else {
      const notes = {gate:[76,81,85],pickup:[85,88],win:[69,73,76,80,81,85,88],fail:[66,64,61,54],select:[81],start:[64,69,73,76]}[name];
      if (!notes) return;
      const slow = name==='win'||name==='fail';
      notes.forEach((n,i) => {
        const at = t+i*(slow?.122:.063);
        tone(master,at,bell,hz(n),.154,slow?1.08:.47);
        if (slow) tone(master,at,warm,hz(n-12),.108,1.3,.023);
      });
    }
  }
  function update(dt,speed,steer,drift,boost,isPaused,x=0,edge=80) {
    if (paused!==!!isPaused) { paused=!!isPaused; mix(); }
    if (!ctx || paused || ctx.state!=='running') return;
    const v = Math.min(70,Math.abs(speed)), u = v/65;
    const push = Math.min(1,Math.max(0,(v-speed0)/Math.max(dt,.001)/9));
    speed0 = v;
    while (gear<4 && v>(gear+1)*13) gear++;
    while (gear>0 && v<gear*13-3) gear--;
    const rpm = 30 + Math.min(v,13)*2.23 + (v-gear*13)*1.85 + gear*5 + push*6 + (boost?11:0);
    for (const m of motor) {
      fade(m.freq,rpm*m.r,.084);
      fade(m.amp,.029+u*.04+push*.033,.082);
      fade(m.tone,290+push*545+u*530,.09);
    }
    fade(intake.amp,.12+.24*u+.22*push,.095); fade(intake.freq,rpm*3,.084);
    fade(air.amp,u*u*.112,.16);
    let surfMix=Math.min(1,Math.max(0,(x-5)/64)),wet=x>edge-.45,onSand=x>17
    let breaker=.48+.35*Math.sin(ctx.currentTime*1.24)+.14*Math.sin(ctx.currentTime*.38)
    fade(surf.amp,surfMix*(.042+.11*breaker),.15);fade(surf.freq,430+440*breaker,.22)
    fade(sandRush.amp,onSand?Math.min(.33,u*(wet?1.54:.44))*(drift?1.47:1):0,.1)
    fade(sandRush.freq,wet?1890:178+u*260,.084)
    fade(slip.amp,drift&&!onSand?Math.min(.46,v*.022)*(.7+Math.abs(steer)*.3):0,.049);
    fade(slip.freq,1380+v*12+Math.sin(ctx.currentTime*18)*115,.026);
    fade(turbo.amp,boost?.24:0,.075); fade(turbo.freq,620+u*1350,.14);
    const now = ctx.currentTime;
    if (next<now) next=now+.014;
    while (next<now+.25) {
      if (!muted && radio) sequence(step,next);
      next += tick;
      step = (step+1)%512;
    }
  }
  return {unlock,update,cue,setMuted(v){muted=!!v;mix();},setRadio(v){radio=!!v;mix();}};
}

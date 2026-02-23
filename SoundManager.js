import * as Tone from 'tone';

export class SoundManager {
  constructor() {
    this.initialized = false;
    this.synths = {};
    this.currentRealmBlend = 0;
  }
  
  async init() {
    if (this.initialized) return;
    await Tone.start();
    
    // Reverb — heavy, cathedral-like
    this.reverb = new Tone.Reverb({ decay: 6, wet: 0.55 }).toDestination();
    
    // Low-pass filter for drone — sweeps during realm shifts
    this.droneFilter = new Tone.Filter({
      type: 'lowpass',
      frequency: 200,
      rolloff: -24,
      Q: 2
    }).toDestination();
    
    // Subtle chorus for memory realm warmth
    this.droneChorus = new Tone.Chorus({
      frequency: 0.3,
      delayTime: 8,
      depth: 0.5,
      wet: 0
    }).connect(this.droneFilter);
    
    // Shoot — clean sine ping
    this.synths.shoot = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 0.06, sustain: 0, release: 0.04 },
      volume: -16
    }).toDestination();
    
    // Hit — metallic resonance
    this.synths.hit = new Tone.MetalSynth({
      frequency: 350,
      envelope: { attack: 0.001, decay: 0.12, release: 0.08 },
      harmonicity: 5.1,
      modulationIndex: 12,
      resonance: 2500,
      octaves: 1.5,
      volume: -22
    }).connect(this.reverb);
    
    // Vanquish — descending ethereal sweep
    this.synths.vanquish = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.4, sustain: 0, release: 0.3 },
      volume: -18
    }).connect(this.reverb);
    
    // Damage — bass thud
    this.synths.damage = new Tone.MembraneSynth({
      pitchDecay: 0.04,
      octaves: 3,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.15 },
      volume: -10
    }).toDestination();
    
    // Combo chime
    this.synths.combo = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.12, sustain: 0, release: 0.08 },
      volume: -20
    }).connect(this.reverb);

    // UI Click — short percussive wood-like click
    this.synths.uiClick = new Tone.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 2,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 },
      volume: -18
    }).toDestination();

    // Shutter — clicky noise burst
    this.synths.shutter = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.05, sustain: 0 },
      volume: -8
    }).toDestination();

    // Lure — spiritual bell/chime
    this.synths.lure = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.1, decay: 0.8, sustain: 0.2, release: 2.0 },
      volume: -12
    }).connect(this.reverb);

    // EMF — click/beep
    this.synths.emf = new Tone.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.01, sustain: 0 },
      volume: -24
    }).toDestination();
    
    // Reality shift — deep warping sweep with tremolo
    this.synths.shift = new Tone.Synth({
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 1.0, decay: 2.0, sustain: 0.3, release: 2.0 },
      volume: -18
    }).connect(this.reverb);
    
    // Fragment discovery — bell-like layered tone
    this.synths.fragment = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.05, decay: 1.2, sustain: 0, release: 0.8 },
      volume: -14
    }).connect(this.reverb);
    
    // Secondary fragment synth for harmony
    this.synths.fragmentHarmony = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.1, decay: 1.5, sustain: 0, release: 1.0 },
      volume: -18
    }).connect(this.reverb);
    
    // Secret ending — ethereal pad
    this.synths.secretPad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 2.0, decay: 3.0, sustain: 0.6, release: 4.0 },
      volume: -12
    }).connect(this.reverb);

    // Floorboard Creak — textured friction
    this.synths.creak = new Tone.MetalSynth({
      frequency: 200,
      envelope: { attack: 0.01, decay: 0.3, release: 0.2 },
      harmonicity: 3.4,
      modulationIndex: 10,
      resonance: 1500,
      octaves: 0.5,
      volume: -28
    }).connect(this.reverb);

    // Spirit Whispers — filtered breathy noise
    this.whisperFilter = new Tone.Filter({
      type: 'bandpass',
      frequency: 2500,
      Q: 1
    }).connect(this.reverb);

    this.synths.whisper = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 1.5, decay: 2.0, sustain: 0.2, release: 2.0 },
      volume: -32
    }).connect(this.whisperFilter);

    // Light Flock Shimmer — high frequency sine clusters
    this.synths.shimmer = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.5, decay: 1.0, sustain: 0.3, release: 1.0 },
      volume: -35
    }).connect(this.reverb);

    // Horror Sting — sharp, dissonant jumpscare synth
    this.synths.sting = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.01, decay: 0.5, sustain: 0, release: 0.5 },
      volume: -20
    }).connect(this.reverb);

    // Cat Screech — high pitch sliding frequency
    this.synths.catScreech = new Tone.Synth({
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.01, decay: 0.4, sustain: 0.1, release: 0.2 },
      volume: -10
    }).connect(this.reverb);

    // Guttural Moan — low frequency noise
    this.moanFilter = new Tone.Filter(100, "lowpass").connect(this.reverb);
    this.synths.moan = new Tone.NoiseSynth({
      noise: { type: 'brown' },
      envelope: { attack: 1.0, decay: 3.0, sustain: 0.1, release: 2.0 },
      volume: -24
    }).connect(this.moanFilter);
    
    // Ambient drone — lower, more ominous
    this.drone = new Tone.FatOscillator({
      type: 'sawtooth',
      frequency: 44,
      spread: 50,
      count: 3,
      volume: -32
    }).connect(this.droneChorus);
    
    // Low-Lucidity Condition: Heartbeat
    this.heartbeat = new Tone.MembraneSynth({
      pitchDecay: 0.05,
      octaves: 2,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.4, sustain: 0.01, release: 0.2 }
    }).toDestination();
    this.heartbeat.volume.value = -60; // Start silent
    
    // Low-Lucidity Condition: Tinnitus Ringing
    this.tinnitus = new Tone.Oscillator(12000, "sine").toDestination();
    this.tinnitus.volume.value = -100; // Start silent
    this.tinnitus.start();
    
    // Secondary drone oscillator — adds texture
    this.drone2 = new Tone.FatOscillator({
      type: 'sine',
      frequency: 66,
      spread: 30,
      count: 2,
      volume: -38
    }).connect(this.droneChorus);
    
    this.initialized = true;
  }
  
  // Dynamic audio: filter sweep during realm shifts + stress conditioning
  setRealmBlend(blend, stress = 0) {
    if (!this.initialized) return;
    this.currentRealmBlend = blend;
    
    try {
      // Filter opens up during memory realm, but MUFFLES during high stress
      const stressMuffle = Math.max(0, (stress - 0.7) * 3); // 0 at 0.7, 0.9 at 1.0
      const freq = (200 + blend * 1200) * (1 - stressMuffle * 0.8); 
      this.droneFilter.frequency.value = Math.max(80, freq);
      
      // Heartbeat intensity
      if (stress > 0.7) {
        const hVol = -40 + (stress - 0.7) * 60; // Scale from -40 to +20 relative
        this.heartbeat.volume.value = Math.min(-12, hVol);
        
        // Ringing intensity
        this.tinnitus.volume.value = -60 + (stress - 0.7) * 100;
        
        // Trigger heartbeat rhythmically based on stress
        const now = Tone.now();
        if (!this.lastHeartbeat || now - this.lastHeartbeat > (1.1 - stress)) {
          this.heartbeat.triggerAttackRelease("C1", "8n", now);
          this.heartbeat.triggerAttackRelease("C1", "8n", now + 0.15);
          this.lastHeartbeat = now;
        }
      } else {
        this.heartbeat.volume.value = -100;
        this.tinnitus.volume.value = -100;
      }
      
      // Chorus deepens in memory realm
      this.droneChorus.wet.value = blend * 0.6;
      
      // Drone pitch shifts up slightly in memory
      const basePitch = 44 + blend * 8;
      this.drone.frequency.value = basePitch;
      this.drone2.frequency.value = basePitch * 1.5;
      
      // Volume swell during shifts
      const droneVol = -32 + blend * 6;
      this.drone.volume.value = droneVol;
    } catch(e) {}
  }
  
  playShoot() {
    if (!this.initialized) return;
    try { this.synths.shoot.triggerAttackRelease('C6', '32n'); } catch(e) {}
  }

  playUIClick() {
    if (!this.initialized) return;
    try { this.synths.uiClick.triggerAttackRelease('C2', '32n'); } catch(e) {}
  }
  
  playShutter() {
    if (!this.initialized) return;
    try { this.synths.shutter.triggerAttackRelease('16n'); } catch(e) {}
  }

  playLure() {
    if (!this.initialized) return;
    try {
      this.synths.lure.triggerAttackRelease('E5', '2n');
      setTimeout(() => {
        try { this.synths.lure.triggerAttackRelease('G5', '2n'); } catch(e) {}
      }, 300);
    } catch(e) {}
  }

  playEMF(freq = 880) {
    if (!this.initialized) return;
    try { this.synths.emf.triggerAttackRelease(freq, '32n'); } catch(e) {}
  }
  
  playHit() {
    if (!this.initialized) return;
    try { this.synths.hit.triggerAttackRelease('16n'); } catch(e) {}
  }
  
  playVanquish() {
    if (!this.initialized) return;
    try {
      this.synths.vanquish.triggerAttackRelease('A4', '8n');
      setTimeout(() => {
        try { this.synths.vanquish.triggerAttackRelease('E4', '8n'); } catch(e) {}
      }, 120);
    } catch(e) {}
  }
  
  playDamage() {
    if (!this.initialized) return;
    try { this.synths.damage.triggerAttackRelease('C1', '8n'); } catch(e) {}
  }
  
  playCombo(count) {
    if (!this.initialized) return;
    const notes = ['C5', 'E5', 'G5', 'B5', 'D6'];
    try {
      this.synths.combo.triggerAttackRelease(notes[Math.min(count - 1, notes.length - 1)], '16n');
    } catch(e) {}
  }
  
  playRealityShift() {
    if (!this.initialized) return;
    try { this.synths.shift.triggerAttackRelease('D2', '2n'); } catch(e) {}
  }
  
  playFragment() {
    if (!this.initialized) return;
    try {
      this.synths.fragment.triggerAttackRelease('E5', '4n');
      setTimeout(() => {
        try { this.synths.fragmentHarmony.triggerAttackRelease('B5', '4n'); } catch(e) {}
      }, 200);
      setTimeout(() => {
        try { this.synths.fragment.triggerAttackRelease('G5', '2n'); } catch(e) {}
      }, 500);
    } catch(e) {}
  }
  
  playSecretEnding() {
    if (!this.initialized) return;
    try {
      // Ethereal chord progression for the secret ending reveal
      this.synths.secretPad.triggerAttackRelease(['E4', 'B4', 'G#4'], '2n');
      setTimeout(() => {
        try { this.synths.secretPad.triggerAttackRelease(['A4', 'C#5', 'E5'], '2n'); } catch(e) {}
      }, 2000);
      setTimeout(() => {
        try { this.synths.secretPad.triggerAttackRelease(['F#4', 'A4', 'D5', 'F#5'], '1n'); } catch(e) {}
      }, 4000);
    } catch(e) {}
  }
  
  playCreak() {
    if (!this.initialized) return;
    try {
      const freq = 150 + Math.random() * 100;
      this.synths.creak.frequency.value = freq;
      this.synths.creak.triggerAttackRelease('16n');
    } catch(e) {}
  }

  playWhisper() {
    if (!this.initialized) return;
    try {
      const now = Tone.now();
      const freq = 1500 + Math.random() * 2500;
      this.whisperFilter.frequency.setValueAtTime(freq, now);
      this.whisperFilter.frequency.rampTo(freq * 0.8, 2, now);
      this.synths.whisper.triggerAttackRelease('2n', now);
      
      // Secondary echo whisper
      if (Math.random() > 0.5) {
        setTimeout(() => {
          try {
            const echoFreq = freq * 0.7;
            this.whisperFilter.frequency.setValueAtTime(echoFreq, Tone.now());
            this.synths.whisper.triggerAttackRelease('2n', Tone.now(), -10);
          } catch(e) {}
        }, 1500);
      }
    } catch(e) {}
  }

  playIntroLogo() {
    if (!this.initialized) return;
    try {
      this.synths.lure.triggerAttackRelease('C3', '1n');
      this.synths.fragment.triggerAttackRelease('C4', '2n', Tone.now() + 0.5);
    } catch(e) {}
  }

  startMenuAmbient() {
    if (!this.initialized) return;
    if (this.menuAmbientTimer) return;
    
    // Start low drone
    this.drone.start();
    this.drone.volume.rampTo(-45, 4);

    const scheduleNext = () => {
      if (!this.menuAmbientTimer) return;
      
      const rand = Math.random();
      if (rand < 0.3) this.playCreak();
      else if (rand < 0.5) this.playWhisper();
      
      this.menuAmbientTimer = setTimeout(scheduleNext, 3000 + Math.random() * 8000);
    };
    
    this.menuAmbientTimer = setTimeout(scheduleNext, 2000);
  }

  stopMenuAmbient() {
    if (this.menuAmbientTimer) {
      clearTimeout(this.menuAmbientTimer);
      this.menuAmbientTimer = null;
    }
    this.drone.volume.rampTo(-100, 2);
    setTimeout(() => this.drone.stop(), 2000);
  }

  playHorrorSting() {
    if (!this.initialized) return;
    try {
      const notes = ["C#5", "D5", "G#5"]; // Dissonant cluster
      this.synths.sting.triggerAttackRelease(notes, "4n");
    } catch(e) {}
  }

  playBossManifestation() {
    if (!this.initialized) return;
    try {
      this.playHorrorSting();
      this.synths.vanquish.triggerAttackRelease('C2', '1n');
      this.synths.shift.triggerAttackRelease('C1', '2n');
      
      // Deep ominous sequence
      setTimeout(() => {
        this.synths.moan.triggerAttackRelease('2n');
      }, 500);
    } catch(e) {}
  }

  playMoan() {
    if (!this.initialized) return;
    try {
      this.synths.moan.triggerAttackRelease("1n");
    } catch(e) {}
  }

  playCatScreech() {
    if (!this.initialized) return;
    try {
      const now = Tone.now();
      this.synths.catScreech.triggerAttackRelease("E6", "8n", now);
      this.synths.catScreech.frequency.rampTo("C5", 0.4, now);
      this.playHorrorSting(); // Add some extra punch
    } catch(e) {}
  }

  startAmbient() {
    if (!this.initialized) return;
    if (this.gameAmbientTimer) return;

    try { 
      this.drone.start(); 
      this.drone2.start();
      this.drone.volume.value = -32;
      this.drone2.volume.value = -38;
    } catch(e) {}

    const scheduleHorror = () => {
      if (!this.initialized || !this.drone.state === 'started') return;
      
      const rand = Math.random();
      // More frequent horror sounds in-game than in menu
      if (rand < 0.15) this.playCreak();
      else if (rand < 0.25) this.playWhisper();
      else if (rand < 0.28) this.playMoan();
      else if (rand < 0.30) this.playHorrorSting();
      
      this.gameAmbientTimer = setTimeout(scheduleHorror, 4000 + Math.random() * 10000);
    };
    
    this.gameAmbientTimer = setTimeout(scheduleHorror, 5000);
  }
  
  stopAmbient() {
    if (!this.initialized) return;
    if (this.gameAmbientTimer) {
      clearTimeout(this.gameAmbientTimer);
      this.gameAmbientTimer = null;
    }
    try { 
      this.drone.stop();
      this.drone2.stop();
    } catch(e) {}
  }
}

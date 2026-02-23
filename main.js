import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ChromaticAberrationEffect, VignetteEffect, ToneMappingEffect } from 'postprocessing';
import { CONFIG } from './config.js';
import { GameState } from './GameState.js';
import { Ghost } from './Ghost.js';
import { Projectile } from './Projectile.js';
import { SoundManager } from './SoundManager.js';

class OmotenashiGame {
  constructor() {
    this.gameState = new GameState();
    this.soundManager = new SoundManager();
    this.gameState.soundManager = this.soundManager; // Link for UI sounds
    
    this.ghosts = [];
    this.projectiles = [];
    
    this.yaw = 0;
    this.pitch = 0;
    this.keys = {};
    this.isPointerLocked = false;
    
    // Mobile
    this.isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
      || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
    this.mobileMove = { x: 0, z: 0 };
    this.joystickTouchId = null;
    this.lookTouchId = null;
    
    // Containment Mechanic
    this.isCameraActive = false;
    this.photoCooldown = 0;

    // Reality fracture
    this.realityTimer = CONFIG.REALITY_SHIFT_INTERVAL * 0.6;
    this.realmBlend = 0;
    this.realmTarget = 0;
    this.fragmentShowTimer = 0;
    this.currentFragmentText = '';
    this.nextFragmentIndex = 0;
    this.shiftWarningShown = false;
    
    // Materials to blend between realms
    this.realmMaterials = [];
    
    // Particles
    this.dustParticles = null;
    this.spiritParticles = [];
    this.flocks = [];
    
    // Quality
    this.usePostProcessing = true;
    
    // UI State
    this.isJournalOpen = false;
    this.currentJournalTab = 'memories';
    this.isCutsceneActive = false;
    
    // Secret ending
    this.secretEndingTriggered = false;
    
    // Environment
    this.teaCups = [];
    this.physicalFragments = [];
    this.guideTrail = null;
    this.guidanceActive = false;
    
    // Spawn glitch state
    this.globalGlitchTimer = 0;
    this.globalGlitchIntensity = 0;

    // Cat Jump Scare state
    this.catScareTimer = 15 + Math.random() * 45; // First scare in 15-60s
    this.activeCat = null;
    
    this.init();
    this.setupEventListeners();
  }
  
  init() {
    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(CONFIG.COLORS.FOG);
    this.scene.fog = new THREE.FogExp2(CONFIG.COLORS.FOG, 0.055);
    
    // Lure Visual
    this.lureGroup = new THREE.Group();
    this.scene.add(this.lureGroup);
    this.createLureVisual();
    
    // Player
    this.playerPosition = new THREE.Vector3(0, 0, 0);
    
    // Camera
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
    
    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.6; // High exposure for visibility
    document.body.appendChild(this.renderer.domElement);
    
    // Shake
    this.cameraShake = new THREE.Vector3();
    this.shakeIntensity = 0;
    
    // Muzzle flash
    this.muzzleFlash = new THREE.PointLight(0x4488ff, 0, 8);
    this.camera.add(this.muzzleFlash);
    this.muzzleFlash.position.set(0, -0.3, -1);

    // Player Lantern
    this.lanternLight = new THREE.PointLight(0xffddaa, 4.5, 18); // Super bright lantern
    this.lanternLight.position.set(0.4, -0.4, -0.5); 
    this.lanternLight.castShadow = true;
    this.lanternLight.shadow.mapSize.set(512, 512);
    this.camera.add(this.lanternLight);
    
    this.scene.add(this.camera);
    
    this.hitFlashAlpha = 0;
    
    this.setupLighting();
    this.createEnvironment();
    this.createDustParticles();
    this.setupPostProcessing();
    
    this.clock = new THREE.Clock();
    this.animate();
    
    window.addEventListener('resize', () => this.onWindowResize());
  }
  
  // ─── POST-PROCESSING ───
  setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);
    
    // Bloom — ethereal glow on ghosts and lights
    this.bloomEffect = new BloomEffect({
      intensity: 1.2,
      luminanceThreshold: 0.35,
      luminanceSmoothing: 0.6,
      mipmapBlur: true,
    });
    
    // Chromatic Aberration — intensifies during realm shifts
    this.chromaticEffect = new ChromaticAberrationEffect({
      offset: new THREE.Vector2(0, 0),
      radialModulation: true,
      modulationOffset: 0.2,
    });
    this.chromaticOffset = new THREE.Vector2(0, 0);
    
    // Vignette — dark edges for claustrophobic feel
    this.vignetteEffect = new VignetteEffect({
      darkness: 0.6,
      offset: 0.35
    });
    
    const effectPass = new EffectPass(this.camera, this.bloomEffect, this.chromaticEffect, this.vignetteEffect);
    this.composer.addPass(effectPass);
  }
  
  // ─── DUST PARTICLES ───
  createDustParticles() {
    const count = 200;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * CONFIG.ROOM_WIDTH;
      positions[i * 3 + 1] = Math.random() * CONFIG.ROOM_HEIGHT;
      positions[i * 3 + 2] = (Math.random() - 0.5) * CONFIG.ROOM_DEPTH;
      velocities[i * 3] = (Math.random() - 0.5) * 0.1;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.05 + 0.02;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
    }
    
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustVelocities = velocities;
    
    const material = new THREE.PointsMaterial({
      color: 0xaabbcc,
      size: 0.04,
      transparent: true,
      opacity: 0.25,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    
    this.dustParticles = new THREE.Points(geometry, material);
    this.scene.add(this.dustParticles);
    this.realmMaterials.push({
      mat: material,
      present: 0xaabbcc,
      memory: 0xffcc88,
      isParticle: true
    });
  }
  
  updateDustParticles(dt) {
    if (!this.dustParticles) return;
    const positions = this.dustParticles.geometry.attributes.position.array;
    const halfW = CONFIG.ROOM_WIDTH / 2;
    const halfD = CONFIG.ROOM_DEPTH / 2;
    
    for (let i = 0; i < positions.length / 3; i++) {
      const ix = i * 3, iy = i * 3 + 1, iz = i * 3 + 2;
      positions[ix] += this.dustVelocities[ix] * dt;
      positions[iy] += this.dustVelocities[iy] * dt;
      positions[iz] += this.dustVelocities[iz] * dt;
      
      // Wrap around
      if (positions[ix] > halfW) positions[ix] = -halfW;
      if (positions[ix] < -halfW) positions[ix] = halfW;
      if (positions[iy] > CONFIG.ROOM_HEIGHT) positions[iy] = 0;
      if (positions[iy] < 0) positions[iy] = CONFIG.ROOM_HEIGHT;
      if (positions[iz] > halfD) positions[iz] = -halfD;
      if (positions[iz] < -halfD) positions[iz] = halfD;
    }
    this.dustParticles.geometry.attributes.position.needsUpdate = true;
  }
  
  // ─── SPIRIT BURST PARTICLES (on ghost kill) ───
  spawnSpiritBurst(position, color) {
    const count = 24;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocityArr = [];
    
    for (let i = 0; i < count; i++) {
      positions[i * 3] = position.x;
      positions[i * 3 + 1] = position.y;
      positions[i * 3 + 2] = position.z;
      velocityArr.push(new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        Math.random() * 4 + 1,
        (Math.random() - 0.5) * 6
      ));
    }
    
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    
    const material = new THREE.PointsMaterial({
      color: color,
      size: 0.15,
      transparent: true,
      opacity: 1,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    
    const points = new THREE.Points(geometry, material);
    this.scene.add(points);
    
    this.spiritParticles.push({
      mesh: points,
      velocities: velocityArr,
      life: 1.0,
      decay: 1.2,
    });
  }
  
  updateSpiritParticles(dt) {
    for (let i = this.spiritParticles.length - 1; i >= 0; i--) {
      const sp = this.spiritParticles[i];
      sp.life -= sp.decay * dt;
      
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        sp.mesh.geometry.dispose();
        sp.mesh.material.dispose();
        this.spiritParticles.splice(i, 1);
        continue;
      }
      
      const positions = sp.mesh.geometry.attributes.position.array;
      for (let j = 0; j < sp.velocities.length; j++) {
        const v = sp.velocities[j];
        v.y -= 3 * dt; // gravity
        positions[j * 3] += v.x * dt;
        positions[j * 3 + 1] += v.y * dt;
        positions[j * 3 + 2] += v.z * dt;
      }
      sp.mesh.geometry.attributes.position.needsUpdate = true;
      sp.mesh.material.opacity = sp.life;
      sp.mesh.material.size = 0.15 * sp.life + 0.05;
    }
  }
  
  // ─── LIGHTING ───
  setupLighting() {
    this.ambient = new THREE.AmbientLight(0x6677aa, 1.2); // Extremely bright ambient for mobile visibility
    this.scene.add(this.ambient);
    
    this.mainLight = new THREE.PointLight(0xaaccff, 1.2, 40); 
    this.mainLight.position.set(0, 4.5, 0);
    this.mainLight.castShadow = true;
    this.scene.add(this.mainLight);
    
    // Moonlight Directional Light
    this.moonlight = new THREE.DirectionalLight(0x8899cc, 1.5); 
    this.moonlight.position.set(5, 10, 5);
    this.moonlight.castShadow = true;
    this.moonlight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.moonlight);
    
    this.cornerLights = [];
    const corners = [[-7, 3, -7], [7, 3, -7], [-7, 3, 7], [7, 3, 7]];
    corners.forEach(pos => {
      const l = new THREE.PointLight(0x667799, 0.8, 20);
      l.position.set(...pos);
      this.scene.add(l);
      this.cornerLights.push(l);
    });
  }
  
  createLureVisual() {
    const geo = new THREE.CylinderGeometry(0.1, 0.15, 0.25, 8);
    const mat = new THREE.MeshStandardMaterial({ color: 0x5a4430, roughness: 0.8 });
    const burner = new THREE.Mesh(geo, mat);
    burner.position.y = 0.125;
    this.lureGroup.add(burner);

    // Advanced Vapor VFX
    const smokeCount = 40;
    const smokeGeo = new THREE.BufferGeometry();
    const smokePos = new Float32Array(smokeCount * 3);
    const smokeVel = new Float32Array(smokeCount * 3);
    const smokeLife = new Float32Array(smokeCount);
    
    for (let i = 0; i < smokeCount; i++) {
      smokePos[i * 3] = (Math.random() - 0.5) * 0.1;
      smokePos[i * 3 + 1] = Math.random() * 0.5;
      smokePos[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
      smokeVel[i * 3] = (Math.random() - 0.5) * 0.1;
      smokeVel[i * 3 + 1] = 0.2 + Math.random() * 0.3;
      smokeVel[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
      smokeLife[i] = Math.random();
    }
    
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    this.lureSmokeData = { velocities: smokeVel, lives: smokeLife };
    
    const smokeMat = new THREE.PointsMaterial({
      color: 0xffaa55,
      size: 0.12,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    
    this.lureSmoke = new THREE.Points(smokeGeo, smokeMat);
    this.lureGroup.add(this.lureSmoke);
    
    // Light
    this.lureLight = new THREE.PointLight(0xffaa55, 0, 5);
    this.lureLight.position.y = 0.4;
    this.lureGroup.add(this.lureLight);
    
    this.lureGroup.visible = false;
    
    // EMF tool
    this.emfBeepTimer = 0;
    this.emfLevel = 0;
  }

  updateLureVFX(dt) {
    if (!this.gameState.lureActive) return;
    
    const positions = this.lureSmoke.geometry.attributes.position.array;
    const { velocities, lives } = this.lureSmokeData;
    
    for (let i = 0; i < lives.length; i++) {
      lives[i] += dt * 0.5; // Slower rise
      if (lives[i] > 1) {
        lives[i] = 0;
        positions[i * 3] = (Math.random() - 0.5) * 0.05;
        positions[i * 3 + 1] = 0.2;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 0.05;
      }
      
      positions[i * 3] += velocities[i * 3] * dt;
      positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
      positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
      
      // Horizontal drift
      positions[i * 3] += Math.sin(Date.now() * 0.002 + i) * 0.003;
    }
    this.lureSmoke.geometry.attributes.position.needsUpdate = true;
    
    // Overall fade-out as incense expires
    const fadeOut = Math.min(1.0, this.gameState.lureTimer / 2.0); // Last 2 seconds
    this.lureSmoke.material.opacity = 0.4 * fadeOut;
  }

  placeLure() {
    if (this.gameState.isPaused || this.gameState.isGameOver || this.isJournalOpen) return;
    if (this.gameState.lureCooldown > 0) {
      this.showNotification(`Lure cooling down: ${Math.ceil(this.gameState.lureCooldown)}s`);
      return;
    }

    const pos = this.playerPosition.clone();
    this.gameState.lureActive = true;
    this.gameState.lurePosition.copy(pos);
    this.gameState.lureTimer = CONFIG.LURE_DURATION;
    this.gameState.lureCooldown = CONFIG.LURE_COOLDOWN;
    
    // Determine zone
    this.gameState.lureZone = this.getZoneFromPosition(pos);
    
    // Visuals
    this.lureGroup.position.copy(pos);
    this.lureGroup.visible = true;
    this.lureLight.intensity = 2;
    
    this.soundManager.playLure();
    this.showNotification(`Incense burning in ${this.getZoneName(this.gameState.lureZone)}`);
    document.getElementById('lure-indicator').style.display = 'flex';
  }

  getZoneFromPosition(pos) {
    let zone = 'C';
    if (pos.z < -4) {
      if (pos.x < -4) zone = 'NW';
      else if (pos.x > 4) zone = 'NE';
      else zone = 'N';
    } else if (pos.z > 4) {
      if (pos.x < -4) zone = 'SW';
      else if (pos.x > 4) zone = 'SE';
      else zone = 'S';
    } else {
      if (pos.x < -4) zone = 'W';
      else if (pos.x > 4) zone = 'E';
      else zone = 'C';
    }
    return zone;
  }

  getZoneName(id) {
    const names = { 'NW': 'Alcove', 'N': 'Torii', 'NE': 'Veranda', 'W': 'Corridor', 'C': 'Great Hall', 'E': 'Pantry', 'SW': 'Storage', 'S': 'Garden', 'SE': 'Kitchen' };
    return names[id] || 'Unknown';
  }

  // ─── ENVIRONMENT ───
  createEnvironment() {
    const W = CONFIG.ROOM_WIDTH;
    const D = CONFIG.ROOM_DEPTH;
    const H = CONFIG.ROOM_HEIGHT;
    
    // Floor — with subtle grid pattern
    const floorMat = new THREE.MeshStandardMaterial({ color: CONFIG.COLORS.FLOOR, roughness: 0.95 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D, 12, 12), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.realmMaterials.push({ mat: floorMat, present: CONFIG.COLORS.FLOOR, memory: CONFIG.COLORS.MEM_FLOOR });
    
    // Tatami lines on floor
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x222020, transparent: true, opacity: 0.15 });
    for (let x = -W/2; x <= W/2; x += 2) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.02, D), lineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.005, 0);
      this.scene.add(line);
    }
    for (let z = -D/2; z <= D/2; z += 2) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.02), lineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(0, 0.005, z);
      this.scene.add(line);
    }
    
    // Ceiling
    const ceilMat = new THREE.MeshStandardMaterial({ color: CONFIG.COLORS.WALL, roughness: 0.95, side: THREE.DoubleSide });
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = H;
    this.scene.add(ceil);
    this.realmMaterials.push({ mat: ceilMat, present: CONFIG.COLORS.WALL, memory: CONFIG.COLORS.MEM_WALL });
    
    // Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: CONFIG.COLORS.WALL, roughness: 0.9 });
    this.realmMaterials.push({ mat: wallMat, present: CONFIG.COLORS.WALL, memory: CONFIG.COLORS.MEM_WALL });
    
    const wallDefs = [
      { pos: [0, H/2, -D/2], rot: [0,0,0], size: [W,H] },
      { pos: [0, H/2, D/2], rot: [0,Math.PI,0], size: [W,H] },
      { pos: [-W/2, H/2, 0], rot: [0,Math.PI/2,0], size: [D,H] },
      { pos: [W/2, H/2, 0], rot: [0,-Math.PI/2,0], size: [D,H] },
    ];
    wallDefs.forEach(w => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w.size[0], w.size[1]), wallMat);
      m.position.set(...w.pos);
      m.rotation.set(...w.rot);
      m.receiveShadow = true;
      this.scene.add(m);
    });
    
    // Wooden beams
    const beamMat = new THREE.MeshStandardMaterial({ color: CONFIG.COLORS.WOOD, roughness: 0.7 });
    this.realmMaterials.push({ mat: beamMat, present: CONFIG.COLORS.WOOD, memory: 0x5a4430 });
    
    for (let i = -3; i <= 3; i += 2) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, H, 0.14), beamMat);
      b.position.set(i * 2.5, H/2, -D/2 + 0.08);
      b.castShadow = true;
      this.scene.add(b);
    }
    const hb = new THREE.Mesh(new THREE.BoxGeometry(W, 0.10, 0.14), beamMat);
    hb.position.set(0, 2.6, -D/2 + 0.08);
    this.scene.add(hb);
    
    // Shoji screens
    this.createShojiPanel(new THREE.Vector3(-5, 0, -4), 0);
    this.createShojiPanel(new THREE.Vector3(5, 0, -6), Math.PI / 5);
    this.createShojiPanel(new THREE.Vector3(-4, 0, 5), -Math.PI / 4);
    this.createShojiPanel(new THREE.Vector3(6, 0, 3), Math.PI / 3);
    
    // Tables
    this.createTable(new THREE.Vector3(-6, 0, -2));
    this.createTable(new THREE.Vector3(6, 0, 4));
    this.createTable(new THREE.Vector3(0, 0, -8));
    this.createTable(new THREE.Vector3(-3, 0, 7));
    
    // Western Dining Sets (Table + Chairs)
    this.createWesternSet(new THREE.Vector3(-8, 0, 0));
    this.createWesternSet(new THREE.Vector3(8, 0, -2));
    
    // Cushions (Zabuton)
    this.createCushion(new THREE.Vector3(-6, 0, -1.2));
    this.createCushion(new THREE.Vector3(-6, 0, -2.8));
    this.createCushion(new THREE.Vector3(6, 0, 4.8));
    this.createCushion(new THREE.Vector3(6, 0, 3.2));
    
    // Wall Scrolls (Kakemono)
    this.createWallScroll(new THREE.Vector3(0, 3.2, -CONFIG.ROOM_DEPTH/2 + 0.05), 0);
    this.createWallScroll(new THREE.Vector3(-CONFIG.ROOM_WIDTH/2 + 0.05, 3.2, 0), Math.PI/2);
    
    // Room Dividers (Byobu)
    this.createByobu(new THREE.Vector3(-8, 0, 6), Math.PI/6);
    this.createByobu(new THREE.Vector3(8, 0, -5), -Math.PI/4);
    
    // Bamboo & Bonsai Plants
    this.createBamboo(new THREE.Vector3(-10, 0, -10));
    this.createBamboo(new THREE.Vector3(10, 0, 10));
    this.createBamboo(new THREE.Vector3(10, 0, -10));
    this.createBonsai(new THREE.Vector3(-4, 0.4, 7.2));
    this.createBonsai(new THREE.Vector3(6.5, 0.4, 4.5));
    
    // Sake Sets
    this.createSakeSet(new THREE.Vector3(-5.8, 0.38, -2.2));
    this.createSakeSet(new THREE.Vector3(0.2, 0.38, -8.4));
    this.createSakeSet(new THREE.Vector3(-7.8, 0.78, 0.2)); // On western table
    
    // Lanterns
    this.lanternLights = [];
    [[-5, 3.5, -8], [5, 3.5, -8], [0, 3.5, 6], [-7, 3.5, 3], [7, 3.5, -3]].forEach(p => {
      this.createLantern(new THREE.Vector3(...p));
    });
    
    // Torii gate
    this.createTorii(new THREE.Vector3(0, 0, -D/2 + 0.5));
    
    // Scattered tea cups
    this.teaCups = [];
    this.createTeaCup(new THREE.Vector3(-6.3, 0.38, -1.7));
    this.createTeaCup(new THREE.Vector3(6.2, 0.38, 4.3));
    this.createTeaCup(new THREE.Vector3(0.3, 0.38, -7.7));
    
    // Physical Memory Fragment (First one)
    this.createPhysicalFragment(new THREE.Vector3(-0.3, 0.38, -8.2), 0);
  }
  
  createPhysicalFragment(position, index) {
    const g = new THREE.Group();
    // Glowing parchment visual
    const mat = new THREE.MeshStandardMaterial({ 
      color: 0xffaa55, 
      emissive: 0xffaa55, 
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    const parchment = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.35), mat);
    parchment.rotation.x = -Math.PI / 2;
    parchment.position.y = 0.01;
    g.add(parchment);
    
    // Floating glow light
    const light = new THREE.PointLight(0xffaa55, 0.5, 2);
    light.position.y = 0.5;
    g.add(light);
    
    g.position.copy(position);
    g.userData = { index, collected: false };
    this.scene.add(g);
    this.physicalFragments.push(g);
  }
  
  createTeaCup(position) {
    const g = new THREE.Group();
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.3, metalness: 0.05 });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.12, 12), cupMat);
    g.add(cup);
    const tea = new THREE.Mesh(
      new THREE.CircleGeometry(0.07, 12),
      new THREE.MeshStandardMaterial({ color: 0x3a5a3a, roughness: 0.4 })
    );
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.058;
    g.add(tea);
    g.position.copy(position);
    g.userData = { originalPosition: position.clone() };
    this.scene.add(g);
    this.teaCups.push(g);
  }
  
  createShojiPanel(position, rotation) {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: CONFIG.COLORS.WOOD, roughness: 0.7 });
    
    const post = new THREE.BoxGeometry(0.07, 2.5, 0.07);
    const l = new THREE.Mesh(post, frameMat); l.position.set(-1, 1.25, 0); g.add(l);
    const r = new THREE.Mesh(post, frameMat); r.position.set(1, 1.25, 0); g.add(r);
    
    const rail = new THREE.BoxGeometry(2.07, 0.05, 0.07);
    const t = new THREE.Mesh(rail, frameMat); t.position.set(0, 2.5, 0); g.add(t);
    const b = new THREE.Mesh(rail, frameMat); b.position.set(0, 0.025, 0); g.add(b);
    
    const paperMat = new THREE.MeshStandardMaterial({
      color: CONFIG.COLORS.PAPER,
      transparent: true, opacity: 0.12,
      side: THREE.DoubleSide,
      roughness: 1,
      emissive: 0xfff8e7, emissiveIntensity: 0.03
    });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.93, 2.44), paperMat);
    paper.position.set(0, 1.25, 0);
    g.add(paper);
    
    for (let i = 1; i <= 3; i++) {
      const vl = new THREE.Mesh(new THREE.BoxGeometry(0.015, 2.44, 0.008), frameMat);
      vl.position.set(-1 + i * 0.5, 1.25, 0.004);
      g.add(vl);
    }
    
    g.position.copy(position);
    g.rotation.y = rotation;
    this.scene.add(g);
  }
  
  createTable(position) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: CONFIG.COLORS.LIGHT_WOOD, roughness: 0.7 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.8), mat);
    top.position.y = 0.35; top.castShadow = true; top.receiveShadow = true;
    g.add(top);
    [[-0.65,0.175,-0.3],[0.65,0.175,-0.3],[-0.65,0.175,0.3],[0.65,0.175,0.3]].forEach(p => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.35, 0.055), mat);
      leg.position.set(...p); g.add(leg);
    });
    g.position.copy(position);
    this.scene.add(g);
  }

  createWesternSet(position) {
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.6 });
    
    // Taller Table
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 1.2), woodMat);
    tableTop.position.y = 0.75;
    tableTop.castShadow = true;
    g.add(tableTop);
    
    [[-0.5,0.37,0.5],[0.5,0.37,0.5],[-0.5,0.37,-0.5],[0.5,0.37,-0.5]].forEach(p => {
       const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.06), woodMat);
       leg.position.set(...p);
       g.add(leg);
    });

    // Four Chairs
    const chairPos = [[0,0,0.8,0],[0,0,-0.8,Math.PI],[0.8,0,0,Math.PI/2],[-0.8,0,0,-Math.PI/2]];
    chairPos.forEach(cp => {
       const chair = this.createChairMesh(woodMat);
       chair.position.set(cp[0], cp[1], cp[2]);
       chair.rotation.y = cp[3];
       g.add(chair);
    });

    g.position.copy(position);
    this.scene.add(g);
  }

  createChairMesh(mat) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.45), mat);
    seat.position.y = 0.45;
    g.add(seat);
    
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.05), mat);
    back.position.set(0, 0.7, -0.2);
    g.add(back);
    
    [[-0.18,0.22,0.18],[0.18,0.22,0.18],[-0.18,0.22,-0.18],[0.18,0.22,-0.18]].forEach(p => {
       const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), mat);
       leg.position.set(...p);
       g.add(leg);
    });
    return g;
  }

  createBonsai(position) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0x1a1a1a }));
    pot.position.y = 0.06;
    g.add(pot);
    
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0x3d2b1f }));
    trunk.position.y = 0.25;
    trunk.rotation.z = 0.2;
    g.add(trunk);
    
    const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshStandardMaterial({ color: 0x1a3300 }));
    leaves.position.set(-0.05, 0.4, 0);
    leaves.scale.set(1.5, 0.6, 1.2);
    g.add(leaves);
    
    g.position.copy(position);
    this.scene.add(g);
  }

  createCushion(position) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x334422, roughness: 0.9 });
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), mat);
    cushion.position.copy(position);
    cushion.position.y += 0.04;
    cushion.receiveShadow = true;
    this.scene.add(cushion);
    this.realmMaterials.push({ mat, present: 0x334422, memory: 0x442211 });
  }

  createWallScroll(position, rotation) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, side: THREE.DoubleSide });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.8), mat);
    g.add(paper);
    
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9), new THREE.MeshStandardMaterial({ color: 0x111111 }));
    roller.rotation.z = Math.PI/2;
    roller.position.y = -0.9;
    g.add(roller);
    
    g.position.copy(position);
    g.rotation.y = rotation;
    this.scene.add(g);
  }

  createByobu(position, rotation) {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xffeebb, transparent: true, opacity: 0.8 });
    
    for(let i=0; i<3; i++) {
      const panel = new THREE.Group();
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.8), paperMat);
      panel.add(p);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.85, 0.02), frameMat);
      f.position.z = -0.01;
      panel.add(f);
      
      panel.position.x = (i-1) * 0.8;
      panel.rotation.y = (i%2 === 0 ? 0.3 : -0.3);
      g.add(panel);
    }
    
    g.position.copy(position);
    g.position.y = 0.9;
    g.rotation.y = rotation;
    this.scene.add(g);
  }

  createSakeSet(position) {
    const g = new THREE.Group();
    const ceramic = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.2 });
    const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.2, 8), ceramic);
    flask.position.y = 0.1;
    g.add(flask);
    
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.04, 8), ceramic);
    cup.position.set(0.12, 0.02, 0.05);
    g.add(cup);
    
    g.position.copy(position);
    this.scene.add(g);
  }

  createBamboo(position) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    pot.position.y = 0.15;
    g.add(pot);
    
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x446622 });
    for(let i=0; i<3; i++) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.8 + Math.random()*0.5), bambooMat);
      stalk.position.set((Math.random()-0.5)*0.2, 0.9, (Math.random()-0.5)*0.2);
      stalk.rotation.x = (Math.random()-0.5)*0.1;
      stalk.rotation.z = (Math.random()-0.5)*0.1;
      g.add(stalk);
    }
    
    g.position.copy(position);
    this.scene.add(g);
  }
  
  createLantern(position) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d0, emissive: 0xffddaa, emissiveIntensity: 0.35,
      transparent: true, opacity: 0.75, roughness: 1
    });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.65, 6), bodyMat));
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.22, 0.07, 6),
      new THREE.MeshStandardMaterial({ color: CONFIG.COLORS.ACCENT })
    );
    cap.position.y = 0.36; g.add(cap);
    
    const light = new THREE.PointLight(0xffcc88, 0.35, 7);
    g.add(light);
    this.lanternLights.push(light);
    
    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, CONFIG.ROOM_HEIGHT - position.y),
      new THREE.MeshBasicMaterial({ color: 0x333333 })
    );
    chain.position.y = (CONFIG.ROOM_HEIGHT - position.y) / 2;
    g.add(chain);
    
    g.position.copy(position);
    this.scene.add(g);
  }
  
  createTorii(position) {
    const mat = new THREE.MeshStandardMaterial({
      color: CONFIG.COLORS.LACQUER_RED,
      emissive: CONFIG.COLORS.LACQUER_RED,
      emissiveIntensity: 0.12, roughness: 0.5
    });
    const g = new THREE.Group();
    const pil = new THREE.CylinderGeometry(0.11, 0.13, 4, 8);
    const lp = new THREE.Mesh(pil, mat); lp.position.set(-2, 2, 0); g.add(lp);
    const rp = new THREE.Mesh(pil, mat); rp.position.set(2, 2, 0); g.add(rp);
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(5, 0.16, 0.28), mat);
    kasagi.position.set(0, 4, 0); g.add(kasagi);
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.10, 0.18), mat);
    nuki.position.set(0, 3.3, 0); g.add(nuki);
    g.position.copy(position);
    this.scene.add(g);
  }
  
  // ─── INPUT ───
  setupEventListeners() {
    // Audio Context unlock for Start Screen
    const unlockAudio = async () => {
      if (!this.soundManager.initialized) {
        await this.soundManager.init();
        if (document.getElementById('start-screen').style.display !== 'none') {
          this.soundManager.startMenuAmbient();
        }
      }
    };
    document.addEventListener('click', unlockAudio, { once: true });
    document.addEventListener('touchstart', unlockAudio, { once: true });

    // Start Screen - allow clicking anywhere to start
    const startScreen = document.getElementById('start-screen');
    startScreen.style.pointerEvents = 'auto';
    startScreen.style.cursor = 'pointer';

    const handleStart = async (e) => {
      // Don't trigger if clicking difficulty buttons specifically
      if (e.target.classList.contains('diff-btn')) return;
      
      e.preventDefault();
      e.stopPropagation();
      this.soundManager.playUIClick();
      
      const activeBtn = document.querySelector('.diff-btn.active');
      const difficulty = activeBtn ? activeBtn.dataset.diff : 'echo';
      
      await this.soundManager.init();
      this.soundManager.stopMenuAmbient();
      
      startScreen.style.display = 'none';
      if (!this.isMobile) this.renderer.domElement.requestPointerLock();
      this.startGame(difficulty);
      
      // Remove listeners to prevent multiple starts
      startScreen.removeEventListener('click', handleStart);
      startScreen.removeEventListener('touchstart', handleStart);
    };

    startScreen.addEventListener('click', handleStart);
    startScreen.addEventListener('touchstart', handleStart);

    // Difficulty buttons
    document.querySelectorAll('.diff-btn').forEach(btn => {
      const btnHandler = (e) => {
        e.stopPropagation(); // Prevent the parent startScreen click from firing
        this.soundManager.playUIClick();
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.soundManager.playEMF(440);
      };
      btn.addEventListener('click', btnHandler);
      btn.addEventListener('touchstart', btnHandler);
    });
    
    const restartHandler = async () => {
      this.soundManager.playUIClick();
      await this.soundManager.init();
      const activeBtn = document.querySelector('.diff-btn.active');
      const difficulty = activeBtn ? activeBtn.dataset.diff : 'echo';
      
      document.getElementById('game-over-screen').classList.remove('show');
      if (!this.isMobile) this.renderer.domElement.requestPointerLock();
      this.restartGame(difficulty);
    };
    document.getElementById('restart-button').addEventListener('click', restartHandler);
    document.getElementById('restart-button').addEventListener('touchstart', restartHandler);
    
    const secretContinueHandler = () => {
      this.soundManager.playUIClick();
      document.getElementById('secret-ending').classList.remove('show');
      document.getElementById('secret-ending').style.display = 'none';
      document.getElementById('game-over-screen').classList.add('show');
    };
    document.getElementById('secret-continue').addEventListener('click', secretContinueHandler);
    document.getElementById('secret-continue').addEventListener('touchstart', secretContinueHandler);

    const fragmentContainerHandler = () => {
      this.soundManager.playUIClick();
      this.toggleJournal();
    };
    document.getElementById('fragment-container').addEventListener('click', fragmentContainerHandler);
    document.getElementById('fragment-container').addEventListener('touchstart', fragmentContainerHandler);

    const closeTruthHandler = () => {
      this.soundManager.playUIClick();
      document.getElementById('truth-summary-overlay').style.display = 'none';
      if (this.gameState.fragmentsDiscovered.length >= this.gameState.totalFragments) {
        this.showFinalSecretEnding();
      } else {
        document.getElementById('game-over-screen').classList.add('show');
      }
    };
    document.getElementById('close-truth-summary').addEventListener('click', closeTruthHandler);
    document.getElementById('close-truth-summary').addEventListener('touchstart', closeTruthHandler);

    const closeJournalHandler = () => {
      this.soundManager.playUIClick();
      this.toggleJournal(false);
    };
    document.getElementById('close-journal').addEventListener('click', closeJournalHandler);
    document.getElementById('close-journal').addEventListener('touchstart', closeJournalHandler);
    
    // Journal Tabs
    document.querySelectorAll('.journal-tab').forEach(tab => {
      const tabHandler = (e) => {
        e.preventDefault();
        this.soundManager.playUIClick();
        this.currentJournalTab = tab.dataset.tab;
        document.querySelectorAll('.journal-tab').forEach(t => t.classList.toggle('active', t === tab));
        this.renderJournal();
      };
      tab.addEventListener('click', tabHandler);
      tab.addEventListener('touchstart', tabHandler);
    });
    
    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
      // If we lose pointer lock and journal is not open, we might want to pause (optional)
    });
    
    document.addEventListener('mousemove', (e) => {
      if (!this.isPointerLocked || this.isJournalOpen) return;
      this.yaw -= e.movementX * CONFIG.MOUSE_SENSITIVITY;
      this.pitch -= e.movementY * CONFIG.MOUSE_SENSITIVITY;
      this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch));
    });
    
    // Pointer lock change listener
    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    });

    document.addEventListener('mousedown', (e) => {
      if (this.gameState.isPaused || this.gameState.isGameOver || this.isJournalOpen) return;
      
      // Request pointer lock if not active
      if (!this.isPointerLocked && !this.isMobile) {
        this.renderer.domElement.requestPointerLock();
        return;
      }

      if (e.button === 0) {
        this.shoot();
      } else if (e.button === 2) {
        this.photograph();
      }
    });

    // Prevent context menu
    document.addEventListener('contextmenu', e => e.preventDefault());
    
    document.addEventListener('keydown', (e) => { 
      this.keys[e.code] = true; 
      if (e.code === 'KeyJ') this.toggleJournal();
      if (e.code === 'KeyQ') this.placeLure();
      if (e.code === 'KeyE') this.interact();
      if (e.code === 'Escape' && this.isJournalOpen) this.toggleJournal(false);
    });
    document.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    
    if (this.isMobile) this.setupMobileControls();
    
    // Scare Trigger (UI Click)
    const scareTrigger = document.getElementById('scare-trigger');
    if (scareTrigger) {
      scareTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        this.triggerCatScare();
      });
    }

    // Every Screen Click Effect (only when pointer locked or mobile)
    window.addEventListener('click', (e) => {
      if (this.gameState.isPaused || this.gameState.isGameOver || this.isCutsceneActive) return;
      if (!this.isPointerLocked && !this.isMobile) return; // Don't show ripple when requesting pointer lock
      
      // Spawn a small "spirit ripple" at the click position
      this.spawnSpiritRipple(e.clientX, e.clientY);
      
      // Also trigger a subtle EMF beep
      this.soundManager.playEMF(Math.random() * 100 + 400);
    });
  }

  spawnSpiritRipple(x, y) {
    const el = document.createElement('div');
    el.className = 'spirit-ripple';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  interact() {
    if (this.gameState.isPaused || this.gameState.isGameOver || this.isJournalOpen) return;
    
    // Check if near a physical fragment
    const pPos = new THREE.Vector3(this.playerPosition.x, CONFIG.PLAYER_EYE_HEIGHT, this.playerPosition.z);
    for (const fragment of this.physicalFragments) {
      if (fragment.userData.collected) continue;
      const dist = fragment.position.distanceTo(new THREE.Vector3(pPos.x, 0.4, pPos.z));
      if (dist < 1.5) {
        this.collectPhysicalFragment(fragment);
        break;
      }
    }
  }

  collectPhysicalFragment(fragment) {
    fragment.userData.collected = true;
    const index = fragment.userData.index;
    
    // Animation
    const light = fragment.children.find(c => c instanceof THREE.PointLight);
    if (light) light.intensity = 5;
    
    setTimeout(() => {
      this.scene.remove(fragment);
      this.revealFragment(index);
      
      // Enable guidance to next spirit after collecting the first fragment
      if (index === 0) {
        this.guidanceActive = true;
        this.initGuidance();
      }
    }, 300);
    
    this.soundManager.playFragment();
    this.showNotification("Memory recovered from object");
  }

  initGuidance() {
    if (this.guideTrail) return;
    this.guideTrail = new GuideTrail(this.scene);
  }

  updateGuidance(dt) {
    if (!this.guidanceActive || !this.guideTrail) return;
    
    // Find closest ghost
    let closestGhost = null;
    let minDist = 999;
    const pPos = new THREE.Vector3(this.playerPosition.x, CONFIG.PLAYER_EYE_HEIGHT, this.playerPosition.z);
    
    for (const g of this.ghosts) {
      if (g.isAlive && !g.isVanishing) {
        const d = g.group.position.distanceTo(pPos);
        if (d < minDist) {
          minDist = d;
          closestGhost = g;
        }
      }
    }
    
    if (closestGhost) {
      this.guideTrail.update(dt, pPos, closestGhost.group.position.clone().add(new THREE.Vector3(0, 1, 0)));
      
      // If close to ghost, fade guidance (or just keep it on)
      if (minDist < 3) {
         this.guideTrail.points.material.opacity *= 0.8;
      }
    } else {
      this.guideTrail.update(dt, pPos, null); // Hide trail
    }
    
    // Stop guidance after a certain number of fragments found or time?
    if (this.gameState.fragmentsDiscovered.length > 2) {
      this.guidanceActive = false;
      this.guideTrail.destroy();
      this.guideTrail = null;
    }
  }

  playIntroSequence() {
    // Removed
  }
  
  toggleJournal(force) {
    if (this.gameState.isGameOver) return;
    
    this.isJournalOpen = force !== undefined ? force : !this.isJournalOpen;
    const el = document.getElementById('journal-overlay');
    const mobileControls = document.getElementById('mobile-controls');
    
    if (this.isJournalOpen) {
      this.currentJournalTab = 'memories'; // Reset to memories tab
      document.querySelectorAll('.journal-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'memories'));
      this.renderJournal();
      el.classList.add('show');
      if (document.pointerLockElement) document.exitPointerLock();
      this.soundManager.playFragment(); // Sound feedback
      
      // Hide mobile controls when journal is open
      if (this.isMobile && mobileControls) {
        mobileControls.style.display = 'none';
      }
    } else {
      el.classList.remove('show');
      if (!this.isMobile && !this.gameState.isPaused) this.renderer.domElement.requestPointerLock();
      
      // Show mobile controls when journal is closed
      if (this.isMobile && mobileControls) {
        mobileControls.style.display = 'flex';
      }
    }
  }

  renderJournal() {
    const entries = document.getElementById('journal-entries');
    const grid = document.getElementById('compendium-grid');
    const map = document.getElementById('map-container');
    
    entries.style.display = 'none';
    grid.classList.remove('active');
    map.style.display = 'none';

    if (this.currentJournalTab === 'memories') {
      entries.style.display = 'flex';
      this.renderMemories();
    } else if (this.currentJournalTab === 'compendium') {
      grid.classList.add('active');
      this.renderCompendium();
    } else if (this.currentJournalTab === 'map') {
      map.style.display = 'block';
      this.renderMap();
    }
  }

  renderMap() {
    const zones = document.querySelectorAll('.map-zone');
    
    // Calculate frequencies for heatmap scaling
    const zoneCounts = {};
    let maxCount = 0;
    
    this.gameState.sightings.forEach(s => {
      zoneCounts[s.zone] = (zoneCounts[s.zone] || 0) + 1;
      if (zoneCounts[s.zone] > maxCount) maxCount = zoneCounts[s.zone];
    });

    zones.forEach(z => {
      const zoneName = z.dataset.zone;
      const count = zoneCounts[zoneName] || 0;
      
      // Clear previous dots (keeping the label)
      const label = z.querySelector('span');
      z.innerHTML = '';
      if (label) z.appendChild(label);
      
      // Apply heatmap styling
      if (count > 0 && maxCount > 0) {
        const intensity = count / maxCount;
        // Warm amber heat glow for frequent zones
        z.style.backgroundColor = `rgba(255, 120, 40, ${intensity * 0.15})`;
        z.style.borderColor = `rgba(255, 170, 85, ${0.05 + intensity * 0.2})`;
      } else {
        z.style.backgroundColor = 'transparent';
        z.style.borderColor = 'rgba(255, 255, 255, 0.05)';
      }
      
      const zoneSightings = this.gameState.sightings.filter(s => s.zone === zoneName);
      
      zoneSightings.forEach(s => {
        const dot = document.createElement('div');
        let color = '#33cc88';
        if (s.type === 'YUREI') color = '#8899cc';
        if (s.type === 'ONRYO') color = '#cc3355';
        
        dot.style.cssText = `
          width: 6px; height: 6px; background: ${color}; border-radius: 50%;
          box-shadow: 0 0 5px ${color}; z-index: 2;
        `;
        z.appendChild(dot);
      });
    });
  }

  renderMemories() {
    const container = document.getElementById('journal-entries');
    container.innerHTML = '';
    
    CONFIG.MEMORY_FRAGMENTS.forEach((text, i) => {
      const isDiscovered = this.gameState.fragmentsDiscovered.includes(i);
      const isFinal = i === CONFIG.MEMORY_FRAGMENTS.length - 1;
      const entry = document.createElement('div');
      entry.className = `journal-entry ${isDiscovered ? '' : 'locked'}`;
      if (isFinal && isDiscovered) entry.style.borderColor = 'rgba(255,170,85,0.4)';
      
      entry.innerHTML = `
        <div class="entry-number" ${isFinal && isDiscovered ? 'style="color:#ffaa55"' : ''}>${isFinal ? '終' : String(i + 1).padStart(2, '0')}</div>
        <div class="entry-text" ${isFinal && isDiscovered ? 'style="color:#ffcc88"' : ''}>${isDiscovered ? text : '????????????????????????????????'}</div>
      `;
      container.appendChild(entry);
    });
  }

  renderCompendium() {
    const grid = document.getElementById('compendium-grid');
    grid.innerHTML = '';

    const manifests = [
      { key: 'HITODAMA', name: 'Hitodama', sub: 'The Flickering Spark', color: '#33cc88', count: this.gameState.capturedHitodamas, label: 'Captured' },
      { key: 'YUREI', name: 'Yūrei', sub: 'The Faint Echo', color: '#8899cc', count: this.gameState.purifiedYureis, label: 'Purified' },
      { key: 'ONRYO', name: 'Onryō', sub: 'The Raging Memory', color: '#cc3355', count: this.gameState.purifiedOnryos, label: 'Purified' }
    ];

    manifests.forEach(m => {
      const card = document.createElement('div');
      const isLocked = m.count === 0;
      card.className = `compendium-card ${isLocked ? 'card-locked' : ''}`;
      
      // Calculate lore text based on milestones
      let loreHTML = '';
      if (!isLocked) {
        const loreEntries = CONFIG.GHOST_LORE[m.key] || [];
        loreEntries.forEach(entry => {
          if (m.count >= entry.threshold) {
            loreHTML += `<p class="lore-unlocked">${entry.text}</p>`;
          }
        });
      }

      card.innerHTML = `
        <div class="portrait-frame">
          <div class="portrait-ghost" style="color: ${m.color}"></div>
          <div class="portrait-glitch"></div>
        </div>
        <div class="card-title">${m.name}</div>
        <div class="card-count">${m.label}: ${m.count}</div>
        <div class="card-lore">${loreHTML || (isLocked ? '' : 'More records required...')}</div>
      `;
      grid.appendChild(card);
    });
  }
  
  setupMobileControls() {
    const overlay = document.getElementById('mobile-controls');
    if (!overlay) return;
    // Don't show controls yet - they'll be shown when game starts
    overlay.style.display = 'none';
    
    const joystick = document.getElementById('joystick-area');
    const lookArea = document.getElementById('look-area');
    const shootBtn = document.getElementById('shoot-btn');
    const knob = document.getElementById('joystick-knob');
    let jCenter = { x: 0, y: 0 };
    let lookStart = null;
    
    // Joystick has higher z-index via CSS, so it captures touches in its area
    joystick.addEventListener('touchstart', (e) => {
      e.stopPropagation();
      const t = e.changedTouches[0];
      this.joystickTouchId = t.identifier;
      const r = joystick.getBoundingClientRect();
      jCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, { passive: true });
    
    joystick.addEventListener('touchmove', (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier !== this.joystickTouchId) continue;
        const dx = t.clientX - jCenter.x, dy = t.clientY - jCenter.y;
        const max = 45, dist = Math.min(Math.sqrt(dx*dx+dy*dy), max);
        const ang = Math.atan2(dy, dx);
        this.mobileMove.x = (dist/max)*Math.cos(ang);
        this.mobileMove.z = (dist/max)*Math.sin(ang);
        if (knob) knob.style.transform = `translate(${this.mobileMove.x*max}px,${this.mobileMove.z*max}px)`;
      }
    }, { passive: false });
    
    joystick.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joystickTouchId) {
          this.joystickTouchId = null;
          this.mobileMove.x = this.mobileMove.z = 0;
          if (knob) knob.style.transform = 'translate(0,0)';
        }
      }
    });
    
    lookArea.addEventListener('touchstart', (e) => {
      // Ignore touches in the joystick / shoot button areas
      const t = e.changedTouches[0];
      const jRect = joystick.getBoundingClientRect();
      const sRect = shootBtn.getBoundingClientRect();
      
      // Check if touch is in joystick zone (with padding)
      if (t.clientX < jRect.right + 20 && t.clientY > jRect.top - 20) return;
      // Check if touch is in shoot button zone
      if (t.clientX > sRect.left - 20 && t.clientY > sRect.top - 20) return;
      
      this.lookTouchId = t.identifier;
      lookStart = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    
    lookArea.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== this.lookTouchId || !lookStart) continue;
        this.yaw -= (t.clientX - lookStart.x) * CONFIG.MOUSE_SENSITIVITY * 1.5;
        this.pitch -= (t.clientY - lookStart.y) * CONFIG.MOUSE_SENSITIVITY * 1.5;
        this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch));
        lookStart = { x: t.clientX, y: t.clientY };
      }
    }, { passive: false });
    
    lookArea.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) { this.lookTouchId = null; lookStart = null; }
      }
    });
    
    shootBtn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.shoot(); }, { passive: false });
    document.getElementById('photo-btn').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.photograph(); }, { passive: false });
    document.getElementById('lure-btn').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.placeLure(); }, { passive: false });
    document.getElementById('journal-btn').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.toggleJournal(); }, { passive: false });
  }
  
  // ─── GAME FLOW ───
  async startGame(difficulty = 'echo') {
    this.gameState.reset(difficulty);
    this.gameState.isPaused = true; // Stay paused during cutscene
    this.gameState.updateFragmentDisplay();
    this.usePostProcessing = true;
    
    // Show mobile controls if on mobile
    if (this.isMobile) {
      const mobileControls = document.getElementById('mobile-controls');
      if (mobileControls) mobileControls.style.display = 'flex';
    }
    
    // Play cinematic sequence
    await this.playIntroSequence();
    
    this.gameState.isPaused = false;
    this.soundManager.startAmbient();
  }
  
  async playIntroSequence() {
    const overlay = document.getElementById('cutscene-overlay');
    const textEl = document.getElementById('cutscene-text');
    const glitch = document.getElementById('cutscene-glitch');
    
    overlay.style.display = 'flex';
    overlay.style.pointerEvents = 'auto'; // Capture clicks to skip
    this.isCutsceneActive = true;
    
    let skipIntro = false;
    const skipHandler = () => { skipIntro = true; };
    overlay.addEventListener('click', skipHandler, { once: true });
    
    // Position camera for cinematic shot
    this.camera.position.set(0, 4, 8);
    this.camera.lookAt(0, 1, -5);
    this.yaw = 0;
    this.pitch = -0.3;

    const phrases = [
      "The silence is heavy...",
      "The tea has gone cold...",
      "But the memories... they remain."
    ];

    for (let phrase of phrases) {
      if (skipIntro) break;
      textEl.textContent = phrase;
      textEl.style.opacity = '1';
      
      const glitchInterval = setInterval(() => {
        glitch.style.display = Math.random() > 0.9 ? 'block' : 'none';
        if (this.soundManager) this.soundManager.playEMF(220 + Math.random() * 880);
      }, 100);

      await new Promise(r => setTimeout(r, 2000));
      clearInterval(glitchInterval);
      glitch.style.display = 'none';
      textEl.style.opacity = '0';
      await new Promise(r => setTimeout(r, 800));
    }

    overlay.removeEventListener('click', skipHandler);
    overlay.style.pointerEvents = 'none';

    // Final Glitch & Transition
    glitch.style.display = 'block';
    glitch.style.background = 'white';
    if (this.soundManager) this.soundManager.playRealityShift();
    this.shakeIntensity = 0.5;
    
    await new Promise(r => setTimeout(r, 150));
    
    overlay.style.opacity = '0';
    overlay.style.transition = 'opacity 1s ease-out';
    
    setTimeout(() => {
      overlay.style.display = 'none';
      this.isCutsceneActive = false;
      this.showNarration("Restore what was lost.", 3);
    }, 1000);
  }
  
  restartGame(difficulty = 'echo') {
    this.ghosts.forEach(g => g.destroy());
    this.ghosts = [];
    
    if (this.projectiles) {
      this.projectiles.forEach(p => p.destroy());
      this.projectiles = [];
    }
    
    // Clean up spirit burst particles
    this.spiritParticles.forEach(sp => {
      this.scene.remove(sp.mesh);
      sp.mesh.geometry.dispose();
      sp.mesh.material.dispose();
    });
    this.spiritParticles = [];
    
    this.gameState.reset(difficulty);
    this.gameState.isPaused = false;
    this.playerPosition.set(0, 0, 0);
    this.yaw = 0; this.pitch = 0;
    this.ghostSpawnTimer = 0;
    this.realityTimer = CONFIG.REALITY_SHIFT_INTERVAL * 0.6;
    this.realmBlend = 0; this.realmTarget = 0;
    this.fragmentShowTimer = 0;
    this.nextFragmentIndex = 0;
    this.shiftWarningShown = false;
    this.secretEndingTriggered = false;
    this.isJournalOpen = false;
    document.getElementById('journal-overlay').classList.remove('show');
    
    this.soundManager.startAmbient();
    this.gameState.updateFragmentDisplay();
  }
  
  // ─── SHOOTING ───
  shoot() {
    if (this.gameState.isPaused || this.gameState.isGameOver) return;
    if (this.shootCooldown > 0) return;
    
    this.shootCooldown = CONFIG.SHOOT_COOLDOWN;
    this.gameState.shotsFired++;
    
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const origin = this.camera.position.clone().add(dir.clone().multiplyScalar(0.5));
    this.projectiles.push(new Projectile(this.scene, origin, dir));
    
    this.muzzleFlash.intensity = 3;
    this.shakeIntensity = 0.04;
    this.pitch += 0.012;
    
    this.soundManager.playShoot();
  }
  
  // ─── PHOTOGRAPH / CONTAINMENT ───
  photograph() {
    if (this.gameState.isPaused || this.gameState.isGameOver || this.isJournalOpen) return;
    if (this.photoCooldown > 0) return;

    this.photoCooldown = 1.0;
    this.soundManager.playShutter();
    
    // Flash effect
    const flash = document.getElementById('shutter-flash');
    flash.style.opacity = '0.9';
    setTimeout(() => flash.style.opacity = '0', 100);

    // Screen shake
    this.shakeIntensity = 0.08;

    // Check for Hitodama in crosshair
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    
    // We only care about Hitodama ghosts for this mechanic
    const hitodamas = this.ghosts.filter(g => g.isAlive && !g.isVanishing && g.typeName === 'HITODAMA');
    
    let captured = false;
    for (const ghost of hitodamas) {
      // Manual distance and angle check for more "camera-like" feel than just raycasting
      const ghostPos = ghost.getWorldPosition();
      const dirToGhost = ghostPos.clone().sub(this.camera.position).normalize();
      const cameraDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      
      const dot = cameraDir.dot(dirToGhost);
      const dist = this.camera.position.distanceTo(ghostPos);
      
      // If ghost is in front of camera (dot > 0.95) and within range
      if (dot > 0.96 && dist < 12) {
        if (ghost.isGlitching) {
          this.captureGhost(ghost);
          captured = true;
          break; // Capture one at a time
        } else {
          this.showNotification('Timing mismatch: Seal failed');
        }
      }
    }

    if (!captured) {
      // Optional: miss sound?
    }
  }

  captureGhost(ghost) {
    this.gameState.ghostsVanquished++;
    this.gameState.capturedHitodamas++;
    this.gameState.addCombo();
    
    // Record sighting
    this.recordSighting(ghost);
    
    const pts = this.gameState.addScore(ghost.type.points * 2); // Double points for capture
    this.gameState.reduceStress(CONFIG.KILL_STRESS_RELIEF * 2);
    this.soundManager.playVanquish();
    this.showFloatingText(ghost.getWorldPosition(), `CAPTURED +¥${pts}`, '#ffcc00');
    this.spawnSpiritBurst(ghost.getWorldPosition(), 0xffffff); // White burst for capture
    
    // Fragment logic (increased chance for capture)
    const nextIdx = this.gameState.fragmentsDiscovered.length;
    if (this.gameState.wave >= CONFIG.FRAGMENT_WAVE_GATES[nextIdx]) {
      if (Math.random() < 0.6) { // 60% fixed chance on capture
        this.revealFragment();
      }
    }

    ghost.vanish();
    this.showNotification('Spirit Contained');
  }

  recordSighting(ghost) {
    const pos = ghost.group.position;
    let zone = 'C'; // Default to Center Hall
    
    // Logic for 3x3 zones based on ROOM_WIDTH (22)
    // Coords from -11 to 11
    if (pos.z < -4) {
      if (pos.x < -4) zone = 'NW';
      else if (pos.x > 4) zone = 'NE';
      else zone = 'N';
    } else if (pos.z > 4) {
      if (pos.x < -4) zone = 'SW';
      else if (pos.x > 4) zone = 'SE';
      else zone = 'S';
    } else {
      if (pos.x < -4) zone = 'W';
      else if (pos.x > 4) zone = 'E';
      else zone = 'C';
    }

    this.gameState.sightings.push({ type: ghost.typeName, zone: zone });
  }

  // ─── GHOST SPAWNING ───
  spawnGhost() {
    if (this.gameState.bossActive) return; // No normal spawns during boss
    if (this.ghosts.filter(g => g.isAlive).length >= CONFIG.MAX_GHOSTS) return;
    
    let x, z;
    const half = CONFIG.ROOM_WIDTH / 2 - 1.5;

    // Use lure position if active
    if (this.gameState.lureActive && Math.random() < 0.6) {
      x = this.gameState.lurePosition.x + (Math.random() - 0.5) * 4;
      z = this.gameState.lurePosition.z + (Math.random() - 0.5) * 4;
      
      // Clamp to room bounds
      x = Math.max(-half, Math.min(half, x));
      z = Math.max(-half, Math.min(half, z));
    } else {
      const side = Math.floor(Math.random() * 4);
      switch (side) {
        case 0: x = -half; z = (Math.random()-0.5)*CONFIG.ROOM_DEPTH*0.8; break;
        case 1: x = half;  z = (Math.random()-0.5)*CONFIG.ROOM_DEPTH*0.8; break;
        case 2: x = (Math.random()-0.5)*CONFIG.ROOM_WIDTH*0.8; z = -half; break;
        default: x = (Math.random()-0.5)*CONFIG.ROOM_WIDTH*0.8; z = half;
      }
    }
    
    const types = Object.keys(CONFIG.GHOST_TYPES).filter(t => t !== 'BOSS');
    let ti = 0;
    
    // Wave-based spawn logic
    if (this.gameState.wave >= 2) ti = Math.floor(Math.random() * 2);
    if (this.gameState.wave >= 3) ti = Math.floor(Math.random() * 3);
    
    // LURE EFFECT: Significantly increase Hitodama spawn chance in lure zone
    if (this.gameState.lureActive) {
      const dist = new THREE.Vector3(x, 0, z).distanceTo(this.gameState.lurePosition);
      if (dist < 6 && Math.random() < CONFIG.LURE_BOOST) {
        ti = 2; // HITODAMA
      }
    }

    // Memory realm spawns significantly more Onryō (Elite) to guard fragments
    if (this.gameState.isInMemoryRealm) {
      if (Math.random() < 0.65) ti = 1; // 65% chance for Onryō during fracture
    }
    
    const ghost = new Ghost(this.scene, new THREE.Vector3(x, 0, z), types[ti], this.gameState.diffConfig ? this.gameState.diffConfig.ghost_speed_mult : 1);
    ghost.setRealmBlend(this.realmBlend);
    this.ghosts.push(ghost);
    
    // Trigger spawn glitch effect
    const intensity = ti === 1 ? 0.6 : 0.3; // Onryo (index 1) has higher glitch
    this.triggerGlobalGlitch(intensity, 0.4);
    
    // EMF burst sound on spawn
    this.soundManager.playEMF(300 + Math.random() * 200);
  }
  
  triggerGlobalGlitch(intensity, duration) {
    this.globalGlitchTimer = duration;
    this.globalGlitchIntensity = intensity;
  }
  
  // ─── COLLISIONS ───
  checkCollisions() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if (!proj.alive) continue;
      const pp = proj.getPosition();
      
      for (let j = this.ghosts.length - 1; j >= 0; j--) {
        const ghost = this.ghosts[j];
        if (!ghost.isAlive || ghost.isVanishing) continue;
        
        if (pp.distanceTo(ghost.getWorldPosition()) < CONFIG.GHOST_HIT_RADIUS) {
          proj.destroy();
          this.projectiles.splice(i, 1);
          this.gameState.shotsHit++;
          this.soundManager.playHit();
          
          if (ghost.takeDamage()) {
            // Ghost vanquished!
            this.gameState.ghostsVanquished++;
            
            // Record sighting
            this.recordSighting(ghost);
            
            // Track purification types
            if (ghost.typeName === 'YUREI') this.gameState.purifiedYureis++;
            else if (ghost.typeName === 'ONRYO') this.gameState.purifiedOnryos++;
            else if (ghost.typeName === 'HITODAMA') this.gameState.capturedHitodamas++; 
            this.gameState.addCombo();
            const pts = this.gameState.addScore(ghost.type.points);
            this.gameState.reduceStress(CONFIG.KILL_STRESS_RELIEF * (ghost.typeName === 'BOSS' ? 10 : 1));
            this.soundManager.playVanquish();
            this.soundManager.playCombo(this.gameState.combo);
            this.showFloatingText(ghost.getWorldPosition(), `+¥${pts}`, '#6bffb8');
            
            // Spawn spirit burst particles
            this.spawnSpiritBurst(ghost.getWorldPosition(), ghost.type.color);
            if (ghost.typeName === 'BOSS') {
              for(let i=0; i<5; i++) setTimeout(() => this.spawnSpiritBurst(ghost.getWorldPosition(), 0xff00ff), i * 200);
            }

            if (ghost.typeName === 'BOSS') {
              this.gameState.bossActive = false;
              this.gameState.bossDefeated = true;
              document.getElementById('boss-ui').style.display = 'none';
              this.showNarration("The final seal is broken. The truth revealed.", 5);
              this.revealFragment(); // Now reveal the last one
              this.realityTimer = 10; // Resume normal reality shift after a bit
              this.shakeIntensity = 0.5;
            } else {
              // Fragment Drop Logic — Gated by wave and ghost type
              const nextIdx = this.gameState.fragmentsDiscovered.length;
              const requiredWave = CONFIG.FRAGMENT_WAVE_GATES[nextIdx];
              
              // Only drop if wave requirement met (prevents late-game spoilers early on)
              if (this.gameState.wave >= requiredWave && nextIdx < CONFIG.MEMORY_FRAGMENTS.length) {
                
                // Base chance from ghost type
                let dropChance = CONFIG.FRAGMENT_DROP_CHANCE[ghost.typeName] || 0.15;
                
                // Boost chance significantly in Memory Realm
                if (this.gameState.isInMemoryRealm) dropChance *= 1.5;
                
                // Difficulty multiplier
                dropChance *= (this.gameState.diffConfig ? this.gameState.diffConfig.drop_chance_mult : 1);
                
                if (Math.random() < dropChance) {
                  this.revealFragment();
                }
              }
            }
            
            // Check for secret ending
            this.checkSecretEnding();
          } else {
             // If Boss takes damage but doesn't die, update UI
             if (ghost.typeName === 'BOSS') {
                const pct = (ghost.health / CONFIG.GHOST_TYPES.BOSS.health) * 100;
                document.getElementById('boss-health-bar').style.width = `${pct}%`;
             }
          }
          break;
        }
      }
    }
  }
  
  // ─── SECRET ENDING ───
  checkSecretEnding() {
    if (this.secretEndingTriggered) return;
    if (this.gameState.fragmentsDiscovered.length >= this.gameState.totalFragments) {
      this.secretEndingTriggered = true;
      // Trigger the secret ending with a delay for dramatic effect
      setTimeout(() => {
        this.showNarration('All memories have been recovered...', 4);
        this.shakeIntensity = 0.3;
        this.soundManager.playFragment();
      }, 500);
      setTimeout(() => {
        this.triggerSecretEnding();
      }, 3500);
    }
  }
  
  triggerSecretEnding() {
    this.soundManager.stopAmbient();
    // Instead of showing the secret ending overlay directly,
    // we trigger game over which will now show the Truth Summary first.
    this.gameState.gameOver('survived');
  }

  // Actual secret ending presentation called after Truth Summary is closed
  showFinalSecretEnding() {
    const el = document.getElementById('secret-ending');
    el.style.display = 'flex';
    // Trigger opacity transition
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        el.classList.add('show');
      });
    });
    
    this.soundManager.playSecretEnding();
  }
  
  // ─── REALITY FRACTURE ───
  updateRealityShift(deltaTime) {
    this.realityTimer -= deltaTime;
    
    // Warning before shift
    if (this.realityTimer < 3 && !this.shiftWarningShown) {
      this.shiftWarningShown = true;
      this.showNarration('Reality fractures...', 2.5);
    }
    
    if (this.realityTimer <= 0) {
      if (!this.gameState.isInMemoryRealm) {
        this.gameState.isInMemoryRealm = true;
        this.realmTarget = 1;
        this.gameState.memoryRealmTimer = CONFIG.SHIFT_DURATION;
        this.realityTimer = CONFIG.SHIFT_DURATION;
        this.shiftWarningShown = false;
        this.gameState.addStress(CONFIG.SHIFT_STRESS_BOOST);
        this.soundManager.playRealityShift();
        this.shakeIntensity = 0.2;
        this.showNarration('The past bleeds through.', 3);
      } else {
        this.gameState.isInMemoryRealm = false;
        this.realmTarget = 0;
        this.realityTimer = CONFIG.REALITY_SHIFT_INTERVAL;
        this.shiftWarningShown = false;
        this.soundManager.playRealityShift();
        this.shakeIntensity = 0.12;
        this.showNarration('You return to the present.', 2);
      }
    }
    
    // Smooth blend between realms
    const blendSpeed = 1.5 * deltaTime;
    if (this.realmBlend < this.realmTarget) {
      this.realmBlend = Math.min(this.realmTarget, this.realmBlend + blendSpeed);
    } else if (this.realmBlend > this.realmTarget) {
      this.realmBlend = Math.max(this.realmTarget, this.realmBlend - blendSpeed);
    }
    
    this.applyRealmVisuals();
  }
  
  applyRealmVisuals() {
    const b = this.realmBlend;
    
    // Blend material colors
    this.realmMaterials.forEach(rm => {
      const c1 = new THREE.Color(rm.present);
      const c2 = new THREE.Color(rm.memory);
      rm.mat.color.copy(c1).lerp(c2, b);
    });
    
    // Fog
    const fogPresent = new THREE.Color(CONFIG.COLORS.FOG);
    const fogMemory = new THREE.Color(CONFIG.COLORS.MEM_FOG);
    this.scene.fog.color.copy(fogPresent).lerp(fogMemory, b);
    this.scene.background.copy(fogPresent).lerp(fogMemory, b);
    this.scene.fog.density = 0.055 - b * 0.015;
    
    // Lighting shift
    const lightPresent = new THREE.Color(0xaaccff);
    const lightMemory = new THREE.Color(0xffcc88);
    this.mainLight.color.copy(lightPresent).lerp(lightMemory, b);
    this.mainLight.intensity = 0.6 + b * 0.4;
    
    this.cornerLights.forEach(l => {
      const cp = new THREE.Color(0x3344aa);
      const cm = new THREE.Color(0x886633);
      l.color.copy(cp).lerp(cm, b);
      l.intensity = 0.25 + b * 0.2;
    });
    
    this.ambient.color.copy(new THREE.Color(0x1a1a2e)).lerp(new THREE.Color(0x2e2418), b);
    this.ambient.intensity = 0.45 + b * 0.15;
    
    // Exposure
    this.renderer.toneMappingExposure = 1.6 + b * 0.4;
    
    // Ghost realm blend
    this.ghosts.forEach(g => {
      if (g.isAlive && !g.isVanishing) g.setRealmBlend(b);
    });
    
    // Lantern lights (environment)
    this.lanternLights.forEach(l => {
      l.intensity = 1.0 + b * 0.5 + Math.sin(Date.now() * 0.004) * 0.15;
    });
    
    // Post-processing: Chromatic aberration increases during realm shift and high stress
    if (this.chromaticEffect) {
      const stressFactor = Math.max(0, (this.gameState.stress - 0.6) * 0.05);
      const abStrength = b * 0.003 + this.shakeIntensity * 0.01 + stressFactor;
      this.chromaticEffect.offset.set(abStrength, abStrength * 0.7);
    }
    
    // Bloom intensifies in memory realm and pulses when stressed
    if (this.bloomEffect) {
      const stressPulse = this.gameState.stress > 0.75 ? Math.sin(Date.now() * 0.01) * 0.5 : 0;
      this.bloomEffect.intensity = 1.2 + b * 0.8 + stressPulse;
    }
    
    // Vignette darkens during stress and realm shifts
    if (this.vignetteEffect) {
      this.vignetteEffect.darkness = 0.6 + b * 0.2 + this.gameState.stress * 0.3;
    }
    
    // Audio filter sweep during realm shift + stress muffle
    this.soundManager.setRealmBlend(b, this.gameState.stress);
  }
  
  // ─── MEMORY FRAGMENTS ───
  revealFragment(specificIndex) {
    const idx = specificIndex !== undefined ? specificIndex : this.nextFragmentIndex % CONFIG.MEMORY_FRAGMENTS.length;
    
    // Check if we should spawn the Boss instead of revealing the final fragment immediately
    if (idx === CONFIG.MEMORY_FRAGMENTS.length - 1 && !this.gameState.bossActive && !this.gameState.bossDefeated) {
      this.spawnBoss();
      return;
    }

    if (this.gameState.discoverFragment(idx)) {
      this.showNarration(CONFIG.MEMORY_FRAGMENTS[idx], 5);
      this.showNotification('Journal Updated (J)');
      this.soundManager.playFragment();
      if (specificIndex === undefined) this.nextFragmentIndex++;
      else if (specificIndex === this.nextFragmentIndex) this.nextFragmentIndex++;
    }
  }

  spawnBoss() {
    if (this.gameState.bossActive) return;
    
    this.gameState.bossActive = true;
    this.showNarration("The restaurant's sorrow manifests...", 4);
    this.soundManager.playRealityShift();
    this.shakeIntensity = 0.4;
    
    // Shift to memory realm permanently until boss is dead?
    this.gameState.isInMemoryRealm = true;
    this.realmTarget = 1;
    this.realityTimer = 9999; // Stop normal shifts
    
    const x = 0;
    const z = -CONFIG.ROOM_DEPTH / 2 + 3; // Near the Torii gate
    const boss = new Ghost(this.scene, new THREE.Vector3(x, 0, z), 'BOSS', this.gameState.diffConfig ? this.gameState.diffConfig.ghost_speed_mult : 1);
    boss.setRealmBlend(1);
    this.ghosts.push(boss);
    
    this.showNotification('CRITICAL MANIFESTATION DETECTED');
    document.getElementById('boss-ui').style.display = 'flex';
    document.getElementById('boss-health-bar').style.width = '100%';
    
    // Dramatic sting
    if (this.soundManager.playBossManifestation) {
      this.soundManager.playBossManifestation();
    } else if (this.soundManager.playHorrorSting) {
      this.soundManager.playHorrorSting();
    }
  }
  
  // ─── UI EFFECTS ───
  showNotification(text) {
    const container = document.getElementById('notification-area');
    const el = document.createElement('div');
    el.className = 'notification';
    el.textContent = text;
    container.appendChild(el);
    
    setTimeout(() => {
      el.classList.add('fade-out');
      setTimeout(() => el.remove(), 500);
    }, 4000);
  }

  showFloatingText(position, text, color) {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = `
      position:fixed; color:${color}; font-size:18px; font-weight:700;
      font-family:'Noto Sans JP',sans-serif; pointer-events:none; z-index:20;
      text-shadow:0 0 12px ${color}80; transition:all 1s ease-out;
    `;
    const sp = position.clone().project(this.camera);
    const x = (sp.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-sp.y * 0.5 + 0.5) * window.innerHeight;
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.style.top = `${y - 70}px`; el.style.opacity = '0'; });
    setTimeout(() => el.remove(), 1000);
  }
  
  showNarration(text, duration) {
    const el = document.getElementById('narration');
    el.textContent = text;
    el.style.opacity = '1';
    this.fragmentShowTimer = duration;
  }
  
  // ─── PLAYER ───
  updatePlayer(dt) {
    let mx = 0, mz = 0;
    const fwd = new THREE.Vector3(0,0,-1).applyAxisAngle(new THREE.Vector3(0,1,0), this.yaw);
    const rgt = new THREE.Vector3(1,0,0).applyAxisAngle(new THREE.Vector3(0,1,0), this.yaw);
    
    if (this.isMobile) {
      mx = fwd.x * (-this.mobileMove.z) + rgt.x * this.mobileMove.x;
      mz = fwd.z * (-this.mobileMove.z) + rgt.z * this.mobileMove.x;
    } else {
      if (this.keys['KeyW']||this.keys['ArrowUp']) { mx+=fwd.x; mz+=fwd.z; }
      if (this.keys['KeyS']||this.keys['ArrowDown']) { mx-=fwd.x; mz-=fwd.z; }
      if (this.keys['KeyA']||this.keys['ArrowLeft']) { mx-=rgt.x; mz-=rgt.z; }
      if (this.keys['KeyD']||this.keys['ArrowRight']) { mx+=rgt.x; mz+=rgt.z; }
    }
    
    const mag = Math.sqrt(mx*mx+mz*mz);
    if (mag > 0) { mx /= mag; mz /= mag; }
    
    this.playerPosition.x += mx * CONFIG.PLAYER_MOVE_SPEED * dt;
    this.playerPosition.z += mz * CONFIG.PLAYER_MOVE_SPEED * dt;
    
    const bound = CONFIG.ROOM_WIDTH / 2 - 0.5;
    this.playerPosition.x = Math.max(-bound, Math.min(bound, this.playerPosition.x));
    this.playerPosition.z = Math.max(-bound, Math.min(bound, this.playerPosition.z));
  }
  
  updateEMF(dt) {
    let minDist = CONFIG.EMF_RANGE;
    
    this.ghosts.forEach(g => {
      if (!g.isAlive || g.isVanishing) return;
      const d = g.group.position.distanceTo(this.playerPosition);
      if (d < minDist) minDist = d;
    });

    const level = minDist < CONFIG.EMF_RANGE ? Math.max(1, Math.ceil((1 - minDist / CONFIG.EMF_RANGE) * 5)) : 0;
    
    // Update LEDs
    const leds = document.querySelectorAll('.emf-led');
    leds.forEach((led, i) => {
      led.classList.toggle('on', (i + 1) <= level);
    });

    // Sound Beeps
    if (level > 0) {
      if (this.emfBeepTimer <= 0) {
        const rate = (level / 5) * CONFIG.EMF_MAX_BEEP_RATE;
        this.emfBeepTimer = 1 / Math.max(1, rate);
        this.soundManager.playEMF(440 + level * 220);
      }
      this.emfBeepTimer -= dt;
    } else {
      this.emfBeepTimer = 0;
    }
  }

  // ─── CAMERA ───
  updateCamera() {
    if (this.isCutsceneActive) return; // Cutscene controls camera separately
    
    this.camera.position.set(this.playerPosition.x, CONFIG.PLAYER_EYE_HEIGHT, this.playerPosition.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    
    // Head bob while moving
    const isMoving = this.isMobile 
      ? (Math.abs(this.mobileMove.x) > 0.1 || Math.abs(this.mobileMove.z) > 0.1)
      : (this.keys['KeyW'] || this.keys['KeyS'] || this.keys['KeyA'] || this.keys['KeyD']);
    if (isMoving) {
      const bobTime = Date.now() * 0.005;
      this.camera.position.y += Math.sin(bobTime) * 0.025;
      this.camera.position.x += Math.cos(bobTime * 0.5) * 0.008;
    }
    
    // Shake
    if (this.shakeIntensity > 0) {
      this.camera.position.x += (Math.random()-0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random()-0.5) * this.shakeIntensity;
      this.shakeIntensity *= 0.88;
      if (this.shakeIntensity < 0.001) this.shakeIntensity = 0;
    }
    
    // Stress shake
    const ss = this.gameState.stress * CONFIG.CAMERA_SHAKE_AMOUNT;
    if (ss > 0.001) {
      this.camera.position.x += (Math.random()-0.5) * ss;
      this.camera.position.y += (Math.random()-0.5) * ss;
    }
    
    // Muzzle flash decay
    this.muzzleFlash.intensity *= 0.65;
    
    // Player Lantern flicker
    let proximityFlicker = 0;
    this.ghosts.forEach(g => {
      if (g.isAlive && !g.isVanishing) {
        const d = g.group.position.distanceTo(this.playerPosition);
        if (d < 6) proximityFlicker = Math.max(proximityFlicker, (1 - d / 6));
      }
    });

    const lPulse = 0.9 + Math.sin(Date.now() * 0.015) * (0.12 + proximityFlicker * 0.3) + Math.random() * (0.05 + proximityFlicker * 0.2);
    this.lanternLight.intensity = (4.5 + proximityFlicker * 3.0) * lPulse;
    this.lanternLight.position.x = 0.4 + Math.sin(Date.now() * 0.003) * 0.02; // Slight sway
    this.lanternLight.position.y = -0.4 + Math.cos(Date.now() * 0.004) * 0.02;
    
    // Main light flicker
    this.mainLight.intensity = 1.2 + Math.sin(Date.now()*0.003)*0.05 + Math.sin(Date.now()*0.011)*0.02;
  }
  
  // ─── MAIN UPDATE ───
  update(dt) {
    if (this.isJournalOpen) return;
    
    this.updateCamera();
    this.updateRealityShift(dt);
    
    if (this.gameState.isGameOver) { this.soundManager.stopAmbient(); return; }
    if (this.gameState.isPaused && !this.isCutsceneActive) return; // Allow update during cutscene
    
    this.gameState.updateTimer(dt);
    
    this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    this.photoCooldown = Math.max(0, this.photoCooldown - dt);
    
    // Lure update
    this.gameState.lureCooldown = Math.max(0, this.gameState.lureCooldown - dt);
    if (this.gameState.lureActive) {
      this.gameState.lureTimer -= dt;
      this.updateLureVFX(dt);
      
      // Visuals
      const intensity = 0.5 + Math.sin(Date.now() * 0.01) * 0.2;
      this.lureLight.intensity = 2 * intensity;
      
      const pct = (this.gameState.lureTimer / CONFIG.LURE_DURATION) * 100;
      document.getElementById('lure-bar').style.width = `${pct}%`;

      if (this.gameState.lureTimer <= 0) {
        this.gameState.lureActive = false;
        this.lureGroup.visible = false;
        document.getElementById('lure-indicator').style.display = 'none';
        this.showNotification('Incense faded');
      }
    }
    
    // Viewfinder logic
    const v = document.getElementById('viewfinder');
    let hitoInSight = false;
    const cameraDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);

    for (const g of this.ghosts) {
      if (g.isAlive && !g.isVanishing && g.typeName === 'HITODAMA') {
        const d = g.getWorldPosition().clone().sub(this.camera.position).normalize();
        const dist = g.getWorldPosition().distanceTo(this.camera.position);
        if (cameraDir.dot(d) > 0.96 && dist < 12) {
          hitoInSight = true;
          break;
        }
      }
    }

    if (hitoInSight) {
      v.classList.add('active');
      const text = document.getElementById('viewfinder-text');
      // If glitching, highlight text
      const hito = this.ghosts.find(g => g.isAlive && !g.isVanishing && g.typeName === 'HITODAMA' && g.isGlitching);
      if (hito) {
        text.textContent = 'Spirit Seal: ALIGNED';
        text.style.color = '#ffcc00';
      } else {
        text.textContent = 'Spirit Seal: TRACKING';
        text.style.color = '';
      }
    } else {
      v.classList.remove('active');
    }
    
    this.updatePlayer(dt);
    this.updateCatScare(dt);
    
    // EMF Logic
    this.updateEMF(dt);
    
    // Ghost spawning
    this.ghostSpawnTimer += dt;
    const interval = Math.max(
      CONFIG.GHOST_MIN_SPAWN_INTERVAL,
      (CONFIG.GHOST_SPAWN_INTERVAL - (this.gameState.wave - 1) * 0.4) * (this.gameState.diffConfig ? this.gameState.diffConfig.ghost_spawn_mult : 1)
    );
    if (this.ghostSpawnTimer >= interval) {
      this.spawnGhost();
      this.ghostSpawnTimer = 0;
    }
    
    // Update ghosts
    const pPos = new THREE.Vector3(this.playerPosition.x, CONFIG.PLAYER_EYE_HEIGHT, this.playerPosition.z);
    
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      const canAttack = g.update(dt, pPos);
      
      if (!g.isAlive) { this.ghosts.splice(i, 1); continue; }
      
      if (canAttack) {
        this.gameState.addStress(g.attack());
        this.shakeIntensity = 0.15;
        this.hitFlashAlpha = 0.4;
        this.soundManager.playDamage();
      }
      
      // Proximity stress
      const d = g.getWorldPosition().distanceTo(pPos);
      if (d < 5 && !g.isVanishing) {
        this.gameState.addStress(CONFIG.GHOST_PROXIMITY_STRESS * dt * (1 - d / 5));
      }
    }
    
    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      this.projectiles[i].update(dt);
      if (!this.projectiles[i].alive) this.projectiles.splice(i, 1);
    }
    
    this.checkCollisions();
    
    // Particles
    this.updateDustParticles(dt);
    this.updateSpiritParticles(dt);
    this.updateFlocks(dt);
    
    // Ambient stress
    this.gameState.addStress(CONFIG.AMBIENT_STRESS_RATE * dt);
    
    // Recovery when safe
    const nearby = this.ghosts.filter(g => g.isAlive && !g.isVanishing && g.getWorldPosition().distanceTo(pPos) < 6);
    if (nearby.length === 0) this.gameState.reduceStress(CONFIG.STRESS_RECOVERY_RATE * dt);
    
    // Hit flash
    if (this.hitFlashAlpha > 0) {
      this.hitFlashAlpha *= 0.90;
      if (this.hitFlashAlpha < 0.01) this.hitFlashAlpha = 0;
    }
    document.getElementById('hit-flash').style.opacity = this.hitFlashAlpha;
    
    // Narration timer
    if (this.fragmentShowTimer > 0) {
      this.fragmentShowTimer -= dt;
      if (this.fragmentShowTimer <= 0) {
        document.getElementById('narration').style.opacity = '0';
      }
    }

    // Interaction Prompt
    const promptEl = document.getElementById('interaction-prompt');
    let showingPrompt = false;
    if (!this.gameState.isPaused && !this.gameState.isGameOver) {
      const pPos = new THREE.Vector3(this.playerPosition.x, 0.4, this.playerPosition.z);
      for (const fragment of this.physicalFragments) {
        if (fragment.userData.collected) continue;
        if (fragment.position.distanceTo(pPos) < 1.5) {
          showingPrompt = true;
          break;
        }
      }
    }
    promptEl.style.display = showingPrompt ? 'flex' : 'none';

    // Guidance Update
    if (this.guidanceActive) {
      this.updateGuidance(dt);
    }

    // UI Glitch effect during high stress or ghost spawn
    const ui = document.getElementById('ui-overlay');
    const glitchOverlay = document.getElementById('glitch-overlay');
    const glitchBars = document.querySelectorAll('.glitch-bar');
    
    const stressLvl = this.gameState.stress;
    let glitchFactor = 0;
    
    // Base stress glitching
    if (stressLvl > 0.4) {
      glitchFactor = (stressLvl - 0.4) * 0.4;
    }
    
    // Add spawn glitch intensity
    if (this.globalGlitchTimer > 0) {
      glitchFactor = Math.max(glitchFactor, this.globalGlitchIntensity);
      this.globalGlitchTimer -= dt;
    }
    
    if (glitchFactor > 0.05) {
      const p = Math.random();
      if (p < glitchFactor) {
        // Screen-wide flicker
        glitchOverlay.style.display = 'block';
        glitchOverlay.style.opacity = Math.random() * glitchFactor * 0.5;
        
        // Random bars
        glitchBars.forEach(bar => {
          bar.style.display = Math.random() > 0.6 ? 'block' : 'none';
          bar.style.top = `${Math.random() * 100}%`;
          bar.style.height = `${Math.random() * 12}px`;
          bar.style.opacity = Math.random() * 0.4;
        });

        // UI Shifting
        const jitter = (Math.random() - 0.5) * glitchFactor * 80;
        ui.style.transform = `translate(${jitter}px, ${jitter * 0.3}px)`;
        ui.style.filter = `hue-rotate(${jitter * 4}deg) brightness(${1 + (Math.random()-0.5)*0.3})`;
        
        // Chromatic Burst
        if (this.chromaticEffect) {
           this.chromaticEffect.offset.set(jitter * 0.002, 0);
        }
      } else {
        glitchOverlay.style.display = 'none';
        ui.style.transform = 'translate(0,0)';
        ui.style.filter = 'drop-shadow(0 0 5px rgba(255,170,85,0.2))';
      }
    } else {
      glitchOverlay.style.display = 'none';
      ui.style.transform = 'translate(0,0)';
      ui.style.filter = 'drop-shadow(0 0 5px rgba(255,170,85,0.2))';
    }
    
    // Realm indicator with pulse animation
    const realmEl = document.getElementById('realm-indicator');
    if (this.gameState.isInMemoryRealm) {
      realmEl.textContent = '記 憶 — MEMORY';
      const pulse = 0.7 + Math.sin(Date.now() * 0.003) * 0.3;
      realmEl.style.opacity = `${pulse}`;
      realmEl.style.color = '#ffaa55';
    } else if (this.realmBlend > 0.05) {
      realmEl.style.opacity = `${this.realmBlend}`;
    } else {
      realmEl.style.opacity = '0';
    }

    // Tea cup rattle — environmental interaction
    this.teaCups.forEach(cup => {
      let rattle = 0;
      // Rattle during reality shift
      if (this.realmBlend > 0.1 && this.realmBlend < 0.9) rattle = 0.005;
      
      // Rattle when ghost is nearby
      this.ghosts.forEach(g => {
        if (!g.isAlive || g.isVanishing) return;
        const dist = g.group.position.distanceTo(cup.position);
        if (dist < 2.5) rattle = Math.max(rattle, (1 - dist / 2.5) * 0.015);
      });

      if (rattle > 0) {
        cup.position.x = cup.userData.originalPosition.x + (Math.random() - 0.5) * rattle;
        cup.position.z = cup.userData.originalPosition.z + (Math.random() - 0.5) * rattle;
        cup.rotation.z = (Math.random() - 0.5) * rattle * 5;
      } else {
        cup.position.copy(cup.userData.originalPosition);
        cup.rotation.z = 0;
      }
    });
  }
  
  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.update(dt);
    
    // Render with post-processing if enabled
    if (this.usePostProcessing && this.composer) {
      this.composer.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
  
  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.composer) {
      this.composer.setSize(window.innerWidth, window.innerHeight);
    }
  }

  // ─── LIGHT FLOCK ───
  spawnLightFlock() {
    if (this.flocks.length >= 2) return; // Limit active flocks
    
    // Choose start/end points at room boundaries
    const half = CONFIG.ROOM_WIDTH / 2 - 2;
    const start = new THREE.Vector3((Math.random() - 0.5) * CONFIG.ROOM_WIDTH * 0.8, 1.5 + Math.random() * 2, (Math.random() > 0.5 ? -half : half));
    const target = new THREE.Vector3((Math.random() - 0.5) * CONFIG.ROOM_WIDTH * 0.8, 1.5 + Math.random() * 2, (start.z > 0 ? -half : half));
    
    const flock = new LightFlock(this.scene, start, target);
    this.flocks.push(flock);
    
    // Shimmering sound
    if (this.soundManager.synths.shimmer) {
      const notes = ['C5', 'E5', 'G5', 'B5'];
      this.soundManager.synths.shimmer.triggerAttack(notes);
      setTimeout(() => {
        if (this.soundManager.synths.shimmer) this.soundManager.synths.shimmer.triggerRelease(notes);
      }, 6000);
    }
  }

  updateFlocks(dt) {
    const pPos = this.playerPosition.clone();
    pPos.y = CONFIG.PLAYER_EYE_HEIGHT;
    
    for (let i = this.flocks.length - 1; i >= 0; i--) {
      const f = this.flocks[i];
      f.update(dt);
      
      // Proximity stress from the flock
      const dist = f.group.position.distanceTo(pPos);
      if (dist < 4) {
        this.gameState.addStress(0.015 * (1 - dist/4) * dt);
        if (Math.random() < 0.05) this.shakeIntensity = 0.005;
      }
      
      if (f.finished) {
        f.destroy();
        this.flocks.splice(i, 1);
      }
    }
    
    // Random spawn chance
    if (Math.random() < 0.002 && !this.gameState.bossActive) {
      this.spawnLightFlock();
    }
  }

  updateCatScare(dt) {
    if (this.gameState.isPaused || this.gameState.isGameOver || this.isCutsceneActive) return;

    if (this.activeCat) {
      if (!this.activeCat.update(dt)) {
        this.activeCat.destroy();
        this.activeCat = null;
        this.catScareTimer = 45 + Math.random() * 90; // Next scare in 45-135s
      }
      return;
    }

    this.catScareTimer -= dt;
    if (this.catScareTimer <= 0) {
      this.triggerCatScare();
    }
  }

  triggerCatScare() {
    // Determine spawn position relative to player
    const camDir = new THREE.Vector3(0,0,-1).applyQuaternion(this.camera.quaternion);
    const right = new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion);
    
    // Spawn off to the side, then leap across
    const side = Math.random() > 0.5 ? 1 : -1;
    const start = this.camera.position.clone()
      .add(camDir.clone().multiplyScalar(1.5))
      .add(right.clone().multiplyScalar(3 * side));
    start.y = 0;
    
    const target = this.camera.position.clone()
      .add(camDir.clone().multiplyScalar(2.0))
      .add(right.clone().multiplyScalar(-4 * side));
    target.y = 0;

    this.activeCat = new GhostCat(this.scene, start, target);
    this.soundManager.playCatScreech();
    this.shakeIntensity = 0.1;
  }
}

class GhostCat {
  constructor(scene, start, target) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.start = start;
    this.target = target;
    this.time = 0;
    this.duration = 0.8; // Quick leap
    
    // Simple black cat mesh
    const mat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    
    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.5), mat);
    this.group.add(body);
    
    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), mat);
    head.position.set(0, 0.15, 0.25);
    this.group.add(head);
    
    // Ears
    [[-0.06, 0.3, 0.25], [0.06, 0.3, 0.25]].forEach(p => {
       const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 4), mat);
       ear.position.set(...p);
       this.group.add(ear);
    });

    // Eyes - Glowing yellow
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    [[-0.05, 0.18, 0.35], [0.05, 0.18, 0.35]].forEach(p => {
       const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 4, 4), eyeMat);
       eye.position.set(...p);
       this.group.add(eye);
    });

    // Tail
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4), mat);
    tail.position.set(0, 0.1, -0.4);
    tail.rotation.x = Math.PI/4;
    this.group.add(tail);

    this.group.position.copy(start);
    this.group.lookAt(target);
    this.scene.add(this.group);
  }

  update(dt) {
    this.time += dt;
    const p = this.time / this.duration;
    if (p > 1) return false;

    // Leap arc
    this.group.position.lerpVectors(this.start, this.target, p);
    this.group.position.y = Math.sin(p * Math.PI) * 1.5;
    
    // Tumbling / Frantic rotation
    this.group.rotation.x += dt * 10;
    
    return true;
  }

  destroy() {
    this.scene.remove(this.group);
    this.group.children.forEach(c => {
       if (c.geometry) c.geometry.dispose();
       if (c.material) c.material.dispose();
    });
  }
}

class LightFlock {
  constructor(scene, start, target) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.copy(start);
    this.target = target;
    this.finished = false;
    this.timer = 0;
    this.duration = 8 + Math.random() * 4;
    
    // Create flock particles
    const count = 15 + Math.floor(Math.random() * 15);
    this.particles = [];
    
    const geo = new THREE.SphereGeometry(0.04, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ 
      color: 0x88ccff, 
      transparent: true, 
      opacity: 0.6,
      blending: THREE.AdditiveBlending 
    });
    
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.set((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5);
      
      const light = new THREE.PointLight(0x88ccff, 0.2, 2);
      m.add(light);
      
      m.userData = {
        offset: m.position.clone(),
        speed: 1 + Math.random() * 2,
        phase: Math.random() * Math.PI * 2
      };
      
      this.group.add(m);
      this.particles.push(m);
    }
    
    this.scene.add(this.group);
  }
  
  update(dt) {
    this.timer += dt;
    const p = this.timer / this.duration;
    
    if (p >= 1) { this.finished = true; return; }
    
    // Smooth movement across room
    const start = this.group.position.clone();
    this.group.position.lerp(this.target, dt * 0.4);
    
    // Internal "flocking" swirl
    const time = Date.now() * 0.001;
    this.particles.forEach(m => {
      const d = m.userData;
      m.position.x = d.offset.x + Math.sin(time * d.speed + d.phase) * 0.6;
      m.position.y = d.offset.y + Math.cos(time * d.speed * 0.7 + d.phase) * 0.6;
      m.position.z = d.offset.z + Math.sin(time * d.speed * 1.3 + d.phase) * 0.6;
      
      // Flickering opacity
      m.material.opacity = (0.3 + Math.sin(time * 5 + d.phase) * 0.3) * (1 - p);
    });
    
    // Fade out flock light
    this.group.scale.setScalar(1 - p * 0.5);
  }
  
  destroy() {
    this.group.children.forEach(c => {
      if (c.material) c.material.dispose();
      if (c.geometry) c.geometry.dispose();
    });
    this.scene.remove(this.group);
  }
}

class GuideTrail {
  constructor(scene) {
    this.scene = scene;
    this.count = 25;
    this.geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(this.count * 3);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    
    this.material = new THREE.PointsMaterial({
      color: 0x88ccff,
      size: 0.12,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
    
    this.particleData = Array.from({ length: this.count }, (_, i) => ({
      progress: i / this.count,
      speed: 0.4 + Math.random() * 0.4,
      offset: new THREE.Vector3((Math.random()-0.5)*0.2, (Math.random()-0.5)*0.2, (Math.random()-0.5)*0.2)
    }));
  }

  update(dt, startPos, targetPos) {
    if (!targetPos) {
      this.points.visible = false;
      return;
    }
    this.points.visible = true;
    
    const posArr = this.geometry.attributes.position.array;
    for (let i = 0; i < this.count; i++) {
      const data = this.particleData[i];
      data.progress += dt * data.speed;
      if (data.progress > 1) data.progress = 0;
      
      const p = data.progress;
      // Interpolate from start to target
      const currentPos = new THREE.Vector3().lerpVectors(startPos, targetPos, p);
      
      // Add sin wave movement
      const time = Date.now() * 0.003;
      currentPos.x += Math.sin(p * 5 + time) * 0.4 + data.offset.x;
      currentPos.y += Math.cos(p * 5 + time) * 0.4 + data.offset.y;
      currentPos.z += Math.sin(p * 3 + time) * 0.4 + data.offset.z;
      
      posArr[i * 3] = currentPos.x;
      posArr[i * 3 + 1] = currentPos.y;
      posArr[i * 3 + 2] = currentPos.z;
    }
    this.geometry.attributes.position.needsUpdate = true;
    
    // Overall pulsing opacity
    this.points.material.opacity = (0.3 + Math.sin(Date.now() * 0.005) * 0.2) * 0.8;
  }

  destroy() {
    this.scene.remove(this.points);
    this.geometry.dispose();
    this.material.dispose();
  }
}

new OmotenashiGame();

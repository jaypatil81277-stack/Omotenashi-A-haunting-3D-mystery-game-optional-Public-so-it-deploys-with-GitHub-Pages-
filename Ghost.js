import * as THREE from 'three';
import { CONFIG } from './config.js';

export class Ghost {
  constructor(scene, position, type = 'YUREI', speedMult = 1.0) {
    this.scene = scene;
    this.type = CONFIG.GHOST_TYPES[type];
    this.typeName = type;
    this.health = this.type.health;
    this.speedMult = speedMult;
    this.isAlive = true;
    this.isVanishing = false;
    this.time = Math.random() * 100;
    this.attackCooldown = 0;
    this.spawnTime = Date.now();
    
    // Fade-in on spawn
    this.fadeIn = 0;
    this.spawnGlitchTime = 0.8; // Duration of initial spawn glitch
    this.spawnGlitchIntensity = 1.0;
    
    // Damage flash
    this.damageFlash = 0;
    
    this.createGhost(position);
  }
  
  createGhost(position) {
    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.group.position.y = -2; // Start slightly below ground for pop-up glitch
    
    const color = this.type.color;
    const size = this.type.size;
    
    // Elongated shroud body — yūrei silhouette
    const bodyGeo = new THREE.ConeGeometry(0.5 * size, 2.2 * size, 8, 4);
    bodyGeo.translate(0, 1.1 * size, 0);
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      roughness: 1,
      metalness: 0
    });
    this.body = new THREE.Mesh(bodyGeo, this.bodyMat);
    this.group.add(this.body);
    
    // Head
    const headGeo = new THREE.SphereGeometry(0.32 * size, 10, 8);
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0xeeeeff,
      emissive: color,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0,
      roughness: 1
    });
    const head = new THREE.Mesh(headGeo, this.headMat);
    head.position.y = 2.1 * size;
    this.group.add(head);
    
    // Eyes — hollow sockets with slight glow
    const eyeGeo = new THREE.SphereGeometry(0.055 * size, 6, 6);
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const lEye = new THREE.Mesh(eyeGeo, this.eyeMat);
    lEye.position.set(-0.11 * size, 2.12 * size, 0.26 * size);
    this.group.add(lEye);
    const rEye = new THREE.Mesh(eyeGeo, this.eyeMat);
    rEye.position.set(0.11 * size, 2.12 * size, 0.26 * size);
    this.group.add(rEye);
    
    // Wisps — orbiting spirit energy
    this.wisps = [];
    const wispCount = this.typeName === 'BOSS' ? 12 : 5;
    for (let i = 0; i < wispCount; i++) {
      const wSize = (this.typeName === 'BOSS' ? 0.15 : 0.06) + Math.random() * 0.1;
      const wGeo = new THREE.SphereGeometry(wSize, 6, 6);
      const wMat = new THREE.MeshBasicMaterial({
        color: this.typeName === 'BOSS' ? 0xcc00ff : color,
        transparent: true,
        opacity: 0
      });
      const wisp = new THREE.Mesh(wGeo, wMat);
      wisp.userData = {
        phase: Math.random() * Math.PI * 2,
        speed: (this.typeName === 'BOSS' ? 0.3 : 0.5) + Math.random() * 1.5,
        radius: (this.typeName === 'BOSS' ? 1.2 : 0.3) + Math.random() * 1.5,
        yOffset: (this.typeName === 'BOSS' ? -1.0 : -0.5) - Math.random() * 2.2,
        baseOpacity: 0.15 + Math.random() * 0.25
      };
      this.group.add(wisp);
      this.wisps.push(wisp);
    }
    
    // Eerie glow
    this.light = new THREE.PointLight(this.typeName === 'BOSS' ? 0xff00ff : color, 0, this.typeName === 'BOSS' ? 15 : 5);
    this.light.position.y = 1.4 * size;
    this.group.add(this.light);
    
    // Boss specific: Dark void core
    if (this.typeName === 'BOSS') {
      const coreGeo = new THREE.SphereGeometry(0.8 * size, 16, 16);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
      this.core = new THREE.Mesh(coreGeo, coreMat);
      this.core.position.y = 1.1 * size;
      this.group.add(this.core);
      
      // Secondary large body layer
      const outerBodyGeo = new THREE.ConeGeometry(0.8 * size, 3 * size, 8, 4);
      outerBodyGeo.translate(0, 1.5 * size, 0);
      this.outerBodyMat = new THREE.MeshStandardMaterial({
        color: 0x220033,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        roughness: 1
      });
      this.outerBody = new THREE.Mesh(outerBodyGeo, this.outerBodyMat);
      this.group.add(this.outerBody);
    }
    
    this.scene.add(this.group);
  }
  
  update(deltaTime, playerPosition) {
    if (!this.isAlive) return false;
    
    this.time += deltaTime;
    this.attackCooldown = Math.max(0, this.attackCooldown - deltaTime);
    
    // Damage flash decay
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - deltaTime * 8);
    }
    
    // Spawn Glitch & Fade in
    if (this.fadeIn < 1) {
      this.fadeIn = Math.min(1, this.fadeIn + deltaTime * 1.5);
      
      const gFactor = Math.max(0, this.spawnGlitchTime);
      this.spawnGlitchTime -= deltaTime;
      
      // Rise up from ground
      const targetY = 0.2 + Math.sin(this.time * 1.8) * 0.25;
      this.group.position.y = THREE.MathUtils.lerp(-1, targetY, this.fadeIn);
      
      // Flickering opacity
      const flicker = Math.sin(this.time * 60) > 0 ? 1 : 0.2;
      this.bodyMat.opacity = this.fadeIn * 0.65 * flicker;
      this.headMat.opacity = this.fadeIn * 0.75 * flicker;
      if (this.outerBodyMat) this.outerBodyMat.opacity = this.fadeIn * 0.3 * flicker;
      
      // Random position offsets (shiver)
      if (gFactor > 0) {
        this.group.position.x += (Math.random() - 0.5) * 0.15 * gFactor;
        this.group.position.z += (Math.random() - 0.5) * 0.15 * gFactor;
        this.group.scale.set(1 + (Math.random()-0.5) * 0.5 * gFactor, 1 + (Math.random()-0.5) * 0.5 * gFactor, 1);
        this.light.intensity = 3 * flicker * gFactor + (this.fadeIn * 1.2);
        
        // Color flickering
        if (Math.random() > 0.85) {
          this.bodyMat.emissive.setHex(0xffffff);
        } else {
          this.bodyMat.emissive.setHex(this.type.color);
        }
      } else {
        this.light.intensity = this.fadeIn * 1.2;
        this.group.scale.set(1, 1, 1);
        this.bodyMat.emissive.setHex(this.type.color);
      }
      
      this.wisps.forEach(w => {
        w.material.opacity = this.fadeIn * w.userData.baseOpacity * flicker;
      });
    }
    
    if (this.isVanishing) {
      this.updateVanish(deltaTime);
      return false;
    }
    
    // Face player
    const dir = new THREE.Vector3().subVectors(playerPosition, this.group.position);
    dir.y = 0;
    const distToPlayer = dir.length();
    if (distToPlayer > 0.1) {
      // Smooth rotation toward player
      const targetAngle = Math.atan2(dir.x, dir.z);
      let currentAngle = this.group.rotation.y;
      let diff = targetAngle - currentAngle;
      // Normalize angle
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, deltaTime * 4);
    }
    
    // Move toward player — stuttering, erratic movement
    if (distToPlayer > CONFIG.GHOST_ATTACK_RANGE) {
      dir.normalize();
      const speed = this.type.speed * CONFIG.GHOST_MOVE_SPEED * this.speedMult;
      
      // BOSS moves steadily and imposingly
      if (this.typeName === 'BOSS') {
        this.group.position.x += dir.x * speed * deltaTime;
        this.group.position.z += dir.z * speed * deltaTime;
        
        // Dark Void Core rotation
        if (this.core) {
          this.core.rotation.y += deltaTime * 2;
          this.core.rotation.x += deltaTime * 1.5;
        }
      } else {
        // Stutter effect for normal spirits: ghosts don't move smoothly — they "skip"
        const stutterFreq = this.typeName === 'HITODAMA' ? 9 : 6;
        const stutterThresh = this.typeName === 'HITODAMA' ? -0.1 : 0.2;
        const stutter = Math.sin(this.time * stutterFreq) > stutterThresh ? 1 : 0.05;
        this.group.position.x += dir.x * speed * stutter * deltaTime;
        this.group.position.z += dir.z * speed * stutter * deltaTime;
      }
    }

    // Hitodama Glitch / Shiver effect
    this.isGlitching = false;
    if (this.typeName === 'HITODAMA') {
      const glitchTime = this.time * 25;
      if (Math.sin(glitchTime) > 0.85) {
        this.isGlitching = true;
        this.group.position.x += (Math.random() - 0.5) * 0.12;
        this.group.position.z += (Math.random() - 0.5) * 0.12;
        this.group.scale.x = 1.15;
        this.group.scale.z = 0.85;
        this.bodyMat.opacity = this.fadeIn * 0.3; // Flicker
      } else {
        this.isGlitching = false;
        this.group.scale.set(1, 1, 1);
        this.bodyMat.opacity = this.fadeIn * 0.65;
      }
    }
    
    // Float and bob
    if (this.fadeIn >= 1) {
      const bob = Math.sin(this.time * 1.8);
      this.group.position.y = 0.2 + bob * 0.25;
    }
    
    // Pulsing core intensity
    const pulse = 0.8 + Math.sin(this.time * 2.5) * 0.2;
    this.bodyMat.emissiveIntensity = (0.5 + this.damageFlash * 2.5) * pulse;
    this.light.intensity = (1.2 + this.damageFlash * 3 + Math.sin(this.time * 7) * 0.4) * pulse;
    
    // Body sway — more pronounced for larger ghosts
    this.body.rotation.z = Math.sin(this.time * 1.3) * 0.08;
    this.body.rotation.x = Math.cos(this.time * 1.0) * 0.04 + bob * 0.05;
    
    // Wisps orbit with erratic "breathing"
    this.wisps.forEach(w => {
      const d = w.userData;
      const breathing = 1 + Math.sin(this.time * d.speed * 0.5) * 0.2;
      w.position.x = Math.sin(this.time * d.speed + d.phase) * d.radius * breathing;
      w.position.y = d.yOffset + Math.cos(this.time * d.speed * 0.7) * 0.15;
      w.position.z = Math.cos(this.time * d.speed + d.phase) * d.radius * breathing;
      // Wisps pulse
      w.material.opacity = this.fadeIn * d.baseOpacity * (0.6 + Math.sin(this.time * d.speed * 2 + d.phase) * 0.4);
    });
    
    // Light flicker
    this.light.intensity = 1.2 + Math.sin(this.time * 7) * 0.4 + Math.sin(this.time * 13) * 0.2;
    
    // Eyes glow red when close to player
    if (distToPlayer < CONFIG.GHOST_ATTACK_RANGE * 2) {
      const closeness = 1 - (distToPlayer / (CONFIG.GHOST_ATTACK_RANGE * 2));
      const eyeColor = new THREE.Color(0x000000).lerp(new THREE.Color(0xff2200), closeness * 0.6);
      this.eyeMat.color.copy(eyeColor);
    } else {
      this.eyeMat.color.setHex(0x000000);
    }
    
    return distToPlayer < CONFIG.GHOST_ATTACK_RANGE && this.attackCooldown <= 0;
  }
  
  attack() {
    this.attackCooldown = 2.2;
    
    this.bodyMat.emissive.setHex(0xff0000);
    this.bodyMat.emissiveIntensity = 2;
    this.light.color.setHex(0xff0000);
    this.light.intensity = 4;
    
    setTimeout(() => {
      if (this.isAlive && !this.isVanishing) {
        this.bodyMat.emissive.setHex(this.type.color);
        this.bodyMat.emissiveIntensity = 0.5;
        this.light.color.setHex(this.type.color);
      }
    }, 250);
    
    return CONFIG.HIT_STRESS;
  }
  
  takeDamage() {
    this.health--;
    this.damageFlash = 1;
    
    this.bodyMat.emissive.setHex(0xffffff);
    this.headMat.emissive.setHex(0xffffff);
    this.bodyMat.emissiveIntensity = 3;
    this.light.intensity = 5;
    
    setTimeout(() => {
      if (this.isAlive && !this.isVanishing) {
        this.bodyMat.emissive.setHex(this.type.color);
        this.headMat.emissive.setHex(this.type.color);
        this.bodyMat.emissiveIntensity = 0.5;
      }
    }, 100);
    
    if (this.health <= 0) {
      this.vanish();
      return true;
    }
    return false;
  }
  
  vanish() {
    this.isVanishing = true;
    this.vanishTimer = 0;
    this.vanishDuration = 0.7;
  }
  
  updateVanish(deltaTime) {
    this.vanishTimer += deltaTime;
    const p = this.vanishTimer / this.vanishDuration;
    
    // Scale up and stretch vertically
    const scale = 1 + p * 1.5;
    this.group.scale.set(scale, scale * (1 + p * 0.5), scale);
    
    const opacity = Math.max(0, 1 - p);
    this.bodyMat.opacity = opacity * 0.65;
    this.headMat.opacity = opacity * 0.75;
    if (this.outerBodyMat) this.outerBodyMat.opacity = opacity * 0.3;
    this.light.intensity = (1 - p) * 4;
    
    // Emissive brightens during vanish
    this.bodyMat.emissiveIntensity = 0.5 + p * 3;
    this.headMat.emissiveIntensity = 0.35 + p * 3;
    
    this.wisps.forEach(w => {
      w.material.opacity = opacity * w.userData.baseOpacity;
      // Wisps expand outward
      const expand = 1 + p * 3;
      w.position.multiplyScalar(1 + deltaTime * 4);
    });
    
    this.group.rotation.y += deltaTime * 8;
    this.group.position.y += deltaTime * 2.5;
    
    if (p >= 1) {
      this.isAlive = false;
      this.destroy();
    }
  }
  
  // Shift ghost appearance during reality fracture
  setRealmBlend(blend) {
    const presentColor = new THREE.Color(this.type.color);
    const memoryColor = new THREE.Color(0xffaa44);
    const blended = presentColor.clone().lerp(memoryColor, blend * 0.5);
    
    this.bodyMat.emissive.copy(blended);
    this.light.color.copy(blended);
    
    // Wisps shift color too
    this.wisps.forEach(w => {
      const wPresent = new THREE.Color(this.type.color);
      const wMemory = new THREE.Color(0xffcc66);
      w.material.color.copy(wPresent).lerp(wMemory, blend * 0.6);
    });
  }
  
  getWorldPosition() {
    const pos = new THREE.Vector3();
    this.group.getWorldPosition(pos);
    pos.y += 1;
    return pos;
  }
  
  destroy() {
    this.scene.remove(this.group);
  }
}

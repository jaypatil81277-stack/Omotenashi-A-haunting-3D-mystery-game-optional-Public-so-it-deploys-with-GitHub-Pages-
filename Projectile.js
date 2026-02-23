import * as THREE from 'three';
import { CONFIG } from './config.js';

export class Projectile {
  constructor(scene, origin, direction) {
    this.scene = scene;
    this.direction = direction.clone().normalize();
    this.alive = true;
    this.lifetime = CONFIG.PROJECTILE_LIFETIME;
    this.time = 0;
    
    this.createProjectile(origin);
  }
  
  createProjectile(origin) {
    this.group = new THREE.Group();
    this.group.position.copy(origin);
    
    // Core — bright spirit energy
    const coreGeo = new THREE.SphereGeometry(CONFIG.PROJECTILE_SIZE, 8, 8);
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0x66bbff,
      transparent: true,
      opacity: 0.95
    });
    this.group.add(new THREE.Mesh(coreGeo, this.coreMat));
    
    // Outer glow ring
    const glowGeo = new THREE.SphereGeometry(CONFIG.PROJECTILE_SIZE * 2.5, 8, 8);
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0x88ccff,
      transparent: true,
      opacity: 0.2
    });
    this.glow = new THREE.Mesh(glowGeo, this.glowMat);
    this.group.add(this.glow);
    
    // Trail light
    this.light = new THREE.PointLight(0x4488ff, 2, 5);
    this.group.add(this.light);
    
    this.scene.add(this.group);
  }
  
  update(deltaTime) {
    if (!this.alive) return;
    
    this.lifetime -= deltaTime;
    this.time += deltaTime;
    
    if (this.lifetime <= 0) {
      this.destroy();
      return;
    }
    
    const speed = CONFIG.PROJECTILE_SPEED;
    this.group.position.x += this.direction.x * speed * deltaTime;
    this.group.position.y += this.direction.y * speed * deltaTime;
    this.group.position.z += this.direction.z * speed * deltaTime;
    
    // Pulse
    const pulse = 1 + Math.sin(this.time * 20) * 0.25;
    this.glow.scale.set(pulse, pulse, pulse);
    
    // Fade as lifetime decreases
    const fade = Math.min(1, this.lifetime / 0.5);
    this.coreMat.opacity = 0.95 * fade;
    this.glowMat.opacity = 0.2 * fade;
    this.light.intensity = 2 * fade;
    
    // Bounds check
    const p = this.group.position;
    const half = CONFIG.ROOM_WIDTH / 2;
    if (Math.abs(p.x) > half || Math.abs(p.z) > half || p.y < -1 || p.y > CONFIG.ROOM_HEIGHT) {
      this.destroy();
    }
  }
  
  getPosition() {
    return this.group.position;
  }
  
  destroy() {
    this.alive = false;
    this.scene.remove(this.group);
  }
}

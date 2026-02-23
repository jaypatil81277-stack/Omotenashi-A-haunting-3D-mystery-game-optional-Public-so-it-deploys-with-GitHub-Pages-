import * as THREE from 'three';
import { CONFIG } from './config.js';

// Central game state management
export class GameState {
  constructor() {
    this.difficulty = 'ECHO';
    this.reset();
  }
  
  reset(difficulty = 'ECHO') {
    this.difficulty = difficulty.toUpperCase();
    this.diffConfig = CONFIG.DIFFICULTY[this.difficulty] || CONFIG.DIFFICULTY.ECHO;
    
    this.score = 0;
    this.stress = 0; // 0 to 1 — "Lucidity" (inverted for display)
    this.timeRemaining = CONFIG.GAME_DURATION || 180;
    this.isGameOver = false;
    this.isPaused = true;
    this.ghostsVanquished = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.wave = 1;
    
    // Nolan mystery state
    this.fragmentsDiscovered = [];
    this.isInMemoryRealm = false;
    this.realityShiftTimer = 0;
    this.shiftProgress = 0; // 0 = present, 1 = full memory
    this.totalFragments = 8;
    this.memoryRealmTimer = 0;
    
    // Compendium state
    this.capturedHitodamas = 0;
    this.purifiedYureis = 0;
    this.purifiedOnryos = 0;
    this.sightings = []; // Array of { type: string, zone: string }

    // Lure state
    this.lureActive = false;
    this.lureZone = null;
    this.lureTimer = 0;
    this.lureCooldown = 0;
    this.lurePosition = new THREE.Vector3();

    // Boss state
    this.bossActive = false;
    this.bossDefeated = false;

    // UI Initial State
    const waveEl = document.getElementById('wave-display');
    if (waveEl) waveEl.textContent = `${this.difficulty} 1`;
  }
  
  addScore(amount) {
    const multiplier = 1 + (this.combo * 0.5);
    const finalAmount = Math.floor(amount * multiplier);
    this.score += finalAmount;
    this.updateScoreDisplay();
    return finalAmount;
  }
  
  addCombo() {
    this.combo++;
    this.comboTimer = 3;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.updateComboDisplay();
  }
  
  resetCombo() {
    this.combo = 0;
    this.updateComboDisplay();
  }
  
  discoverFragment(index) {
    if (this.fragmentsDiscovered.includes(index)) return false;
    this.fragmentsDiscovered.push(index);
    this.score += 300;
    this.updateScoreDisplay();
    this.updateFragmentDisplay();
    return true;
  }
  
  addStress(amount) {
    const scaledAmount = amount * (this.diffConfig ? this.diffConfig.stress_mult : 1);
    this.stress = Math.min(1, this.stress + scaledAmount);
    if (this.stress >= 1) {
      this.gameOver('lost');
    }
    this.updateStressDisplay();
  }
  
  reduceStress(amount) {
    this.stress = Math.max(0, this.stress - amount);
    this.updateStressDisplay();
  }
  
  updateTimer(deltaTime) {
    if (!this.isPaused && !this.isGameOver) {
      this.timeRemaining -= deltaTime;
      
      // Combo timer
      if (this.comboTimer > 0) {
        this.comboTimer -= deltaTime;
        if (this.comboTimer <= 0) this.resetCombo();
      }
      
      // Wave escalation
      const elapsed = (CONFIG.GAME_DURATION || 180) - this.timeRemaining;
      this.wave = Math.floor(elapsed / 25) + 1;
      
      // Update wave display
      const waveEl = document.getElementById('wave-display');
      if (waveEl) waveEl.textContent = `${this.difficulty} ${this.wave}`;
      
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.gameOver('survived');
      }
      this.updateTimerDisplay();
    }
  }
  
  gameOver(reason) {
    this.isGameOver = true;
    this.setupGameOverScreen(reason);
    
    // Show Truth Summary if fragments were found
    if (this.fragmentsDiscovered.length > 0) {
      this.showTruthSummary(reason);
    } else {
      const screen = document.getElementById('game-over-screen');
      screen.classList.add('show');
    }
  }

  setupGameOverScreen(reason) {
    const titleEl = document.getElementById('game-over-title');
    if (reason === 'survived') {
      titleEl.textContent = 'YOU ENDURED';
      titleEl.style.color = '#6bccff';
      titleEl.style.textShadow = '0 0 30px rgba(107, 204, 255, 0.4)';
    } else {
      titleEl.textContent = 'LUCIDITY LOST';
      titleEl.style.color = '#ff6b6b';
      titleEl.style.textShadow = '0 0 30px rgba(255, 100, 100, 0.4)';
    }
    
    const accuracy = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
    const fragCount = this.fragmentsDiscovered.length;
    
    document.getElementById('final-score').innerHTML = `
      <div style="font-size: 28px; margin-bottom: 10px; color: #fff; letter-spacing: 2px;">¥ ${this.score.toLocaleString()}</div>
      <div style="font-size: 12px; color: rgba(255,255,255,0.5); line-height: 2.2; margin-top: 10px;">
        Spirits Purified: ${this.ghostsVanquished}<br/>
        Memory Fragments: ${fragCount} / ${this.totalFragments}<br/>
        Max Combo: ${this.maxCombo}x<br/>
        Accuracy: ${accuracy}%<br/>
        Echo Reached: ${this.wave}
      </div>
    `;
  }

  showTruthSummary(reason) {
    const overlay = document.getElementById('truth-summary-overlay');
    const list = document.getElementById('truth-fragments-list');
    const conclusion = document.getElementById('truth-conclusion');
    
    overlay.style.display = 'flex';
    list.innerHTML = '';
    
    if (this.soundManager) this.soundManager.playFragment();
    
    // Ensure fragments are sorted for chronological history
    const sortedDiscovered = [...this.fragmentsDiscovered].sort((a, b) => a - b);
    
    // Memory fragments reconstruction
    import('./config.js').then(({ CONFIG }) => {
      sortedDiscovered.forEach((idx, i) => {
        setTimeout(() => {
          const item = document.createElement('div');
          item.style.cssText = `
            background: rgba(255,170,85,0.03); 
            border-left: 2px solid rgba(255,170,85,0.4); 
            padding: 10px 20px; text-align: left;
            color: rgba(255,255,255,0.6); font-family: 'Noto Serif JP', serif; font-size: 13px;
            animation: notify-in 0.8s ease forwards;
            opacity: 0;
          `;
          item.textContent = CONFIG.MEMORY_FRAGMENTS[idx];
          list.appendChild(item);
          if (this.soundManager) this.soundManager.playEMF(220 + i * 110);
        }, i * 400);
      });

      // Synthesized History
      setTimeout(() => {
        let history = "";
        const count = this.fragmentsDiscovered.length;
        
        if (count <= 2) {
          history = "The Omotenashi restaurant remains a fractured echo. The glimpses of a woman waiting and a name whispered suggest a personal connection to this place, but the full scope of the tragedy is still lost to time.";
        } else if (count <= 5) {
          history = "Forty years ago, something broke the heart of this establishment. An unopened letter and the constant presence of a kneeling woman point to a life defined by a promise that could not be fulfilled. You are beginning to realize that your presence here is no accident—you have walked these corridors before.";
        } else if (count <= 7) {
          history = "The haunting is a systemic cycle. Previous mediums have stood where you stand, failing to quell the rage of the restaurant's memories. The watcher behind the shoji screen has seen you before, and will likely see you again. The restaurant exists in a loop, fueled by cold tea and the weight of decades of unresolved waiting.";
        } else {
          history = "The cycles are complete. The woman at the table, the letter, and the medium's failure are all facets of a single, inescapable truth. The restaurant is a physical manifestation of a memory that refused to die, and you are its architect, its guest, and its prisoner, returning once more to witness the end of the beginning.";
        }
        
        conclusion.textContent = history;
        conclusion.style.opacity = '0';
        conclusion.style.transition = 'opacity 2s ease';
        requestAnimationFrame(() => conclusion.style.opacity = '1');
        
        const btn = document.getElementById('close-truth-summary');
        btn.style.opacity = '1';
        btn.style.pointerEvents = 'auto';
        
        if (this.soundManager) this.soundManager.playFragment();
      }, sortedDiscovered.length * 400 + 1000);
    });
  }
  
  updateScoreDisplay() {
    document.getElementById('score-display').textContent = `¥ ${this.score.toLocaleString()}`;
  }
  
  updateTimerDisplay() {
    const seconds = Math.ceil(this.timeRemaining);
    const el = document.getElementById('timer-display');
    el.textContent = `${seconds}s`;
    el.style.color = seconds <= 15 ? '#ff6b6b' : 'rgba(255,255,255,0.7)';
  }
  
  updateStressDisplay() {
    const bar = document.getElementById('stress-bar');
    const pct = (1 - this.stress) * 100;
    bar.style.width = `${pct}%`;
    
    if (this.stress > 0.75) {
      bar.style.background = 'linear-gradient(90deg, #ff2222, #cc0000)';
    } else if (this.stress > 0.45) {
      bar.style.background = 'linear-gradient(90deg, #ffaa44, #ff6b6b)';
    } else {
      bar.style.background = 'linear-gradient(90deg, #4a9eff, #6bffb8)';
    }
  }
  
  updateComboDisplay() {
    const el = document.getElementById('combo-display');
    if (this.combo > 1) {
      el.textContent = `${this.combo}x`;
      el.style.opacity = '1';
      el.style.transform = 'translateX(-50%) scale(1.3)';
      setTimeout(() => { el.style.transform = 'translateX(-50%) scale(1)'; }, 80);
    } else {
      el.style.opacity = '0';
    }
  }
  
  updateFragmentDisplay() {
    const el = document.getElementById('fragment-count');
    if (el) el.textContent = `${this.fragmentsDiscovered.length} / ${this.totalFragments}`;
  }
}

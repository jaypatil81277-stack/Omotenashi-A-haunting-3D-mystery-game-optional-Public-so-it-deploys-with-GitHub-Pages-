// Game configuration constants
export const CONFIG = {
  // Game timing
  GAME_DURATION: 180, // longer to allow mystery to unfold
  
  // Player
  PLAYER_MOVE_SPEED: 4.5,
  PLAYER_EYE_HEIGHT: 1.6,
  MOUSE_SENSITIVITY: 0.002,
  
  // Shooting — "Purification"
  SHOOT_COOLDOWN: 0.35,
  PROJECTILE_SPEED: 40,
  PROJECTILE_LIFETIME: 2.5,
  PROJECTILE_SIZE: 0.12,
  
  // Ghost system
  GHOST_SPAWN_INTERVAL: 4.5,
  GHOST_MIN_SPAWN_INTERVAL: 2.0,
  MAX_GHOSTS: 6,
  GHOST_MOVE_SPEED: 1.4,
  GHOST_ATTACK_RANGE: 2.5,
  GHOST_HIT_RADIUS: 1.2,
  
  // Ghost types — each tied to a memory fragment
  GHOST_TYPES: {
    YUREI:    { health: 1, speed: 1.0, points: 100, color: 0x8899cc, size: 1.0, fragment: 0 },
    ONRYO:    { health: 2, speed: 0.7, points: 250, color: 0xcc3355, size: 1.3, fragment: 1 },
    HITODAMA: { health: 1, speed: 2.2, points: 150, color: 0x33cc88, size: 0.6, fragment: 2 },
    BOSS:     { health: 20, speed: 0.4, points: 5000, color: 0x5500aa, size: 2.8, fragment: 7 },
  },
  
  // Reality fracture system
  REALITY_SHIFT_INTERVAL: 18, // seconds between shifts
  SHIFT_DURATION: 8, // how long the "memory" realm lasts
  
  // Memory fragments — the story unfolds as you play
  // Gated by wave: earlier fragments in early waves, deeper truths in later waves
  FRAGMENT_WAVE_GATES: [1, 1, 2, 2, 3, 3, 4, 4], 
  
  // Drop rates by ghost type (Elites = High chance)
  FRAGMENT_DROP_CHANCE: {
    YUREI: 0.15,    // Standard
    HITODAMA: 0.25, // Fast
    ONRYO: 0.90     // Elite (Memory Keepers)
  },

  MEMORY_FRAGMENTS: [
    "A woman kneels at this table. She is waiting for someone who will never arrive.",
    "The lanterns flicker. You hear a name whispered — but it is your own.",
    "This room existed 40 years ago. The walls remember what happened here.",
    "The last guest left a letter. It was never opened.",
    "You have been here before. You will be here again.",
    "The medium before you saw the same ghosts. They did not survive.",
    "Someone is watching from behind the shoji screen. They always have been.",
    "The tea has gone cold. It has been cold for decades."
  ],
  
  // Stress system (renamed: Lucidity — your grip on reality)
  AMBIENT_STRESS_RATE: 0.0035,
  GHOST_PROXIMITY_STRESS: 0.012,
  HIT_STRESS: 0.18,
  KILL_STRESS_RELIEF: 0.03,
  STRESS_RECOVERY_RATE: 0.001,
  SHIFT_STRESS_BOOST: 0.12, // stress surge during reality shift
  
  // Scoring
  BASE_KILL_POINTS: 100,
  COMBO_MULTIPLIER: 50,
  COMBO_TIMEOUT: 3,
  FRAGMENT_BONUS: 300,

  // Lure System
  LURE_COOLDOWN: 30,
  LURE_DURATION: 15,
  LURE_BOOST: 0.8, // 80% chance to spawn Hitodama in lure zone
  
  // EMF Meter
  EMF_RANGE: 12,
  EMF_MAX_BEEP_RATE: 20, // beeps per second at point blank

  // Difficulty presets
  DIFFICULTY: {
    HUSH: {
      name: "Hush",
      stress_mult: 0.6,
      ghost_speed_mult: 0.7,
      ghost_spawn_mult: 1.4, // slower spawning
      drop_chance_mult: 1.5,
      label: "A quiet reflection"
    },
    ECHO: {
      name: "Echo",
      stress_mult: 1.0,
      ghost_speed_mult: 1.0,
      ghost_spawn_mult: 1.0,
      drop_chance_mult: 1.0,
      label: "A haunting presence"
    },
    SCREAM: {
      name: "Scream",
      stress_mult: 1.8,
      ghost_speed_mult: 1.3,
      ghost_spawn_mult: 0.7, // faster spawning
      drop_chance_mult: 0.7,
      label: "A fractured nightmare"
    }
  },
  
  // Visual
  CAMERA_SHAKE_AMOUNT: 0.05, // Increased for a more unstable feel
  
  // Room dimensions
  ROOM_WIDTH: 22,
  ROOM_DEPTH: 22,
  ROOM_HEIGHT: 5,
  
  // Colors — Always using Night/Memory realm as base
  COLORS: {
    // Present (Now much more visible)
    WALL:       0x333344,
    FLOOR:      0x222228,
    WOOD:       0x443322,
    PAPER:      0xd0d0e0,
    ACCENT:     0x88aabb,
    LIGHT_WOOD: 0x554433,
    FOG:        0x101015,
    LACQUER_RED: 0x882222,
    
    // Memory realm (Glowing and ethereal)
    MEM_WALL:   0x442244,
    MEM_FLOOR:  0x331133,
    MEM_FOG:    0x150515,
    MEM_ACCENT: 0xffaa55,
    MEM_GLOW:   0xffee88,
  },
  
  // Ghost Lore (Unlocked via milestones)
  GHOST_LORE: {
    HITODAMA: [
      { threshold: 1, text: "Transient sparks of a soul's final breath. They move with the urgency of a flickering candle." },
      { threshold: 5, text: "They are attracted to moments of spatial instability. Photographing them during a 'glitch' anchors their essence." }
    ],
    YUREI: [
      { threshold: 1, text: "Faint echoes of those who died with unfinished business. They wander, seeking the exit they missed." },
      { threshold: 10, text: "Their white burial shrouds signify a transition that was never completed. They are more present than they appear." }
    ],
    ONRYO: [
      { threshold: 1, text: "Vengeful spirits consumed by wrath. They serve as guardians of the restaurant's deepest memories." },
      { threshold: 3, text: "Red eyes mark intense resentment. They do not merely haunt; they seek to pull you into their fractured reality." }
    ]
  }
};

const MAX_PARTICLES = 140;
const MAX_DROPLETS = 116;
const MAX_DRIPS = 42;
const MAX_TRAILS = 110;
const MAX_SPLASHES = 40;

const TOD_TINT = {
  night: { r: 220, g: 230, b: 252, warmR: 250, warmG: 112, warmB: 96 },
  sunset: { r: 255, g: 196, b: 162, warmR: 255, warmG: 108, warmB: 72 },
  sunrise: { r: 255, g: 222, b: 198, warmR: 255, warmG: 168, warmB: 122 },
  afternoon: { r: 244, g: 248, b: 255, warmR: 246, warmG: 226, warmB: 198 },
};

function createMapleLeafSprite(fillA, fillB, veinColor) {
  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 40;
  const g = c.getContext('2d');
  g.translate(20, 22);

  const grad = g.createLinearGradient(0, -16, 0, 14);
  grad.addColorStop(0, fillA);
  grad.addColorStop(1, fillB);

  // Stylized 5-lobe Japanese momiji maple leaf silhouette
  g.beginPath();
  g.moveTo(0, 12);
  g.lineTo(-2, 6);
  g.lineTo(-12, 8);
  g.lineTo(-7, 2);
  g.lineTo(-16, -3);
  g.lineTo(-7, -4);
  g.lineTo(-10, -13);
  g.lineTo(-3, -7);
  g.lineTo(0, -18);
  g.lineTo(3, -7);
  g.lineTo(10, -13);
  g.lineTo(7, -4);
  g.lineTo(16, -3);
  g.lineTo(7, 2);
  g.lineTo(12, 8);
  g.lineTo(2, 6);
  g.closePath();

  g.fillStyle = grad;
  g.fill();

  g.strokeStyle = veinColor;
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(0, 13);
  g.lineTo(0, -13);
  g.moveTo(0, 2);
  g.lineTo(-10, -2);
  g.moveTo(0, 2);
  g.lineTo(10, -2);
  g.stroke();

  return c;
}

export function createLiquidGlassWeather(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  let weatherMode = 'rain';
  let todKey = 'night';
  let rectRefreshTimer = 0;

  // Cached .liquid-glass bounding boxes (updated on resize / throttled interval, zero per-frame DOM reads)
  const glassEls = Array.from(document.querySelectorAll('.liquid-glass'));
  const glassRects = glassEls.map((el) => ({
    el,
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    radius: 16,
    isCard: el.classList.contains('specimen-card'),
    cardIndex: el.dataset.specimen !== undefined ? Number(el.dataset.specimen) : -1,
    dropCount: 0,
    maxDrops: el.classList.contains('specimen-card') ? 16 : 9,
  }));

  // Pre-rendered Autumn maple leaf sprites
  const leafSprites = [
    createMapleLeafSprite('#ff6347', '#b8251e', 'rgba(255,215,180,0.45)'),
    createMapleLeafSprite('#e64539', '#7d1614', 'rgba(255,190,160,0.4)'),
    createMapleLeafSprite('#f08a3c', '#9c3718', 'rgba(255,230,190,0.45)'),
    createMapleLeafSprite('#d44d3b', '#611417', 'rgba(245,180,150,0.35)'),
  ];

  // Pre-allocated Fixed Pools (Zero per-frame GC)
  const particles = new Array(MAX_PARTICLES);
  for (let i = 0; i < MAX_PARTICLES; i++) {
    particles[i] = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      depth: 0.5, // 0 = far, 1 = near
      size: 2,
      len: 20,
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 3.0,
      rot: Math.random() * Math.PI * 2,
      spriteIdx: i % leafSprites.length,
      alpha: 0.5,
    };
  }

  // Surface droplets adhering to .liquid-glass pills & cards
  // state: 0 = inactive, 1 = adhering/growing, 2 = sliding down face/edge, 3 = pendant hang on bottom rim
  const droplets = new Array(MAX_DROPLETS);
  for (let i = 0; i < MAX_DROPLETS; i++) {
    droplets[i] = {
      state: 0,
      rectIdx: 0,
      x: 0,
      y: 0,
      r: 2.0,
      vy: 0,
      vx: 0,
      stretch: 1.0,
      wobblePhase: Math.random() * Math.PI * 2,
      hangTime: 0,
      trailTimer: 0,
      age: 0,
    };
  }

  // Falling detached drips from bottom edges of .liquid-glass buttons
  const drips = new Array(MAX_DRIPS);
  for (let i = 0; i < MAX_DRIPS; i++) {
    drips[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, r: 2.5, alpha: 1.0 };
  }

  // Shimmering micro-droplet trails left behind sliding beads
  const trails = new Array(MAX_TRAILS);
  for (let i = 0; i < MAX_TRAILS; i++) {
    trails[i] = { active: false, x: 0, y: 0, r: 1.0, life: 0, maxLife: 1.0, rectIdx: 0 };
  }

  // Tiny raindrop impact splash crowns on top edges of liquid-glass pills
  const splashes = new Array(MAX_SPLASHES);
  for (let i = 0; i < MAX_SPLASHES; i++) {
    splashes[i] = { active: false, x: 0, y: 0, life: 0, maxLife: 0.25, size: 6 };
  }

  let activeDropletCount = 0;

  function syncRects() {
    for (let i = 0; i < glassRects.length; i++) {
      const gr = glassRects[i];
      const r = gr.el.getBoundingClientRect();
      gr.left = r.left;
      gr.top = r.top;
      gr.right = r.right;
      gr.bottom = r.bottom;
      gr.width = r.width;
      gr.height = r.height;
      const computed = getComputedStyle(gr.el);
      const parsedR = parseFloat(computed.borderTopLeftRadius) || 14;
      gr.radius = Math.min(parsedR, r.height * 0.5, r.width * 0.5);
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    syncRects();
  }

  function initParticle(p, randomY) {
    p.depth = Math.random();
    const d = p.depth;
    p.x = Math.random() * (width + 180) - 90;
    p.y = randomY ? Math.random() * height : -30 - Math.random() * 110;
    p.phase = Math.random() * Math.PI * 2;
    p.rot = Math.random() * Math.PI * 2;

    if (weatherMode === 'rain') {
      p.vx = -(65 + d * 85); // crisp angled rain drift
      p.vy = 560 + d * 740;
      p.len = 16 + d * 34;
      p.size = 0.65 + d * 1.1;
      p.alpha = 0.14 + d * 0.34;
    } else if (weatherMode === 'snow') {
      p.vx = -12 + (Math.random() - 0.5) * 26;
      p.vy = 28 + d * 58;
      p.size = 1.2 + d * 3.1;
      p.len = p.size;
      p.alpha = 0.28 + d * 0.58;
    } else if (weatherMode === 'autumn') {
      p.vx = -(28 + d * 48);
      p.vy = 42 + d * 68;
      p.size = 8 + d * 14;
      p.spin = (Math.random() - 0.5) * 3.2;
      p.alpha = 0.5 + d * 0.45;
    } else {
      // Clear: subtle suspended light dust motes
      p.vx = (Math.random() - 0.5) * 10;
      p.vy = -4 - d * 10;
      p.size = 0.9 + d * 1.5;
      p.alpha = 0.12 + d * 0.22;
    }
  }

  function spawnSurfaceDroplet(rectIdx, x, y, radius, initialState) {
    const gr = glassRects[rectIdx];
    if (gr && gr.dropCount >= gr.maxDrops) return null;
    for (let i = 0; i < MAX_DROPLETS; i++) {
      const d = droplets[i];
      if (d.state === 0) {
        d.state = initialState || 1;
        d.rectIdx = rectIdx;
        d.x = x;
        d.y = y;
        d.r = radius;
        d.vx = 0;
        d.vy = initialState === 2 ? 14 + radius * 4 : 0;
        d.stretch = 1.0;
        d.hangTime = 0;
        d.trailTimer = 0;
        d.age = 0;
        d.wobblePhase = Math.random() * Math.PI * 2;
        if (gr) gr.dropCount++;
        return d;
      }
    }
    return null;
  }

  function spawnSplash(x, y, size) {
    for (let i = 0; i < MAX_SPLASHES; i++) {
      const s = splashes[i];
      if (!s.active) {
        s.active = true;
        s.x = x;
        s.y = y;
        s.life = 0;
        s.maxLife = 0.18 + Math.random() * 0.12;
        s.size = size;
        return;
      }
    }
  }

  function spawnTrail(x, y, r, rectIdx) {
    for (let i = 0; i < MAX_TRAILS; i++) {
      const t = trails[i];
      if (!t.active) {
        t.active = true;
        t.x = x;
        t.y = y;
        t.r = r;
        t.life = 0;
        t.maxLife = 1.6 + Math.random() * 1.2;
        t.rectIdx = rectIdx;
        return;
      }
    }
  }

  function spawnDrip(x, y, r) {
    for (let i = 0; i < MAX_DRIPS; i++) {
      const dr = drips[i];
      if (!dr.active) {
        dr.active = true;
        dr.x = x;
        dr.y = y;
        dr.vx = (Math.random() - 0.5) * 8;
        dr.vy = 24 + Math.random() * 20;
        dr.r = r;
        dr.alpha = 0.95;
        return;
      }
    }
  }

  function seedInitialDroplets() {
    for (let i = 0; i < MAX_DROPLETS; i++) droplets[i].state = 0;
    for (let g = 0; g < glassRects.length; g++) glassRects[g].dropCount = 0;
    if (weatherMode !== 'rain' && weatherMode !== 'snow') return;

    const perElementBase = weatherMode === 'rain' ? 7 : 3;
    for (let rIdx = 0; rIdx < glassRects.length; rIdx++) {
      const gr = glassRects[rIdx];
      if (gr.width < 10 || gr.height < 10) continue;
      const count = Math.min(
        gr.isCard ? perElementBase + 6 : perElementBase,
        Math.max(4, Math.floor(gr.width / 26))
      );
      for (let k = 0; k < count; k++) {
        const padX = Math.min(gr.radius * 0.55, gr.width * 0.14);
        const x = gr.left + padX + Math.random() * Math.max(4, gr.width - padX * 2);
        const y = gr.top + 2.5 + Math.random() * Math.max(4, gr.height - 6);
        const rad =
          weatherMode === 'rain'
            ? 1.55 + Math.pow(Math.random(), 1.7) * 2.85
            : 1.2 + Math.random() * 1.35;
        const initState = rad > 3.45 ? 2 : 1;
        spawnSurfaceDroplet(rIdx, x, y, rad, initState);
      }
      if (weatherMode === 'rain') {
        const pendants = gr.isCard ? 2 : 1;
        for (let p = 0; p < pendants; p++) {
          const px = gr.left + gr.radius + Math.random() * Math.max(6, gr.width - gr.radius * 2);
          const d = spawnSurfaceDroplet(rIdx, px, gr.bottom - 1.5, 3.0 + Math.random() * 1.0, 3);
          if (d) d.hangTime = Math.random() * 0.8;
        }
      }
    }
  }

  function setWeather(mode) {
    weatherMode = mode;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      initParticle(particles[i], true);
    }
    if (mode === 'rain') {
      // Ensure glass buttons quickly glisten with droplets
      if (activeDropletCount < 25) seedInitialDroplets();
    }
  }

  function setTimeOfDay(tod) {
    if (TOD_TINT[tod]) todKey = tod;
  }

  // Clamp/guide droplet along rounded rectangle perimeter when near corners
  function constrainToRoundedRect(d, gr) {
    const r = gr.radius;
    const minX = gr.left + 2.5;
    const maxX = gr.right - 2.5;
    if (d.x < minX) d.x = minX;
    if (d.x > maxX) d.x = maxX;

    // Curve-hugging physics around rounded bottom/top corners
    const inLeftCorner = d.x < gr.left + r;
    const inRightCorner = d.x > gr.right - r;

    if (inLeftCorner || inRightCorner) {
      const cx = inLeftCorner ? gr.left + r : gr.right - r;
      const inBottom = d.y > gr.bottom - r;
      const inTop = d.y < gr.top + r;

      if (inBottom) {
        const cy = gr.bottom - r;
        const dx = d.x - cx;
        const dy = d.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > r - 2.2) {
          // Slide inward along the curved bottom-corner edge toward bottom center!
          const angle = Math.atan2(dy, dx);
          d.x = cx + Math.cos(angle) * (r - 2.2);
          d.y = cy + Math.sin(angle) * (r - 2.2);
          d.vx += inLeftCorner ? 14 * 0.016 : -14 * 0.016;
        }
      } else if (inTop) {
        const cy = gr.top + r;
        const dx = d.x - cx;
        const dy = d.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > r - 2.2) {
          const angle = Math.atan2(dy, dx);
          d.x = cx + Math.cos(angle) * (r - 2.2);
          d.y = cy + Math.sin(angle) * (r - 2.2);
        }
      }
    }
  }

  function getActiveParticleCount() {
    if (weatherMode === 'rain') return MAX_PARTICLES;
    if (weatherMode === 'snow') return 115;
    if (weatherMode === 'autumn') return 42;
    return 32; // clear atmospheric dust motes
  }

  function update(dt, elapsed, scanState) {
    // Periodically refresh cached DOM rects (every 0.75s) to stay synced with responsive shifts
    rectRefreshTimer += dt;
    if (rectRefreshTimer > 0.75) {
      rectRefreshTimer = 0;
      syncRects();
    }

    const pCount = getActiveParticleCount();

    // 1. Update Weather Particles & Rain-on-Liquid-Glass Collisions
    for (let i = 0; i < pCount; i++) {
      const p = particles[i];
      if (weatherMode === 'rain') {
        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Check strike against .liquid-glass UI elements (only mid/near drops for natural density)
        if (p.depth > 0.34) {
          for (let g = 0; g < glassRects.length; g++) {
            const gr = glassRects[g];
            if (gr.width < 8) continue;
            if (p.x >= gr.left + 4 && p.x <= gr.right - 4) {
              // Top rim strike OR direct glass face strike
              const hitTopRim = prevY <= gr.top + 3 && p.y >= gr.top;
              const hitFace = p.y > gr.top + 3 && p.y < gr.bottom - 5 && Math.random() < 0.032;

              if (hitTopRim || hitFace) {
                const hitY = hitTopRim ? gr.top + 2 + Math.random() * 5 : p.y;
                if (hitTopRim) spawnSplash(p.x, gr.top + 1, 4.5 + p.depth * 4.5);

                // Either feed an existing nearby droplet or spawn a new glass bead
                let merged = false;
                for (let j = 0; j < MAX_DROPLETS; j++) {
                  const d = droplets[j];
                  if (d.state !== 0 && d.rectIdx === g) {
                    const dx = d.x - p.x;
                    const dy = d.y - hitY;
                    if (dx * dx + dy * dy < 100) {
                      d.r = Math.min(5.2, Math.hypot(d.r, 1.35 + p.depth * 0.65));
                      if (d.state === 1 && d.r > 3.15) {
                        d.state = 2;
                        d.vy = 14 + d.r * 3.5;
                      }
                      merged = true;
                      break;
                    }
                  }
                }
                if (!merged) {
                  spawnSurfaceDroplet(g, p.x, hitY, 1.35 + Math.random() * 1.1, 1);
                }

                // Reset struck raindrop
                initParticle(p, false);
                break;
              }
            }
          }
        }

        if (p.y > height + 40 || p.x < -120) {
          initParticle(p, false);
        }
      } else if (weatherMode === 'snow') {
        p.x += (p.vx + Math.sin(elapsed * 1.15 + p.phase) * (16 + p.depth * 20)) * dt;
        p.y += p.vy * dt;
        // Occasional gentle condensation bead on glass in snow
        if (Math.random() < 0.0025 && glassRects.length > 0) {
          const g = Math.floor(Math.random() * glassRects.length);
          const gr = glassRects[g];
          if (gr.width > 12) {
            const x = gr.left + 8 + Math.random() * Math.max(2, gr.width - 16);
            const y = gr.top + 4 + Math.random() * Math.max(2, gr.height - 8);
            spawnSurfaceDroplet(g, x, y, 1.2 + Math.random() * 0.85, 1);
          }
        }
        if (p.y > height + 20 || p.x < -80 || p.x > width + 80) {
          initParticle(p, false);
        }
      } else if (weatherMode === 'autumn') {
        const gust = Math.sin(elapsed * 0.8 + p.phase) * 24;
        p.x += (p.vx + gust) * dt;
        p.y += (p.vy + Math.cos(elapsed * 1.9 + p.phase) * 14) * dt;
        p.rot += p.spin * dt;
        if (p.y > height + 40 || p.x < -100) {
          initParticle(p, false);
        }
      } else {
        // Clear mode: gentle ascending studio motes
        p.x += (p.vx + Math.sin(elapsed * 0.6 + p.phase) * 6) * dt;
        p.y += p.vy * dt;
        if (p.y < -20 || p.x < -20 || p.x > width + 20) {
          p.x = Math.random() * width;
          p.y = height + 15;
        }
      }
    }

    // 2. Update Liquid Glass Surface Droplets (Collect, Coalesce, Slide, Hang, Drip)
    activeDropletCount = 0;
    for (let g = 0; g < glassRects.length; g++) glassRects[g].dropCount = 0;
    const evaporateRate = weatherMode === 'rain' ? 0.0 : weatherMode === 'snow' ? 0.06 : 0.42;

    for (let i = 0; i < MAX_DROPLETS; i++) {
      const d = droplets[i];
      if (d.state === 0) continue;
      const gr = glassRects[d.rectIdx];
      if (!gr || gr.width < 8) {
        d.state = 0;
        continue;
      }

      d.age += dt;
      if (evaporateRate > 0) {
        d.r -= evaporateRate * dt;
        if (d.r < 0.75) {
          d.state = 0;
          continue;
        }
      }

      activeDropletCount++;
      gr.dropCount++;

      if (d.state === 1) {
        // Adhering & slowly collecting fine mist in rain
        if (weatherMode === 'rain') {
          d.r += 0.08 * dt;
          if (d.r > 3.25) {
            d.state = 2;
            d.vy = 12 + d.r * 3.2;
          }
        }
        d.stretch += (1.0 - d.stretch) * Math.min(1, dt * 8);
        constrainToRoundedRect(d, gr);
      } else if (d.state === 2) {
        // Sliding down glass face / curved edge
        const accel = 28 + d.r * 16;
        d.vy = Math.min(135, d.vy + accel * dt);
        const microSwerve = Math.sin(elapsed * 6.5 + d.wobblePhase) * 14;
        d.x += (d.vx + microSwerve) * dt;
        d.y += d.vy * dt;
        d.vx *= Math.exp(-4.0 * dt);
        d.stretch = 1.08 + Math.min(0.45, d.vy * 0.0042);

        // Leave tiny shimmering moisture trail behind sliding droplet
        d.trailTimer += dt * d.vy;
        if (d.trailTimer > 11.0 && d.r > 2.2) {
          d.trailTimer = 0;
          spawnTrail(d.x + (Math.random() - 0.5) * 1.2, d.y - d.r * 0.9, 0.75 + Math.random() * 0.55, d.rectIdx);
          d.r = Math.max(1.8, d.r - 0.045); // tiny mass lost to trail
        }

        constrainToRoundedRect(d, gr);

        // Reached bottom rim of the liquid-glass pill/card -> enter pendant hang state!
        if (d.y >= gr.bottom - 1.8) {
          d.y = gr.bottom - 1.2;
          d.state = 3;
          d.vy = 0;
          d.hangTime = 0;
        }
      } else if (d.state === 3) {
        // Pendant drop clinging & swelling along bottom glass rim before dripping off!
        d.hangTime += dt;
        if (weatherMode === 'rain') {
          d.r += 0.28 * dt;
        }
        // Subtle gravity tug elongation right before detachment
        d.stretch = 1.15 + Math.min(0.65, d.hangTime * 0.42);
        d.y = gr.bottom - 1.0 + Math.min(2.8, d.hangTime * 1.4);

        const releaseThreshold = d.r > 4.1 ? 0.65 : 1.55;
        if (d.hangTime > releaseThreshold && weatherMode === 'rain') {
          // Detach and drip off the bottom!
          spawnDrip(d.x, gr.bottom + 2, d.r * 0.78);
          // Leave a tiny residual bead at the rim
          d.r = 1.45;
          d.state = 1;
          d.y = gr.bottom - 2.6;
          d.stretch = 1.0;
          d.hangTime = 0;
        }
      }
    }

    // 3. Droplet Coalescence Pass (Area-conserving merge on same glass element)
    for (let i = 0; i < MAX_DROPLETS; i++) {
      const a = droplets[i];
      if (a.state === 0) continue;
      for (let j = i + 1; j < MAX_DROPLETS; j++) {
        const b = droplets[j];
        if (b.state === 0 || b.rectIdx !== a.rectIdx) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const sumR = (a.r + b.r) * 0.92;
        if (dx * dx + dy * dy < sumR * sumR) {
          // Merge smaller into larger (conserve area r = sqrt(r1^2 + r2^2))
          const areaA = a.r * a.r;
          const areaB = b.r * b.r;
          const total = areaA + areaB;
          a.x = (a.x * areaA + b.x * areaB) / total;
          a.y = (a.y * areaA + b.y * areaB) / total;
          a.r = Math.min(5.3, Math.sqrt(total));
          a.vy = Math.max(a.vy, b.vy) + 6;
          if (a.state === 1 && a.r > 3.1) a.state = 2;
          b.state = 0;
        }
      }
    }

    // 4. Update Detached Falling Drips
    for (let i = 0; i < MAX_DRIPS; i++) {
      const dr = drips[i];
      if (!dr.active) continue;
      dr.vy += 880 * dt;
      dr.x += dr.vx * dt;
      dr.y += dr.vy * dt;
      dr.alpha = Math.max(0, dr.alpha - 0.55 * dt);
      if (dr.y > height + 20 || dr.alpha <= 0.02) {
        dr.active = false;
      }
    }

    // 5. Update Sliding Micro-Trails
    for (let i = 0; i < MAX_TRAILS; i++) {
      const t = trails[i];
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) t.active = false;
    }

    // 6. Update Top-Edge Impact Splashes
    for (let i = 0; i < MAX_SPLASHES; i++) {
      const s = splashes[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) s.active = false;
    }

    render(elapsed, scanState);
  }

  function render(elapsed, scanState) {
    ctx.clearRect(0, 0, width, height);

    const tint = TOD_TINT[todKey] || TOD_TINT.night;
    const pCount = getActiveParticleCount();

    // 1. Synchronized 2D Optical Laser Contact Glint & Subtle Beam Bridge on Active Scanned Card
    if (scanState && scanState.active && scanState.intensity > 0.01) {
      const inten = scanState.intensity;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Crisp optical laser contact flare sweeping across the active specimen card
      if (scanState.activeCardIndex >= 0 && scanState.cardRectW > 0) {
        const cx = scanState.targetX;
        const cy = scanState.cardRectY;
        const ch = scanState.cardRectH;

        // Vertical optical laser scan line cutting down the glass card face
        const scanGrad = ctx.createLinearGradient(cx - 26, 0, cx + 26, 0);
        scanGrad.addColorStop(0, 'rgba(250, 79, 67, 0)');
        scanGrad.addColorStop(0.45, `rgba(250, 79, 67, ${0.26 * inten})`);
        scanGrad.addColorStop(0.5, `rgba(255, 224, 214, ${0.72 * inten})`);
        scanGrad.addColorStop(0.55, `rgba(250, 79, 67, ${0.26 * inten})`);
        scanGrad.addColorStop(1, 'rgba(250, 79, 67, 0)');
        ctx.fillStyle = scanGrad;
        ctx.fillRect(cx - 26, cy, 52, ch);

        // Top glass edge specular laser strike glint
        const rimGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 38);
        rimGrad.addColorStop(0, `rgba(255, 232, 224, ${0.85 * inten})`);
        rimGrad.addColorStop(0.35, `rgba(250, 79, 67, ${0.42 * inten})`);
        rimGrad.addColorStop(1, 'rgba(250, 79, 67, 0)');
        ctx.fillStyle = rimGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Render Atmospheric Weather Particles
    if (weatherMode === 'rain') {
      ctx.lineCap = 'round';
      for (let i = 0; i < pCount; i++) {
        const p = particles[i];
        const invSpeed = 1 / Math.hypot(p.vx, p.vy);
        const dx = p.vx * invSpeed * p.len;
        const dy = p.vy * invSpeed * p.len;

        // Check if raindrop is illuminated by the vermilion optical scan cone
        let redGlow = 0;
        if (scanState && scanState.active && scanState.intensity > 0.05) {
          const distToTarget = Math.hypot(p.x - scanState.targetX, p.y - scanState.targetY);
          if (distToTarget < 190) {
            redGlow = (1 - distToTarget / 190) * scanState.intensity;
          }
        }

        const r = Math.round(tint.r + (255 - tint.r) * redGlow);
        const g = Math.round(tint.g * (1 - redGlow * 0.65));
        const b = Math.round(tint.b * (1 - redGlow * 0.72));
        const a = p.alpha + redGlow * 0.35;

        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - dx, p.y - dy);
        ctx.stroke();
      }
    } else if (weatherMode === 'snow') {
      for (let i = 0; i < pCount; i++) {
        const p = particles[i];
        ctx.fillStyle = `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${p.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        if (p.depth > 0.65) {
          ctx.fillStyle = `rgba(255, 252, 246, ${(p.alpha * 0.55).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (weatherMode === 'autumn') {
      for (let i = 0; i < pCount; i++) {
        const p = particles[i];
        const sprite = leafSprites[p.spriteIdx];
        const tilt = 0.42 + 0.58 * Math.abs(Math.cos(elapsed * 2.1 + p.phase));
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, tilt);
        ctx.drawImage(sprite, -p.size, -p.size, p.size * 2, p.size * 2);
        ctx.restore();
      }
    } else {
      // Clear: subtle suspended studio dust motes
      for (let i = 0; i < pCount; i++) {
        const p = particles[i];
        const twinkle = 0.6 + 0.4 * Math.sin(elapsed * 1.8 + p.phase);
        ctx.fillStyle = `rgba(255, 248, 237, ${(p.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Render Top-Edge Raindrop Impact Splash Arcs on Liquid Glass Pills
    for (let i = 0; i < MAX_SPLASHES; i++) {
      const s = splashes[i];
      if (!s.active) continue;
      const t = s.life / s.maxLife;
      const alpha = (1 - t) * 0.52;
      const rad = s.size * (0.4 + t * 1.15);
      ctx.strokeStyle = `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(s.x, s.y, rad, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }

    // 4. Render Shimmering Moisture Trails Behind Sliding Droplets
    for (let i = 0; i < MAX_TRAILS; i++) {
      const tr = trails[i];
      if (!tr.active) continue;
      const fade = 1 - tr.life / tr.maxLife;
      ctx.fillStyle = `rgba(255, 248, 237, ${(fade * 0.32).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Render Refracted Liquid Glass Surface Droplets (Signature Specular + Caustic Rim!)
    for (let i = 0; i < MAX_DROPLETS; i++) {
      const d = droplets[i];
      if (d.state === 0) continue;
      const gr = glassRects[d.rectIdx];
      const isScannedCard =
        scanState &&
        scanState.active &&
        gr.isCard &&
        gr.cardIndex === scanState.activeCardIndex;

      const rx = d.r;
      const ry = d.r * d.stretch;

      // (a) Subtle dark lower meniscus shadow grounding the water lens onto frosted glass
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(d.x + 0.5, d.y + ry * 0.38, rx * 0.96, ry * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // (b) Translucent dark-refracted lens body
      ctx.fillStyle = isScannedCard
        ? 'rgba(250, 79, 67, 0.22)'
        : 'rgba(18, 15, 22, 0.28)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // (c) Bottom-right internal refracted caustic rim glow (signature liquid-glass look!)
      ctx.strokeStyle = isScannedCard
        ? `rgba(255, 130, 114, ${0.88})`
        : `rgba(${tint.r}, ${tint.g}, ${tint.b}, 0.62)`;
      ctx.lineWidth = Math.max(0.85, rx * 0.26);
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, rx * 0.84, ry * 0.84, 0, Math.PI * 0.08, Math.PI * 0.88);
      ctx.stroke();

      // (d) Crisp outer glass meniscus outline
      ctx.strokeStyle = isScannedCard
        ? 'rgba(255, 180, 170, 0.55)'
        : 'rgba(255, 248, 237, 0.28)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // (e) Razor-sharp top-left specular catchlight pinpoint
      ctx.fillStyle = 'rgba(255, 252, 246, 0.92)';
      ctx.beginPath();
      ctx.ellipse(
        d.x - rx * 0.34,
        d.y - ry * 0.36,
        Math.max(0.65, rx * 0.26),
        Math.max(0.55, ry * 0.2),
        -0.5,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // 6. Render Detached Falling Teardrop Drips Below Liquid Glass Buttons
    for (let i = 0; i < MAX_DRIPS; i++) {
      const dr = drips[i];
      if (!dr.active) continue;
      const tail = Math.min(14, dr.vy * 0.025);
      ctx.fillStyle = `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${(dr.alpha * 0.72).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(dr.x, dr.y - tail - dr.r);
      ctx.quadraticCurveTo(dr.x + dr.r, dr.y, dr.x, dr.y + dr.r * 1.15);
      ctx.quadraticCurveTo(dr.x - dr.r, dr.y, dr.x, dr.y - tail - dr.r);
      ctx.fill();

      // Catchlight on falling drop
      ctx.fillStyle = `rgba(255, 252, 246, ${(dr.alpha * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dr.x - dr.r * 0.25, dr.y + dr.r * 0.15, Math.max(0.6, dr.r * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Initialize dimensions, particle pool, and gleaming initial rain beads
  resize();
  for (let i = 0; i < MAX_PARTICLES; i++) initParticle(particles[i], true);
  seedInitialDroplets();

  return {
    resize,
    syncRects,
    setWeather,
    setTimeOfDay,
    update,
    getWeather: () => weatherMode,
    getActiveDropletCount: () => activeDropletCount,
  };
}

import * as THREE from 'three';

const SCAN_DURATION = 3.6; // seconds for a full smooth sweep across all 3 specimen cards
const AUTO_PULSE_INTERVAL = 15.0; // periodic subtle auto-pulse

export function createOpticalScan(scene) {
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  scene.add(beamGroup);

  const uniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uColor: { value: new THREE.Color(0xfa4f43) },
    uCoreColor: { value: new THREE.Color(0xffd2c7) },
  };

  // Custom Volumetric Laser Fan Shader
  const beamMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      varying vec2 vUv;

      void main() {
        // vUv.y = 0 at visor origin, 1 at far target end
        // vUv.x = 0..1 across fan width (0.5 is center spine)
        float dist = vUv.y;
        float across = abs(vUv.x - 0.5) * 2.0;

        // Sharp laser sheet core + wide soft volumetric fan scatter
        float core = exp(-across * across * 24.0);
        float fan = pow(max(0.0, 1.0 - across), 1.9) * 0.62;
        float edgeBeam = smoothstep(0.86, 0.94, across) * (1.0 - smoothstep(0.94, 1.0, across)) * 0.16;

        // Animated outward-propagating optical scanline waves
        float wave1 = 0.72 + 0.28 * sin(dist * 36.0 - uTime * 16.0);
        float wave2 = 0.85 + 0.15 * sin(across * 22.0 + uTime * 9.0);

        // Soft near/far attenuation
        float nearFade = smoothstep(0.0, 0.06, dist);
        float farFade = 1.0 - smoothstep(0.75, 1.0, dist);
        float lengthFalloff = pow(1.0 - dist * 0.55, 1.4);

        float alpha = (core * 0.88 + fan * wave1 * wave2 + edgeBeam) * nearFade * farFade * lengthFalloff * uIntensity;
        vec3 col = mix(uColor, uCoreColor, core * 0.65 * (1.0 - dist * 0.5));

        gl_FragColor = vec4(col * alpha * 1.45, alpha);
      }
    `,
  });

  // Build trapezoidal fan plane anchored at local (0,0,0) pointing along +Z (length = 1, scaled dynamically)
  function createFanGeometry(nearW, farW) {
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const pos = geo.attributes.position;
    // PlaneGeometry corners: (-0.5, 0.5), (0.5, 0.5), (-0.5, -0.5), (0.5, -0.5)
    // Remap so y=+0.5 -> z=0 (near visor), y=-0.5 -> z=1 (far target)
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const isFar = py < 0;
      const w = isFar ? farW : nearW;
      const z = isFar ? 1.0 : 0.0;
      pos.setXYZ(i, px * w, 0, z);
    }
    // Remap UVs so v=0 at visor (z=0), v=1 at far (z=1)
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, 1.0 - uv.getY(i));
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Primary wide optical scan fan sheet (horizontal fan)
  const primaryFan = new THREE.Mesh(createFanGeometry(0.055, 0.92), beamMat);
  beamGroup.add(primaryFan);

  // Secondary perpendicular volumetric cross-sheet (gives 3D depth from every camera angle)
  const crossFan = new THREE.Mesh(createFanGeometry(0.022, 0.28), beamMat);
  crossFan.rotation.z = Math.PI * 0.5;
  beamGroup.add(crossFan);

  // Subtle visor exit optical flare ring
  const flareGeo = new THREE.RingGeometry(0.025, 0.095, 24);
  const flareMat = new THREE.MeshBasicMaterial({
    color: 0xfa4f43,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const exitFlare = new THREE.Mesh(flareGeo, flareMat);
  exitFlare.position.z = 0.02;
  beamGroup.add(exitFlare);

  // Pre-allocated scratch math objects (ZERO per-frame GC)
  const _visorPos = new THREE.Vector3();
  const _targetWorld = new THREE.Vector3();
  const _ndc = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _originProj = new THREE.Vector3();
  const _targetProj = new THREE.Vector3();

  let active = false;
  let scanTime = 0;
  let idleTimer = AUTO_PULSE_INTERVAL - 1.3; // First subtle showcase pulse shortly after load
  let activeCardIndex = -1;

  const state = {
    active: false,
    intensity: 0,
    progress: 0,
    activeCardIndex: -1,
    headYaw: 0,
    headPitch: 0,
    originX: 0,
    originY: 0,
    targetX: 0,
    targetY: 0,
    cardRectX: 0,
    cardRectY: 0,
    cardRectW: 0,
    cardRectH: 0,
  };

  function trigger(durationOverride) {
    active = true;
    scanTime = 0;
    idleTimer = 0;
    state.active = true;
    if (durationOverride) {
      state._duration = durationOverride;
    } else {
      state._duration = SCAN_DURATION;
    }
  }

  function stop() {
    active = false;
    state.active = false;
    state.intensity = 0;
    state.activeCardIndex = -1;
    beamGroup.visible = false;
  }

  function update(dt, elapsed, camera, sentinel, cardElements, viewportW, viewportH, autoPulseEnabled) {
    uniforms.uTime.value = elapsed;

    if (!active) {
      if (autoPulseEnabled) {
        idleTimer += dt;
        if (idleTimer >= AUTO_PULSE_INTERVAL) {
          trigger();
        }
      }
      if (!active) {
        state.active = false;
        state.intensity = 0;
        state.activeCardIndex = -1;
        beamGroup.visible = false;
        return state;
      }
    }

    const duration = state._duration || SCAN_DURATION;
    scanTime += dt;
    if (scanTime >= duration) {
      stop();
      return state;
    }

    const progress = scanTime / duration;
    // Smooth attack and decay envelope
    const attack = THREE.MathUtils.smoothstep(progress, 0.0, 0.12);
    const decay = 1.0 - THREE.MathUtils.smoothstep(progress, 0.86, 1.0);
    const intensity = attack * decay;

    state.active = true;
    state.progress = progress;
    state.intensity = intensity;

    // Determine exact sweep point across the 3 specimen cards (01 -> 02 -> 03)
    const numCards = cardElements.length;
    let screenX = viewportW * (0.14 + progress * 0.56);
    let screenY = viewportH * 0.86;
    activeCardIndex = -1;

    if (numCards > 0) {
      // Smoothly interpolate across the horizontal span of the specimen rail
      const firstRect = cardElements[0].getBoundingClientRect();
      const lastRect = cardElements[numCards - 1].getBoundingClientRect();
      const railLeft = firstRect.left + firstRect.width * 0.1;
      const railRight = lastRect.right - lastRect.width * 0.1;
      const smoothP = progress * progress * (3 - 2 * progress); // smoothstep easing
      screenX = railLeft + (railRight - railLeft) * smoothP;
      screenY = firstRect.top + firstRect.height * 0.42;

      for (let i = 0; i < numCards; i++) {
        const r = cardElements[i].getBoundingClientRect();
        if (screenX >= r.left - 18 && screenX <= r.right + 18) {
          activeCardIndex = i;
          state.cardRectX = r.left;
          state.cardRectY = r.top;
          state.cardRectW = r.width;
          state.cardRectH = r.height;
          break;
        }
      }
    }

    state.activeCardIndex = activeCardIndex;
    state.targetX = screenX;
    state.targetY = screenY;

    // Project visor origin to 3D and 2D screen coordinates
    sentinel.getVisorWorldPosition(_visorPos);
    _originProj.copy(_visorPos).project(camera);
    state.originX = (_originProj.x * 0.5 + 0.5) * viewportW;
    state.originY = (-_originProj.y * 0.5 + 0.5) * viewportH;

    // Unproject target card screen point into 3D space along a plane near the camera foreground
    _ndc.set((screenX / viewportW) * 2 - 1, -(screenY / viewportH) * 2 + 1, 0.5);
    _ndc.unproject(camera);
    _dir.copy(_ndc).sub(camera.position).normalize();
    // Place laser terminus comfortably between sentinel and camera so volumetric beam sweeps across viewport
    const camDistToSentinel = camera.position.distanceTo(_visorPos);
    const hitDist = Math.max(1.1, camDistToSentinel * 0.62);
    _targetWorld.copy(camera.position).addScaledVector(_dir, hitDist);

    // Orient & scale volumetric beam from visor to target
    beamGroup.visible = intensity > 0.005;
    beamGroup.position.copy(_visorPos);
    beamGroup.lookAt(_targetWorld);
    const beamLen = _visorPos.distanceTo(_targetWorld);
    primaryFan.scale.set(1, 1, beamLen);
    crossFan.scale.set(1, 1, beamLen);

    uniforms.uIntensity.value = intensity;
    flareMat.opacity = intensity * 0.52;

    // Compute natural Sentinel head tracking angles toward the sweeping laser target
    const normX = (screenX / viewportW) * 2 - 1;
    const normY = -(screenY / viewportH) * 2 + 1;
    state.headYaw = THREE.MathUtils.clamp(normX * 0.52, -0.52, 0.52);
    state.headPitch = THREE.MathUtils.clamp(-normY * 0.34, -0.15, 0.36);

    // Project beam tip just in case needed
    _targetProj.copy(_targetWorld).project(camera);

    return state;
  }

  return {
    trigger,
    stop,
    update,
    isActive: () => active,
    getState: () => state,
  };
}

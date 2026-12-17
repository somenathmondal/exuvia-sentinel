import * as THREE from 'three';

export const TOD_PRESETS = {
  night: {
    label: 'NIGHT',
    zenith: 0x08070b,
    mid: 0x100d14,
    horizon: 0x1f1217,
    fog: 0x0c090e,
    fogDensity: 0.065,
    keyColor: 0xeaf0ff,
    keyIntensity: 3.1,
    keyPos: [2.4, 3.8, 3.2],
    rimLColor: 0xff5445,
    rimLIntensity: 3.8,
    rimRColor: 0x7aa4ed,
    rimRIntensity: 3.2,
    fillColor: 0xc29b70,
    fillIntensity: 1.1,
    hemiSky: 0x62708c,
    hemiGround: 0x181115,
    hemiIntensity: 1.15,
    haloColor: 0xfa4f43,
    haloIntensity: 0.24,
    visorBoost: 3.6,
    exposure: 1.22,
    envIntensity: 1.45,
  },
  sunset: {
    label: 'SUNSET',
    zenith: 0x160c17,
    mid: 0x33161e,
    horizon: 0x782c21,
    fog: 0x241115,
    fogDensity: 0.062,
    keyColor: 0xffa066,
    keyIntensity: 3.6,
    keyPos: [-2.8, 2.5, 2.8],
    rimLColor: 0xff5230,
    rimLIntensity: 4.5,
    rimRColor: 0x8a6ec4,
    rimRIntensity: 2.4,
    fillColor: 0xd9845b,
    fillIntensity: 1.35,
    hemiSky: 0x995950,
    hemiGround: 0x241214,
    hemiIntensity: 1.25,
    haloColor: 0xff6e3b,
    haloIntensity: 0.46,
    visorBoost: 3.0,
    exposure: 1.24,
    envIntensity: 1.45,
  },
  sunrise: {
    label: 'SUNRISE',
    zenith: 0x121726,
    mid: 0x292536,
    horizon: 0x784a42,
    fog: 0x1d1821,
    fogDensity: 0.06,
    keyColor: 0xffc6a1,
    keyIntensity: 3.3,
    keyPos: [3.2, 2.2, 2.6],
    rimLColor: 0xffa670,
    rimLIntensity: 3.5,
    rimRColor: 0x8ec0fa,
    rimRIntensity: 3.2,
    fillColor: 0xc4a693,
    fillIntensity: 1.4,
    hemiSky: 0x8ea0bd,
    hemiGround: 0x261c1d,
    hemiIntensity: 1.3,
    haloColor: 0xffaa75,
    haloIntensity: 0.36,
    visorBoost: 2.7,
    exposure: 1.24,
    envIntensity: 1.42,
  },
  afternoon: {
    label: 'AFTERNOON',
    zenith: 0x1c222c,
    mid: 0x2d3440,
    horizon: 0x4f5661,
    fog: 0x21262e,
    fogDensity: 0.052,
    keyColor: 0xfff8ed,
    keyIntensity: 3.8,
    keyPos: [1.8, 4.4, 3.4],
    rimLColor: 0xb0d0ff,
    rimLIntensity: 3.0,
    rimRColor: 0xf7dcb8,
    rimRIntensity: 2.6,
    fillColor: 0xa4b0c2,
    fillIntensity: 1.65,
    hemiSky: 0xc2cfe0,
    hemiGround: 0x2a292b,
    hemiIntensity: 1.5,
    haloColor: 0xdde7f5,
    haloIntensity: 0.25,
    visorBoost: 2.5,
    exposure: 1.28,
    envIntensity: 1.55,
  },
};

function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0d0a0f);

  const addPanel = (color, intensity, w, h, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  // Overhead architectural light strip (creates razor-sharp lacquer highlight across kabuto dome)
  addPanel(0xfff6e8, 3.2, 1.4, 12.0, [0, 7.5, 0.5], [Math.PI * 0.5, 0, 0.15]);
  // Front-right studio softbox
  addPanel(0xf0f4ff, 2.4, 4.5, 8.5, [6.2, 2.8, 4.5], [0, -Math.PI * 0.35, 0]);
  // Left vermilion-amber edge strip (signature Exuvia rim reflection on curved clearcoat)
  addPanel(0xff6b5c, 2.6, 2.2, 9.5, [-6.8, 2.0, 2.4], [0, Math.PI * 0.42, 0]);
  // Back-right cool steel accent strip
  addPanel(0x88b4f5, 2.2, 2.4, 9.0, [5.8, 2.5, -5.0], [0, -Math.PI * 0.72, 0]);
  // Warm horizon ring bounce
  addPanel(0xd9b382, 0.9, 14.0, 1.6, [0, -2.5, 5.8], [-0.2, Math.PI, 0]);
  // Subtle dark floor reflection absorber with warm rim
  addPanel(0x281c22, 0.5, 16.0, 16.0, [0, -6.5, 0], [-Math.PI * 0.5, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  return rt.texture;
}

export function createEnvironment(scene, renderer) {
  const envMap = buildStudioEnvironment(renderer);
  scene.environment = envMap;

  const fog = new THREE.FogExp2(TOD_PRESETS.night.fog, TOD_PRESETS.night.fogDensity);
  scene.fog = fog;

  // Custom procedural atmospheric backdrop dome (renders rich editorial depth behind sentinel)
  const skyUniforms = {
    uZenith: { value: new THREE.Color(TOD_PRESETS.night.zenith) },
    uMid: { value: new THREE.Color(TOD_PRESETS.night.mid) },
    uHorizon: { value: new THREE.Color(TOD_PRESETS.night.horizon) },
    uHalo: { value: new THREE.Color(TOD_PRESETS.night.haloColor) },
    uHaloIntensity: { value: TOD_PRESETS.night.haloIntensity },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uHalo;
      uniform float uHaloIntensity;
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.32, 0.58, h));
        col = mix(col, uZenith, smoothstep(0.55, 0.92, h));

        // Subtle sculptural aura directly behind the sentinel silhouette (-Z direction)
        vec3 haloDir = normalize(vec3(0.14, 0.06, -1.0));
        float haloDot = max(dot(d, haloDir), 0.0);
        float halo = pow(haloDot, 11.0) * uHaloIntensity;
        float subtleBreath = 0.92 + 0.08 * sin(uTime * 0.7);
        col += uHalo * halo * subtleBreath;

        // Subtle horizon mist band
        float band = exp(-pow((d.y + 0.04) * 6.5, 2.0)) * 0.12;
        col += uHorizon * band;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 24), skyMat);
  scene.add(skyDome);

  // Studio Lights
  const hemiLight = new THREE.HemisphereLight(
    TOD_PRESETS.night.hemiSky,
    TOD_PRESETS.night.hemiGround,
    TOD_PRESETS.night.hemiIntensity
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    TOD_PRESETS.night.keyColor,
    TOD_PRESETS.night.keyIntensity
  );
  keyLight.position.set(...TOD_PRESETS.night.keyPos);
  scene.add(keyLight);

  // Left dramatic vermilion/warm rim light
  const rimLeft = new THREE.DirectionalLight(
    TOD_PRESETS.night.rimLColor,
    TOD_PRESETS.night.rimLIntensity
  );
  rimLeft.position.set(-3.4, 2.4, -1.8);
  scene.add(rimLeft);

  // Right cool specular rim light
  const rimRight = new THREE.DirectionalLight(
    TOD_PRESETS.night.rimRColor,
    TOD_PRESETS.night.rimRIntensity
  );
  rimRight.position.set(3.2, 2.8, -1.9);
  scene.add(rimRight);

  // Subtle front under-fill so lower faceplate/collar details stay readable
  const fillLight = new THREE.PointLight(
    TOD_PRESETS.night.fillColor,
    TOD_PRESETS.night.fillIntensity,
    8.5,
    1.6
  );
  fillLight.position.set(-0.6, 1.05, 2.4);
  scene.add(fillLight);

  // Stage Floor & Wet Obsidian Monolith Plinth
  const stageGroup = new THREE.Group();
  stageGroup.position.y = 0;

  // Glossy rain-slicked floor disk
  const floorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b090d,
    metalness: 0.4,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
  });
  const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(14, 64), floorMat);
  floorMesh.rotation.x = -Math.PI * 0.5;
  floorMesh.position.y = -0.02;
  stageGroup.add(floorMesh);

  // Stepped Circular Obsidian Plinth
  const plinthMat = new THREE.MeshPhysicalMaterial({
    color: 0x100d12,
    metalness: 0.55,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, 0.1, 48), plinthMat);
  plinthBase.position.y = 0.03;
  stageGroup.add(plinthBase);

  const plinthTop = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.06, 48), plinthMat);
  plinthTop.position.y = 0.11;
  stageGroup.add(plinthTop);

  // Etched Vermilion & Gold Architectural Rings on Plinth
  const ringMatGold = new THREE.MeshStandardMaterial({
    color: 0xd6b174,
    metalness: 0.9,
    roughness: 0.28,
    emissive: 0x3b2a14,
    emissiveIntensity: 0.35,
  });
  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.0055, 8, 64), ringMatGold);
  ringOuter.rotation.x = Math.PI * 0.5;
  ringOuter.position.y = 0.082;
  stageGroup.add(ringOuter);

  const ringMatVermilion = new THREE.MeshBasicMaterial({
    color: 0xfa4f43,
    transparent: true,
    opacity: 0.65,
  });
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.755, 0.004, 8, 64), ringMatVermilion);
  ringInner.rotation.x = Math.PI * 0.5;
  ringInner.position.y = 0.142;
  stageGroup.add(ringInner);

  // Subtle architectural radial floor grid lines (zero extra draw calls via single LineSegments)
  const gridVerts = [];
  const gridSize = 9;
  const gridStep = 1.0;
  for (let i = -gridSize; i <= gridSize; i++) {
    gridVerts.push(-gridSize * gridStep, 0.002, i * gridStep, gridSize * gridStep, 0.002, i * gridStep);
    gridVerts.push(i * gridStep, 0.002, -gridSize * gridStep, i * gridStep, 0.002, gridSize * gridStep);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
  const gridMat = new THREE.LineBasicMaterial({
    color: 0xfff8ed,
    transparent: true,
    opacity: 0.065,
  });
  const floorGrid = new THREE.LineSegments(gridGeo, gridMat);
  stageGroup.add(floorGrid);

  scene.add(stageGroup);

  // Pre-allocated target state for zero-GC smooth TOD transitions
  let currentTod = 'night';
  const target = {
    zenith: new THREE.Color(TOD_PRESETS.night.zenith),
    mid: new THREE.Color(TOD_PRESETS.night.mid),
    horizon: new THREE.Color(TOD_PRESETS.night.horizon),
    fog: new THREE.Color(TOD_PRESETS.night.fog),
    halo: new THREE.Color(TOD_PRESETS.night.haloColor),
    keyColor: new THREE.Color(TOD_PRESETS.night.keyColor),
    keyPos: new THREE.Vector3(...TOD_PRESETS.night.keyPos),
    rimLColor: new THREE.Color(TOD_PRESETS.night.rimLColor),
    rimRColor: new THREE.Color(TOD_PRESETS.night.rimRColor),
    fillColor: new THREE.Color(TOD_PRESETS.night.fillColor),
    hemiSky: new THREE.Color(TOD_PRESETS.night.hemiSky),
    hemiGround: new THREE.Color(TOD_PRESETS.night.hemiGround),
    fogDensity: TOD_PRESETS.night.fogDensity,
    keyIntensity: TOD_PRESETS.night.keyIntensity,
    rimLIntensity: TOD_PRESETS.night.rimLIntensity,
    rimRIntensity: TOD_PRESETS.night.rimRIntensity,
    fillIntensity: TOD_PRESETS.night.fillIntensity,
    hemiIntensity: TOD_PRESETS.night.hemiIntensity,
    haloIntensity: TOD_PRESETS.night.haloIntensity,
    visorBoost: TOD_PRESETS.night.visorBoost,
    exposure: TOD_PRESETS.night.exposure,
    envIntensity: TOD_PRESETS.night.envIntensity,
  };

  const state = {
    visorBoost: TOD_PRESETS.night.visorBoost,
    envIntensity: TOD_PRESETS.night.envIntensity,
  };

  renderer.toneMappingExposure = TOD_PRESETS.night.exposure;
  scene.environmentIntensity = TOD_PRESETS.night.envIntensity;

  function setTimeOfDay(todKey) {
    const p = TOD_PRESETS[todKey];
    if (!p) return;
    currentTod = todKey;
    target.zenith.setHex(p.zenith);
    target.mid.setHex(p.mid);
    target.horizon.setHex(p.horizon);
    target.fog.setHex(p.fog);
    target.halo.setHex(p.haloColor);
    target.keyColor.setHex(p.keyColor);
    target.keyPos.set(p.keyPos[0], p.keyPos[1], p.keyPos[2]);
    target.rimLColor.setHex(p.rimLColor);
    target.rimRColor.setHex(p.rimRColor);
    target.fillColor.setHex(p.fillColor);
    target.hemiSky.setHex(p.hemiSky);
    target.hemiGround.setHex(p.hemiGround);
    target.fogDensity = p.fogDensity;
    target.keyIntensity = p.keyIntensity;
    target.rimLIntensity = p.rimLIntensity;
    target.rimRIntensity = p.rimRIntensity;
    target.fillIntensity = p.fillIntensity;
    target.hemiIntensity = p.hemiIntensity;
    target.haloIntensity = p.haloIntensity;
    target.visorBoost = p.visorBoost;
    target.exposure = p.exposure;
    target.envIntensity = p.envIntensity;
  }

  function update(dt, elapsed) {
    const k = 1 - Math.exp(-3.4 * dt);

    skyUniforms.uTime.value = elapsed;
    skyUniforms.uZenith.value.lerp(target.zenith, k);
    skyUniforms.uMid.value.lerp(target.mid, k);
    skyUniforms.uHorizon.value.lerp(target.horizon, k);
    skyUniforms.uHalo.value.lerp(target.halo, k);
    skyUniforms.uHaloIntensity.value += (target.haloIntensity - skyUniforms.uHaloIntensity.value) * k;

    fog.color.lerp(target.fog, k);
    fog.density += (target.fogDensity - fog.density) * k;

    keyLight.color.lerp(target.keyColor, k);
    keyLight.position.lerp(target.keyPos, k);
    keyLight.intensity += (target.keyIntensity - keyLight.intensity) * k;

    rimLeft.color.lerp(target.rimLColor, k);
    rimLeft.intensity += (target.rimLIntensity - rimLeft.intensity) * k;

    rimRight.color.lerp(target.rimRColor, k);
    rimRight.intensity += (target.rimRIntensity - rimRight.intensity) * k;

    fillLight.color.lerp(target.fillColor, k);
    fillLight.intensity += (target.fillIntensity - fillLight.intensity) * k;

    hemiLight.color.lerp(target.hemiSky, k);
    hemiLight.groundColor.lerp(target.hemiGround, k);
    hemiLight.intensity += (target.hemiIntensity - hemiLight.intensity) * k;

    state.visorBoost += (target.visorBoost - state.visorBoost) * k;
    state.envIntensity += (target.envIntensity - state.envIntensity) * k;
    scene.environmentIntensity = state.envIntensity;
    renderer.toneMappingExposure += (target.exposure - renderer.toneMappingExposure) * k;

    ringInner.material.opacity = 0.48 + 0.18 * Math.sin(elapsed * 2.0);
  }

  return {
    setTimeOfDay,
    update,
    getTimeOfDay: () => currentTod,
    getVisorBoost: () => state.visorBoost,
    getHaloColor: () => skyUniforms.uHalo.value,
  };
}

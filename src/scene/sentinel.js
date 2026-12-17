import * as THREE from 'three';

export const SPECIMENS = [
  {
    id: 0,
    code: '01 ASH VEIL',
    name: 'Ash Veil',
    lacquerColor: 0x131017,
    lacquerEmissive: 0x050307,
    lacquerMetalness: 0.42,
    lacquerRoughness: 0.14,
    trimColor: 0xd9b578,
    trimEmissive: 0x261a0a,
    cloakColor: 0x130f15,
    visorColor: 0xfa4f43,
    gunmetalColor: 0x292c36,
  },
  {
    id: 1,
    code: '02 ARGENT MOULT',
    name: 'Argent Moult',
    lacquerColor: 0x353d4a,
    lacquerEmissive: 0x070a10,
    lacquerMetalness: 0.86,
    lacquerRoughness: 0.13,
    trimColor: 0xeef2f7,
    trimEmissive: 0x1c212b,
    cloakColor: 0x161a21,
    visorColor: 0xff5a4f,
    gunmetalColor: 0x383f4d,
  },
  {
    id: 2,
    code: '03 CINDER BLOOM',
    name: 'Cinder Bloom',
    lacquerColor: 0x330d11,
    lacquerEmissive: 0x180406,
    lacquerMetalness: 0.48,
    lacquerRoughness: 0.12,
    trimColor: 0xe8884d,
    trimEmissive: 0x381508,
    cloakColor: 0x1a0c0e,
    visorColor: 0xff3b2d,
    gunmetalColor: 0x2b2023,
  },
];

function createCrescentCrestGeometry() {
  // Refined sweeping samurai crescent maedate crest with crisp silhouette
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.0);
  shape.bezierCurveTo(0.055, 0.012, 0.145, 0.065, 0.215, 0.175);
  shape.bezierCurveTo(0.185, 0.105, 0.12, 0.058, 0.04, 0.036);
  shape.lineTo(0.0, 0.078);
  shape.lineTo(-0.04, 0.036);
  shape.bezierCurveTo(-0.12, 0.058, -0.185, 0.105, -0.215, 0.175);
  shape.bezierCurveTo(-0.145, 0.065, -0.055, 0.012, 0, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 2,
    curveSegments: 20,
  });
  geo.translate(0, 0, -0.006);
  return geo;
}

function createCurvedLameGeometry(radius, height, arcAngle, thickness) {
  const shape = new THREE.Shape();
  const half = arcAngle * 0.5;
  const segs = 14;
  const rOut = radius + thickness * 0.5;
  const rIn = radius - thickness * 0.5;

  for (let i = 0; i <= segs; i++) {
    const a = -half + (arcAngle * i) / segs;
    const x = Math.sin(a) * rOut;
    const y = Math.cos(a) * rOut;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = -half + (arcAngle * i) / segs;
    const x = Math.sin(a) * rIn;
    const y = Math.cos(a) * rIn;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.0028,
    bevelSize: 0.0022,
    bevelSegments: 1,
  });
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, height * 0.5, 0);
  return geo;
}

function createPleatedPanelGeometry(topW, botW, height, pleats) {
  const segX = pleats * 4;
  const segY = 10;
  const geo = new THREE.PlaneGeometry(1, height, segX, segY);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const y = pos.getY(i);
    const t = 1 - (y + height * 0.5) / height;

    const w = topW + (botW - topW) * t;
    const x = u * w;
    const pleatDepth = (0.014 + 0.032 * t) * Math.sin(u * Math.PI * 2 * pleats);
    const drapeCurve = t * t * 0.16;
    pos.setXYZ(i, x, y - height * 0.5, pleatDepth - drapeCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createSentinel(scene) {
  const root = new THREE.Group();
  root.position.set(0, 0.14, 0);
  scene.add(root);

  // Shared PBR Materials
  const lacquerMat = new THREE.MeshPhysicalMaterial({
    color: SPECIMENS[0].lacquerColor,
    emissive: SPECIMENS[0].lacquerEmissive,
    metalness: SPECIMENS[0].lacquerMetalness,
    roughness: SPECIMENS[0].lacquerRoughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: SPECIMENS[0].gunmetalColor,
    metalness: 0.86,
    roughness: 0.32,
  });

  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x050406,
    metalness: 0.35,
    roughness: 0.78,
  });

  const trimMat = new THREE.MeshPhysicalMaterial({
    color: SPECIMENS[0].trimColor,
    emissive: SPECIMENS[0].trimEmissive,
    emissiveIntensity: 0.45,
    metalness: 0.94,
    roughness: 0.2,
    clearcoat: 0.6,
    clearcoatRoughness: 0.1,
  });

  const vermilionTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xca3128,
    emissive: 0xfa4f43,
    emissiveIntensity: 0.65,
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    color: SPECIMENS[0].cloakColor,
    metalness: 0.06,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xffd2cc,
    emissive: new THREE.Color(SPECIMENS[0].visorColor),
    emissiveIntensity: 3.6,
    roughness: 0.1,
    metalness: 0.1,
    toneMapped: false,
  });

  const irisMat = new THREE.MeshStandardMaterial({
    color: 0xffe4df,
    emissive: new THREE.Color(SPECIMENS[0].visorColor),
    emissiveIntensity: 4.4,
    roughness: 0.08,
    toneMapped: false,
  });

  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x160505,
    metalness: 0.12,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.68,
  });

  // =========================================================================
  // 1. LOWER BODY (Standing Armored Legs, Pelvis & Kusazuri Tassets)
  // =========================================================================
  const lowerBody = new THREE.Group();
  root.add(lowerBody);

  const buildLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.145, 0, 0);

    // Split-toe cybernetic sabaton foot
    const footBase = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.06, 0.25), lacquerMat);
    footBase.position.set(0, 0.03, 0.04);
    leg.add(footBase);

    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.09), lacquerMat);
    toeCap.position.set(0, 0.024, 0.175);
    toeCap.rotation.x = 0.14;
    leg.add(toeCap);

    const toeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.01, 0.02), trimMat);
    toeTrim.position.set(0, 0.048, 0.145);
    leg.add(toeTrim);

    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.1, 14), gunmetalMat);
    ankle.position.set(0, 0.095, 0.0);
    leg.add(ankle);

    // Sculpted Greave (Suneate)
    const shinCore = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.054, 0.36, 16), gunmetalMat);
    shinCore.position.set(0, 0.31, 0.0);
    leg.add(shinCore);

    const shinPlate = new THREE.Mesh(
      createCurvedLameGeometry(0.078, 0.33, Math.PI * 0.95, 0.016),
      lacquerMat
    );
    shinPlate.position.set(0, 0.31, 0.008);
    leg.add(shinPlate);

    const shinRidge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.3, 0.022), trimMat);
    shinRidge.position.set(0, 0.31, 0.088);
    leg.add(shinRidge);

    // Knee Poleyn Armor
    const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), lacquerMat);
    knee.scale.set(1.0, 1.15, 0.85);
    knee.position.set(0, 0.52, 0.055);
    leg.add(knee);

    const kneeCrest = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.045, 0.016), trimMat);
    kneeCrest.position.set(0, 0.525, 0.106);
    leg.add(kneeCrest);

    // Thigh Core & Lacquer Cuisse
    const thighCore = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.38, 16), gunmetalMat);
    thighCore.position.set(0, 0.72, 0.0);
    leg.add(thighCore);

    const thighPlate = new THREE.Mesh(
      createCurvedLameGeometry(0.098, 0.32, Math.PI * 1.1, 0.018),
      lacquerMat
    );
    thighPlate.position.set(0, 0.72, 0.004);
    thighPlate.rotation.y = side * 0.18;
    leg.add(thighPlate);

    return leg;
  };

  lowerBody.add(buildLeg(-1));
  lowerBody.add(buildLeg(1));

  // Pelvis & Obi Sash
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.16, 18), gunmetalMat);
  pelvis.position.set(0, 0.96, 0);
  lowerBody.add(pelvis);

  const obiBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.21, 0.1, 24), lacquerMat);
  obiBelt.position.set(0, 1.04, 0);
  lowerBody.add(obiBelt);

  const obiCord = new THREE.Mesh(new THREE.TorusGeometry(0.214, 0.01, 10, 32), vermilionTrimMat);
  obiCord.rotation.x = Math.PI * 0.5;
  obiCord.position.set(0, 1.04, 0);
  lowerBody.add(obiCord);

  const obiBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.07, 0.036), trimMat);
  obiBuckle.position.set(0, 1.04, 0.21);
  lowerBody.add(obiBuckle);

  // Kusazuri Tiered Hip Tassets
  const tassetAngles = [-0.42, 0.42, -1.32, 1.32, -2.55, 2.55];
  for (let i = 0; i < tassetAngles.length; i++) {
    const a = tassetAngles[i];
    const tassetHolder = new THREE.Group();
    tassetHolder.position.set(0, 1.0, 0);
    tassetHolder.rotation.y = a;

    for (let tier = 0; tier < 3; tier++) {
      const plate = new THREE.Mesh(
        createCurvedLameGeometry(0.232 + tier * 0.016, 0.095, 0.62, 0.014),
        lacquerMat
      );
      plate.position.y = -0.08 - tier * 0.095;
      tassetHolder.add(plate);

      if (tier === 2) {
        const edgeTrim = new THREE.Mesh(
          createCurvedLameGeometry(0.235 + tier * 0.016, 0.012, 0.6, 0.018),
          trimMat
        );
        edgeTrim.position.y = -0.13 - tier * 0.095;
        tassetHolder.add(edgeTrim);
      }
    }
    lowerBody.add(tassetHolder);
  }

  // =========================================================================
  // 2. UPPER TORSO, SCULPTED CUIRASS, SODE PAULDRONS & BACK-DRAPED CLOAK
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.08, 0);
  root.add(torsoGroup);

  const abCore = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.17, 0.22, 18), gunmetalMat);
  abCore.position.y = 0.11;
  torsoGroup.add(abCore);

  // Segmented Abdominal Lamellae
  for (let i = 0; i < 2; i++) {
    const abPlate = new THREE.Mesh(
      createCurvedLameGeometry(0.205 + i * 0.012, 0.075, Math.PI * 1.4, 0.016),
      lacquerMat
    );
    abPlate.position.set(0, 0.09 + i * 0.085, 0.01);
    torsoGroup.add(abPlate);
  }

  // Sculpted Glossy Obsidian Chest Cuirass (Dō) — fully unobstructed in front!
  const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.205, 0.34, 24), gunmetalMat);
  chestCore.scale.set(1.12, 1, 0.84);
  chestCore.position.y = 0.36;
  torsoGroup.add(chestCore);

  // Main Sculpted Curved Breastplate Shell
  const cuirassShell = new THREE.Mesh(
    createCurvedLameGeometry(0.245, 0.28, Math.PI * 1.18, 0.022),
    lacquerMat
  );
  cuirassShell.scale.set(1.12, 1.0, 0.86);
  cuirassShell.position.set(0, 0.38, 0.015);
  torsoGroup.add(cuirassShell);

  // Faceted Sculpted Pectoral Armor Plates + Brushed Gold Clavicles
  for (let side of [-1, 1]) {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.195, 0.105), lacquerMat);
    pec.position.set(side * 0.115, 0.42, 0.175);
    pec.rotation.set(-0.14, side * -0.26, side * 0.08);
    torsoGroup.add(pec);

    // Lower pectoral gold accent trim line
    const pecTrim = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.011, 0.02), trimMat);
    pecTrim.position.set(side * 0.115, 0.335, 0.228);
    pecTrim.rotation.set(-0.14, side * -0.26, side * 0.08);
    torsoGroup.add(pecTrim);

    // Sculpted Gold Clavicle Strap
    const clavicle = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.022, 0.048), trimMat);
    clavicle.position.set(side * 0.14, 0.535, 0.145);
    clavicle.rotation.set(0.2, side * -0.32, side * 0.2);
    torsoGroup.add(clavicle);
  }

  // Central Sternum Crest & Glowing Vermilion Optical Core Vent
  const sternumHousing = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.26, 0.095), lacquerMat);
  sternumHousing.position.set(0, 0.405, 0.205);
  sternumHousing.rotation.x = -0.08;
  torsoGroup.add(sternumHousing);

  const sternumFrame = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.175, 0.012), trimMat);
  sternumFrame.position.set(0, 0.41, 0.25);
  sternumFrame.rotation.x = -0.08;
  torsoGroup.add(sternumFrame);

  const sternumSlit = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.135, 0.014), visorMat);
  sternumSlit.position.set(0, 0.41, 0.255);
  sternumSlit.rotation.x = -0.08;
  torsoGroup.add(sternumSlit);

  // Sculpted High Samurai Collar Gorget (Nodowa)
  const gorgetBack = new THREE.Mesh(
    createCurvedLameGeometry(0.205, 0.155, Math.PI * 1.15, 0.022),
    lacquerMat
  );
  gorgetBack.position.set(0, 0.575, -0.02);
  gorgetBack.rotation.y = Math.PI;
  gorgetBack.rotation.x = -0.16;
  torsoGroup.add(gorgetBack);

  const gorgetFront = new THREE.Mesh(
    createCurvedLameGeometry(0.175, 0.075, Math.PI * 0.82, 0.018),
    lacquerMat
  );
  gorgetFront.position.set(0, 0.535, 0.025);
  gorgetFront.rotation.x = 0.22;
  torsoGroup.add(gorgetFront);

  const gorgetRim = new THREE.Mesh(
    createCurvedLameGeometry(0.184, 0.011, Math.PI * 0.8, 0.022),
    trimMat
  );
  gorgetRim.position.set(0, 0.574, 0.034);
  gorgetRim.rotation.x = 0.22;
  torsoGroup.add(gorgetRim);

  // Tightly Sculpted Layered Sode Pauldrons & Articulated Arms
  const buildArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.305, 0.495, 0);

    // Shoulder joint dome + glossy lacquer shoulder cap
    const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 16), gunmetalMat);
    arm.add(shoulderJoint);

    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      lacquerMat
    );
    shoulderCap.position.set(side * 0.015, 0.01, 0);
    shoulderCap.rotation.z = side * -0.45;
    arm.add(shoulderCap);

    // 4 Overlapping Curved Samurai Sode Pauldron Lames hugging the outer deltoid
    const sode = new THREE.Group();
    sode.position.set(side * -0.02, 0.015, 0);
    sode.rotation.z = side * -0.14;
    for (let t = 0; t < 4; t++) {
      const lame = new THREE.Mesh(
        createCurvedLameGeometry(0.125 + t * 0.012, 0.078, 1.48, 0.016),
        lacquerMat
      );
      lame.rotation.y = side * (Math.PI * 0.5);
      lame.position.set(side * (0.01 + t * 0.005), 0.042 - t * 0.068, 0);
      sode.add(lame);

      if (t === 0 || t === 3) {
        const piping = new THREE.Mesh(
          createCurvedLameGeometry(0.128 + t * 0.012, 0.011, 1.44, 0.02),
          t === 0 ? trimMat : vermilionTrimMat
        );
        piping.rotation.y = side * (Math.PI * 0.5);
        piping.position.set(side * (0.01 + t * 0.005), 0.074 - t * 0.082, 0);
        sode.add(piping);
      }
    }
    arm.add(sode);

    // Upper Arm
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.056, 0.28, 14), gunmetalMat);
    upperArm.position.set(side * 0.025, -0.17, 0);
    upperArm.rotation.z = side * 0.06;
    arm.add(upperArm);

    // Elbow Guard
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), lacquerMat);
    elbow.position.set(side * 0.036, -0.32, -0.01);
    arm.add(elbow);

    // Armored Forearm Vambrace
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.046, 0.27, 14), lacquerMat);
    forearm.position.set(side * 0.042, -0.47, 0.025);
    forearm.rotation.x = -0.14;
    arm.add(forearm);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 20), trimMat);
    cuff.rotation.x = Math.PI * 0.5 - 0.14;
    cuff.position.set(side * 0.042, -0.58, 0.042);
    arm.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.115, 0.075), gunmetalMat);
    hand.position.set(side * 0.042, -0.66, 0.058);
    hand.rotation.x = -0.08;
    arm.add(hand);

    return arm;
  };

  torsoGroup.add(buildArm(-1));
  torsoGroup.add(buildArm(1));

  // Pleated Matte Obsidian Cloak — Strictly Back & Outer Shoulders (NEVER occludes front cuirass!)
  const cloakGroup = new THREE.Group();
  cloakGroup.position.set(0, 0.54, -0.07);
  torsoGroup.add(cloakGroup);

  // Back-only shoulder drape cowl (theta = PI is -Z back, span +/- 0.55*PI around back only!)
  const mantleGeo = new THREE.CylinderGeometry(
    0.24,
    0.44,
    0.28,
    24,
    4,
    true,
    Math.PI * 0.56,
    Math.PI * 0.88
  );
  const mantle = new THREE.Mesh(mantleGeo, cloakMat);
  mantle.position.set(0, -0.08, -0.02);
  cloakGroup.add(mantle);

  const cloakPanels = [];
  const panelSpecs = [
    { angle: Math.PI, topW: 0.36, botW: 0.62, len: 1.42, pleats: 5, radius: 0.2, phase: 0.0 },
    { angle: Math.PI - 0.52, topW: 0.26, botW: 0.44, len: 1.36, pleats: 4, radius: 0.23, phase: 0.9 },
    { angle: Math.PI + 0.52, topW: 0.26, botW: 0.44, len: 1.36, pleats: 4, radius: 0.23, phase: 1.7 },
    { angle: Math.PI - 0.96, topW: 0.2, botW: 0.34, len: 1.24, pleats: 3, radius: 0.27, phase: 2.4 },
    { angle: Math.PI + 0.96, topW: 0.2, botW: 0.34, len: 1.24, pleats: 3, radius: 0.27, phase: 3.1 },
  ];

  for (const spec of panelSpecs) {
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(spec.angle) * spec.radius, -0.05, Math.cos(spec.angle) * spec.radius);
    pivot.rotation.y = spec.angle;

    const panelGeo = createPleatedPanelGeometry(spec.topW, spec.botW, spec.len, spec.pleats);
    const panelMesh = new THREE.Mesh(panelGeo, cloakMat);
    pivot.add(panelMesh);
    cloakGroup.add(pivot);
    cloakPanels.push({ pivot, phase: spec.phase });
  }

  // =========================================================================
  // 3. ARTICULATED CYBERNETIC NECK
  // =========================================================================
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.56, 0.0);
  torsoGroup.add(neckGroup);

  const neckCore = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.095, 0.2, 16), gunmetalMat);
  neckCore.position.y = 0.08;
  neckGroup.add(neckCore);

  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.088 - i * 0.004, 0.011, 8, 22),
      i % 2 === 0 ? lacquerMat : gunmetalMat
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.025 + i * 0.04;
    neckGroup.add(ring);
  }

  for (let side of [-1, 1]) {
    const tendon = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.18, 10), trimMat);
    tendon.position.set(side * 0.085, 0.08, 0.045);
    tendon.rotation.set(-0.22, 0, side * 0.24);
    neckGroup.add(tendon);
  }

  // =========================================================================
  // 4. SCULPTED KABUTO HEAD, FIERCE BROW BRIM, MENPO & DUAL ARTICULATED OPTICS
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.19, 0.01);
  neckGroup.add(headGroup);

  // Deep matte obsidian inner optical recess skull
  const skullCore = new THREE.Mesh(new THREE.SphereGeometry(0.148, 24, 20), darkRecessMat);
  skullCore.scale.set(0.92, 1.0, 1.0);
  skullCore.position.y = 0.095;
  headGroup.add(skullCore);

  // Sculpted Glossy Lacquer Kabuto Dome — wraps cleanly down to brow ridge (y = 0.115)
  const domePoints = [
    new THREE.Vector2(0.0, 0.275),
    new THREE.Vector2(0.05, 0.27),
    new THREE.Vector2(0.115, 0.245),
    new THREE.Vector2(0.165, 0.198),
    new THREE.Vector2(0.19, 0.145),
    new THREE.Vector2(0.196, 0.112),
    new THREE.Vector2(0.182, 0.108),
  ];
  const domeGeo = new THREE.LatheGeometry(domePoints, 40);
  const kabutoDome = new THREE.Mesh(domeGeo, lacquerMat);
  kabutoDome.scale.set(0.98, 1.0, 1.08);
  kabutoDome.position.set(0, 0.005, -0.006);
  headGroup.add(kabutoDome);

  // Zenith Tehen Cap Ring
  const tehenRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0075, 10, 24), trimMat);
  tehenRing.rotation.x = Math.PI * 0.5;
  tehenRing.position.set(0, 0.28, -0.006);
  headGroup.add(tehenRing);

  const tehenCore = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.014, 16), vermilionTrimMat);
  tehenCore.position.set(0, 0.278, -0.006);
  headGroup.add(tehenCore);

  // Fierce Forward-Slanted Kabuto Brow Visor Brim (Mabisashi) — negative X rot slopes front edge DOWN!
  const browPlate = new THREE.Mesh(
    createCurvedLameGeometry(0.192, 0.044, Math.PI * 0.88, 0.018),
    lacquerMat
  );
  browPlate.position.set(0, 0.128, 0.026);
  browPlate.rotation.x = -0.22;
  headGroup.add(browPlate);

  const browGoldEdge = new THREE.Mesh(
    createCurvedLameGeometry(0.198, 0.0085, Math.PI * 0.86, 0.016),
    trimMat
  );
  browGoldEdge.position.set(0, 0.112, 0.032);
  browGoldEdge.rotation.x = -0.22;
  headGroup.add(browGoldEdge);

  // Iconic Sweeping Crescent Maedate Crest mounted on upper brow
  const crestGeo = createCrescentCrestGeometry();
  const crestMesh = new THREE.Mesh(crestGeo, trimMat);
  crestMesh.position.set(0, 0.148, 0.198);
  crestMesh.rotation.x = -0.14;
  headGroup.add(crestMesh);

  // Central Vermilion Diamond Mon Emblem on Forehead Crest
  const monDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), vermilionTrimMat);
  monDiamond.scale.set(0.72, 1.35, 0.45);
  monDiamond.position.set(0, 0.172, 0.208);
  headGroup.add(monDiamond);

  // Tiered Lacquer Rear Neck Guard (Shikoro — 3 sweeping lames wrapping back of helmet)
  for (let i = 0; i < 3; i++) {
    const shikoro = new THREE.Mesh(
      createCurvedLameGeometry(0.204 + i * 0.02, 0.052, Math.PI * 1.15, 0.015),
      lacquerMat
    );
    shikoro.position.set(0, 0.072 - i * 0.046, -0.02 - i * 0.008);
    shikoro.rotation.y = Math.PI;
    shikoro.rotation.x = -0.22;
    headGroup.add(shikoro);
  }

  // Sweeping Side Cheek Guards (Fukigaeshi Wings)
  for (let side of [-1, 1]) {
    const wingGroup = new THREE.Group();
    wingGroup.position.set(side * 0.176, 0.072, 0.048);
    wingGroup.rotation.set(0.08, side * 0.56, side * -0.18);

    const wingPlate = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.125, 0.108), lacquerMat);
    wingGroup.add(wingPlate);

    const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.122, 0.013), trimMat);
    wingTrim.position.set(0, 0, 0.05);
    wingGroup.add(wingTrim);

    const wingAccent = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.045, 0.011), vermilionTrimMat);
    wingAccent.position.set(0, -0.01, 0.022);
    wingGroup.add(wingAccent);

    headGroup.add(wingGroup);
  }

  // Faceted Lower Cybernetic Menpo Jaw Mask (leaves wide fierce visor bay y=0.068..0.112!)
  const menpoMain = new THREE.Mesh(
    createCurvedLameGeometry(0.15, 0.078, Math.PI * 0.84, 0.022),
    lacquerMat
  );
  menpoMain.position.set(0, 0.022, 0.036);
  menpoMain.rotation.x = -0.14;
  headGroup.add(menpoMain);

  const menpoGoldRim = new THREE.Mesh(
    createCurvedLameGeometry(0.156, 0.007, Math.PI * 0.82, 0.016),
    trimMat
  );
  menpoGoldRim.position.set(0, 0.058, 0.04);
  menpoGoldRim.rotation.x = -0.14;
  headGroup.add(menpoGoldRim);

  const chinGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.038, 0.07, 6), lacquerMat);
  chinGuard.position.set(0, -0.036, 0.138);
  chinGuard.rotation.x = 0.24;
  headGroup.add(chinGuard);

  const chinTrim = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.011, 0.018), trimMat);
  chinTrim.position.set(0, -0.064, 0.168);
  headGroup.add(chinTrim);

  for (let v = 0; v < 3; v++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.072 - v * 0.01, 0.007, 0.016), gunmetalMat);
    slat.position.set(0, 0.008 - v * 0.016, 0.175 - v * 0.004);
    headGroup.add(slat);
  }

  // =========================================================================
  // 5. GLOWING VERMILION OPTICAL VISOR SLIT + DUAL ARTICULATED OPTIC LENSES
  // =========================================================================
  const visorOrigin = new THREE.Object3D();
  visorOrigin.position.set(0, 0.088, 0.165);
  headGroup.add(visorOrigin);

  // Razor-Sharp Curved Glowing Vermilion Optical Visor Slit
  const visorSlit = new THREE.Mesh(
    createCurvedLameGeometry(0.155, 0.01, Math.PI * 0.64, 0.007),
    visorMat
  );
  visorSlit.position.set(0, 0.088, 0.01);
  headGroup.add(visorSlit);

  // Dual Articulated Optic Lenses framed clearly inside the shadow bay
  const buildOpticLens = (side) => {
    const socket = new THREE.Group();
    socket.position.set(side * 0.058, 0.088, 0.144);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.029, 0.032, 20), gunmetalMat);
    barrel.rotation.x = Math.PI * 0.5;
    socket.add(barrel);

    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0034, 10, 24), trimMat);
    bezel.position.z = 0.016;
    socket.add(bezel);

    const eyePivot = new THREE.Group();
    eyePivot.position.z = 0.012;

    const irisRing = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0032, 10, 20), irisMat);
    irisRing.position.z = 0.007;
    eyePivot.add(irisRing);

    const pupilDot = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 12, 10), irisMat);
    pupilDot.position.z = 0.009;
    eyePivot.add(pupilDot);

    const lensDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      lensGlassMat
    );
    lensDome.rotation.x = Math.PI * 0.5;
    lensDome.position.z = 0.006;
    eyePivot.add(lensDome);

    socket.add(eyePivot);
    headGroup.add(socket);
    return eyePivot;
  };

  const eyeLeft = buildOpticLens(-1);
  const eyeRight = buildOpticLens(1);

  // Focused Local Visor Glow Light (casts subtle vermilion rim onto jaw & cheekbones without washing out forehead)
  const visorLight = new THREE.PointLight(0xfa4f43, 1.35, 1.8, 2.2);
  visorLight.position.set(0, 0.072, 0.24);
  headGroup.add(visorLight);

  // =========================================================================
  // STATE & ZERO-GC ANIMATION / SPECIMEN INTERPOLATION
  // =========================================================================
  let currentSpecimen = 0;
  const targetColors = {
    lacquer: new THREE.Color(SPECIMENS[0].lacquerColor),
    lacquerEmissive: new THREE.Color(SPECIMENS[0].lacquerEmissive),
    trim: new THREE.Color(SPECIMENS[0].trimColor),
    trimEmissive: new THREE.Color(SPECIMENS[0].trimEmissive),
    cloak: new THREE.Color(SPECIMENS[0].cloakColor),
    visor: new THREE.Color(SPECIMENS[0].visorColor),
    gunmetal: new THREE.Color(SPECIMENS[0].gunmetalColor),
    metalness: SPECIMENS[0].lacquerMetalness,
    roughness: SPECIMENS[0].lacquerRoughness,
  };

  let gazeYaw = 0;
  let gazePitch = 0;
  let windStrength = 1.0;

  function setSpecimen(index) {
    const spec = SPECIMENS[index];
    if (!spec) return;
    currentSpecimen = index;
    targetColors.lacquer.setHex(spec.lacquerColor);
    targetColors.lacquerEmissive.setHex(spec.lacquerEmissive);
    targetColors.trim.setHex(spec.trimColor);
    targetColors.trimEmissive.setHex(spec.trimEmissive);
    targetColors.cloak.setHex(spec.cloakColor);
    targetColors.visor.setHex(spec.visorColor);
    targetColors.gunmetal.setHex(spec.gunmetalColor);
    targetColors.metalness = spec.lacquerMetalness;
    targetColors.roughness = spec.lacquerRoughness;
  }

  function setWeatherWind(weatherMode) {
    if (weatherMode === 'rain') windStrength = 1.15;
    else if (weatherMode === 'autumn') windStrength = 1.45;
    else if (weatherMode === 'snow') windStrength = 0.72;
    else windStrength = 0.35;
  }

  function update(dt, elapsed, pointer, pointerActive, visorBoost, scanState) {
    const mk = 1 - Math.exp(-4.8 * dt);
    lacquerMat.color.lerp(targetColors.lacquer, mk);
    lacquerMat.emissive.lerp(targetColors.lacquerEmissive, mk);
    lacquerMat.metalness += (targetColors.metalness - lacquerMat.metalness) * mk;
    lacquerMat.roughness += (targetColors.roughness - lacquerMat.roughness) * mk;

    trimMat.color.lerp(targetColors.trim, mk);
    trimMat.emissive.lerp(targetColors.trimEmissive, mk);
    cloakMat.color.lerp(targetColors.cloak, mk);
    visorMat.emissive.lerp(targetColors.visor, mk);
    irisMat.emissive.lerp(targetColors.visor, mk);
    visorLight.color.lerp(targetColors.visor, mk);
    gunmetalMat.color.lerp(targetColors.gunmetal, mk);

    const scanSurge = scanState.active ? 1.0 + 0.75 * scanState.intensity : 1.0;
    const pulse = 0.94 + 0.06 * Math.sin(elapsed * 3.1);
    visorMat.emissiveIntensity = visorBoost * scanSurge * pulse;
    irisMat.emissiveIntensity = visorBoost * 1.25 * scanSurge;
    visorLight.intensity = 1.15 * scanSurge + (visorBoost - 2.4) * 0.2;

    let targetYaw;
    let targetPitch;

    if (scanState.active) {
      targetYaw = scanState.headYaw;
      targetPitch = scanState.headPitch;
    } else if (pointerActive) {
      targetYaw = THREE.MathUtils.clamp(pointer.x * 0.56, -0.58, 0.58);
      targetPitch = THREE.MathUtils.clamp(-pointer.y * 0.34, -0.34, 0.3);
    } else {
      targetYaw = Math.sin(elapsed * 0.52) * 0.34 + Math.sin(elapsed * 1.13) * 0.08;
      targetPitch = Math.sin(elapsed * 0.37 + 0.6) * 0.1 - 0.03;
    }

    const gk = 1 - Math.exp(-6.2 * dt);
    gazeYaw += (targetYaw - gazeYaw) * gk;
    gazePitch += (targetPitch - gazePitch) * gk;

    torsoGroup.rotation.y = gazeYaw * 0.14;
    neckGroup.rotation.y = gazeYaw * 0.28;
    neckGroup.rotation.x = gazePitch * 0.25;

    headGroup.rotation.y = gazeYaw * 0.58;
    headGroup.rotation.x = gazePitch * 0.62;
    headGroup.rotation.z = -gazeYaw * 0.08;

    const eyeYaw = gazeYaw * 0.35;
    const eyePitch = gazePitch * 0.35;
    eyeLeft.rotation.y = eyeYaw;
    eyeLeft.rotation.x = eyePitch;
    eyeRight.rotation.y = eyeYaw;
    eyeRight.rotation.x = eyePitch;

    const breath = Math.sin(elapsed * 1.45);
    torsoGroup.position.y = 1.08 + breath * 0.0095;
    torsoGroup.rotation.x = breath * 0.012;

    for (let i = 0; i < cloakPanels.length; i++) {
      const p = cloakPanels[i];
      const sway =
        (Math.sin(elapsed * 1.9 + p.phase) * 0.036 +
          Math.sin(elapsed * 3.4 + p.phase * 1.7) * 0.014) *
        windStrength;
      p.pivot.rotation.x = 0.06 + Math.abs(sway) * 0.55 + sway * 0.3;
      p.pivot.rotation.z = sway * 0.35;
    }
  }

  function getVisorWorldPosition(outVec) {
    return visorOrigin.getWorldPosition(outVec);
  }

  return {
    root,
    setSpecimen,
    setWeatherWind,
    update,
    getVisorWorldPosition,
    getSpecimenIndex: () => currentSpecimen,
  };
}

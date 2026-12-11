// @ts-nocheck
// camper-van.js
// Loads the accurate split-window camper van (camper-van.glb) and returns a
// three.js Group with the same shape as the prototype's procedural van:
//   - name "camper-bus", forward +X, width along Z, ground at y = 0
//   - userData.wheels: four groups, each with userData.spin
//     (roll forward with: spin.rotation.z = -distance / wheelRadius)
//   - userData.body, userData.wheelRadius, userData.length/width/height
//
// Needs three r150+ with GLTFLoader and the meshopt decoder (the file is
// meshopt-compressed).
//
//   import { loadCamperVan } from './camper-van.js';
//   const van = await loadCamperVan('./camper-van.glb', { lower: '#c8442b' });
//   scene.add(van);
//   // each frame: for (const w of van.userData.wheels) w.userData.spin.rotation.z = -dist / van.userData.wheelRadius;

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const DEFAULTS = {
  upper: null,          // upper paint, roof and front V (default cream #e3d9c2)
  lower: null,          // lower paint (default deep red #9c4a26)
  rim: null,            // painted wheel rims (default matches upper)
  bumper: null,         // bumpers (default matches upper)
  roofRack: true,       // chrome rack with luggage
  headlights: 0,        // headlight glow, 0..1+
  envIntensity: null,   // optional envMapIntensity override for every material
  shadows: true,        // castShadow / receiveShadow on every mesh
};

const WHEEL_RADIUS = 0.322; // 14" wheel with 5.60-15 style tyre, metres
let _loader;

export async function loadCamperVan(url = './camper-van.glb', options = {}) {
  const o = { ...DEFAULTS, ...options };
  if (!_loader) { _loader = new GLTFLoader(); _loader.setMeshoptDecoder(MeshoptDecoder); }
  const gltf = await _loader.loadAsync(url);
  const model = gltf.scene;

  // glTF file: +Z forward, +X = vehicle left. Turn it so +X is forward.
  model.rotation.y = Math.PI / 2;

  const root = new THREE.Group();
  root.name = 'camper-bus';
  root.add(model);

  const mats = new Map();
  model.traverse(n => {
    if (n.isMesh) {
      n.castShadow = n.receiveShadow = !!o.shadows;
      // clone so several vans can carry different colours
      if (!mats.has(n.material)) mats.set(n.material, n.material.clone());
      n.material = mats.get(n.material);
    }
  });
  const byName = name => [...mats.values()].filter(m => m.name === name);
  const tint = (name, c) => { if (c != null) byName(name).forEach(m => m.color.set(c)); };
  tint('PaintUpper', o.upper);
  tint('PaintLower', o.lower);
  tint('Rim', o.rim ?? o.upper);
  tint('Bumper', o.bumper ?? o.upper);
  if (o.headlights) byName('HeadlightLens').forEach(m => {
    m.emissive.set('#fff1c8'); m.emissiveIntensity = o.headlights;
  });
  if (o.envIntensity != null) mats.forEach(m => { m.envMapIntensity = o.envIntensity; });

  const rack = model.getObjectByName('RoofRack');
  if (rack) rack.visible = !!o.roofRack;

  // Re-parent each wheel's meshes under a "spin" group whose local Z is the
  // world axle (+Z), so spin.rotation.z = -dist / r rolls the van along +X.
  const wheels = [];
  for (const id of ['FL', 'FR', 'RL', 'RR']) {
    const hub = model.getObjectByName('Wheel_' + id);
    if (!hub) continue;
    const pivot = new THREE.Group();            // local Z -> glTF -X -> world +Z
    pivot.rotation.y = -Math.PI / 2;
    const spin = new THREE.Group();
    const inner = new THREE.Group();            // undo the pivot turn for the meshes
    inner.rotation.y = Math.PI / 2;
    [...hub.children].forEach(c => inner.add(c));
    spin.add(inner); pivot.add(spin); hub.add(pivot);
    hub.userData.spin = spin;
    hub.userData.id = id;
    wheels.push(hub);
  }

  root.userData = {
    wheels,
    body: model.getObjectByName('Body'),
    roofRack: rack,
    wheelRadius: WHEEL_RADIUS,
    length: 4.28, width: 1.75, height: 1.94, wheelbase: 2.40,
  };
  return root;
}

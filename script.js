
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ================= SCENE =================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b9d5);
scene.fog = new THREE.Fog(0x91b9d5, 100, 450);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 1000
);
camera.position.set(0, 5, 13);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

document.getElementById('game').prepend(renderer.domElement);

// ================= LIGHTS =================
scene.add(new THREE.HemisphereLight(0xffffff, 0x68734b, 2));

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(-30, 60, 20);
sun.castShadow = true;
scene.add(sun);

// ================= GROUND =================
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(600, 600),
  new THREE.MeshStandardMaterial({ color: 0x9a9a63 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);

// ================= ROAD =================
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(11, 600),
  new THREE.MeshStandardMaterial({
    color: 0x393d40,
    roughness: 0.95
  })
);
road.rotation.x = -Math.PI / 2;
road.position.y = 0;
scene.add(road);

// Road markings
for (let z = -295; z < 300; z += 12) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 6),
    new THREE.MeshBasicMaterial({ color: 0xe9dfb7 })
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.02, z);
  scene.add(line);
}

// Road edges
for (const x of [-5.7, 5.7]) {
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 600),
    new THREE.MeshStandardMaterial({ color: 0xc8c4a7 })
  );
  edge.position.set(x, 0.05, 0);
  scene.add(edge);
}

// ================= LANDSCAPE =================
for (let i = 0; i < 40; i++) {
  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x777e59 })
  );

  hill.scale.set(
    12 + Math.random() * 18,
    4 + Math.random() * 8,
    15
  );

  hill.position.set(
    (Math.random() > 0.5 ? 1 : -1) *
      (25 + Math.random() * 110),
    0,
    -250 + Math.random() * 500
  );

  scene.add(hill);
}

// ================= MAN TGX 2010 =================
const truck = new THREE.Group();
scene.add(truck);

let truckReady = false;

const loader = new GLTFLoader();
const message = document.getElementById('message');
const loading = document.getElementById('loading');

// Try common model filenames
const modelPaths = [
  './Assets/Trucks/MAN/man-tgx.glb',
  './Assets/Trucks/MAN/man_tgx_2010_v8__high-detail_semi-truck.glb',
  './Assets/Trucks/MAN/man_tgx_2010_v8__high-detail_semi-truck-1.glb'
];

function loadTruck(index) {
  if (index >= modelPaths.length) {
    if (loading) loading.style.display = 'none';
    if (message) {
      message.textContent =
        'MAN modeli topilmadi. GLB fayl nomini tekshiring.';
    }
    console.error('Tried model paths:', modelPaths);
    return;
  }

  if (message) message.textContent = 'MAN TGX yuklanmoqda...';

  loader.load(
    modelPaths[index],

    (gltf) => {
      const model = gltf.scene;

      // Calculate original dimensions
      const originalBox = new THREE.Box3().setFromObject(model);
      const originalSize = originalBox.getSize(new THREE.Vector3());

      const largest = Math.max(
        originalSize.x,
        originalSize.y,
        originalSize.z
      );

      if (!largest || !Number.isFinite(largest)) {
        if (message) message.textContent = '3D model o‘lchami xato.';
        return;
      }

      // Scale truck
      model.scale.setScalar(8 / largest);

      // Center model and put it on ground
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());

      model.position.x -= center.x;
      model.position.y -= box.min.y;
      model.position.z -= center.z;

      // Shadows
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      truck.add(model);
      truckReady = true;

      if (loading) loading.style.display = 'none';
      if (message) message.textContent = 'MAN TGX 2010 V8 tayyor!';

      console.log('Loaded MAN model:', modelPaths[index]);
      console.log('Model dimensions:', originalSize);
    },

    (progress) => {
      if (progress.total > 0 && message) {
        const percent = Math.round(
          progress.loaded / progress.total * 100
        );
        message.textContent = `MAN yuklanmoqda: ${percent}%`;
      }
    },

    (error) => {
      console.warn('Model path failed:', modelPaths[index], error);
      loadTruck(index + 1);
    }
  );
}

loadTruck(0);

// ================= CONTROLS =================
const input = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

function bindButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    input[key] = true;

    if (el.setPointerCapture) {
      el.setPointerCapture(e.pointerId);
    }
  });

  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(
    (event) => {
      el.addEventListener(event, () => {
        input[key] = false;
      });
    }
  );
}

bindButton('gas', 'gas');
bindButton('brake', 'brake');
bindButton('left', 'left');
bindButton('right', 'right');

// ================= DRIVING =================
let speed = 0;
let steering = 0;

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (input.gas) speed += 12 * dt;
  else speed -= 2 * dt;

  if (input.brake) speed -= 25 * dt;

  speed = THREE.MathUtils.clamp(speed, 0, 120);

  if (input.left) steering -= 1.5 * dt;
  if (input.right) steering += 1.5 * dt;

  steering *= 0.98;
  steering = THREE.MathUtils.clamp(steering, -0.65, 0.65);

  if (truckReady) {
    truck.position.z -= speed * dt * 0.12;

    truck.position.x += steering * speed * dt * 0.025;

    truck.position.x = THREE.MathUtils.clamp(
      truck.position.x, -3.5, 3.5
    );

    truck.rotation.y = -steering * 0.25;
  }

  // Follow camera
  camera.position.x +=
    (truck.position.x - camera.position.x) * 0.04;

  camera.position.z = truck.position.z + 13;
  camera.position.y = 5;

  camera.lookAt(
    truck.position.x,
    1.8,
    truck.position.z - 3
  );

  const speedDisplay = document.getElementById('speed');
  const gearDisplay = document.getElementById('gear');

  if (speedDisplay) {
    speedDisplay.textContent = Math.round(speed);
  }

  if (gearDisplay) {
    gearDisplay.textContent = speed < 1 ? 'N' : 'D';
  }

  renderer.render(scene, camera);
}

animate();

// ================= RESIZE =================
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

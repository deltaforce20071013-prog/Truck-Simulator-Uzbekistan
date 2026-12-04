
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b9d5);
scene.fog = new THREE.Fog(0x91b9d5, 80, 350);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 1000
);

camera.position.set(0, 5, 11);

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

// LIGHTING
scene.add(new THREE.HemisphereLight(0xffffff, 0x68734b, 2));

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(-30, 60, 20);
sun.castShadow = true;
scene.add(sun);

// TERRAIN
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500),
  new THREE.MeshStandardMaterial({ color: 0x9a9a63 })
);

ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);

// ROAD
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(11, 500),
  new THREE.MeshStandardMaterial({
    color: 0x393d40,
    roughness: 0.95
  })
);

road.rotation.x = -Math.PI / 2;
road.position.y = 0;
scene.add(road);

// ROAD LINES
for (let z = -245; z < 250; z += 12) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 6),
    new THREE.MeshBasicMaterial({ color: 0xe9dfb7 })
  );

  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.02, z);
  scene.add(line);
}

// ROAD SIDES
for (const x of [-5.7, 5.7]) {
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 500),
    new THREE.MeshStandardMaterial({ color: 0xc8c4a7 })
  );
  edge.position.set(x, 0.05, 0);
  scene.add(edge);
}

// DISTANT LANDSCAPE
for (let i = 0; i < 30; i++) {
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
      (25 + Math.random() * 100),
    0,
    -150 + Math.random() * 300
  );

  scene.add(hill);
}

// TRUCK MODEL
const truck = new THREE.Group();
scene.add(truck);

let truckReady = false;

const loader = new GLTFLoader();

loader.load(
  './Assets/Trucks/MAN/man-tgx.glb',
  (gltf) => {
    const model = gltf.scene;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());

    const largest = Math.max(size.x, size.y, size.z);
    const scale = 4.5 / largest;

    model.scale.setScalar(scale);

    const newBox = new THREE.Box3().setFromObject(model);
    model.position.y -= newBox.min.y;

    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    truck.add(model);
    truckReady = true;

    document.getElementById('loading').style.display = 'none';
    document.getElementById('message').textContent =
      'MAN TGX yuklandi';
  },
  undefined,
  (error) => {
    document.getElementById('message').textContent =
      'MAN modeli topilmadi. Assets papkasini tekshiring.';
    console.error(error);
  }
);

// CONTROLS
const input = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

function bindButton(id, key) {
  const el = document.getElementById(id);

  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    input[key] = true;
    el.setPointerCapture(e.pointerId);
  });

  ['pointerup', 'pointercancel', 'lostpointercapture']
    .forEach(event => el.addEventListener(event, () => {
      input[key] = false;
    }));
}

bindButton('gas', 'gas');
bindButton('brake', 'brake');
bindButton('left', 'left');
bindButton('right', 'right');

let speed = 0;
let steering = 0;

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(renderer.info.render.frame ? 0.016 : 0.016, 0.033);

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
  }

  camera.position.x +=
    (truck.position.x - camera.position.x) * 0.04;

  camera.position.z = truck.position.z + 11;
  camera.position.y = 5;

  camera.lookAt(
    truck.position.x,
    1.5,
    truck.position.z - 3
  );

  document.getElementById('speed').textContent =
    Math.round(speed);

  document.getElementById('gear').textContent =
    speed < 1 ? 'N' : 'D';

  renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
  

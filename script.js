
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ======================================
// SETTINGS
// ======================================

const MODEL_URL = './Assets/Trucks/MAN/man-tgx.glb';

const game = document.getElementById('game');
const loadingScreen = document.getElementById('loading-screen');
const loadingStatus = document.getElementById('loading-status');
const progressBar = document.getElementById('progress-bar');
const progressPercent = document.getElementById('progress-percent');
const errorBox = document.getElementById('error-box');
const errorMessage = document.getElementById('error-message');
const retryButton = document.getElementById('retry-button');
const controls = document.getElementById('controls');
const hud = document.getElementById('hud');

// ======================================
// SCENE
// ======================================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b9d5);
scene.fog = new THREE.Fog(0x91b9d5, 100, 250);

const camera = new THREE.PerspectiveCamera(
  65,
  innerWidth / innerHeight,
  0.1,
  500
);

camera.position.set(0, 5, 34);

// ======================================
// RENDERER
// ======================================

let renderer;

try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });
} catch (error) {
  showError(
    'WEBGL_ERROR',
    'Telefoningiz brauzerida WebGL ishga tushmadi. Chrome brauzerini yangilang yoki grafik imkoniyatlarini tekshiring.'
  );
  throw error;
}

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

game.prepend(renderer.domElement);

// ======================================
// LIGHTING
// ======================================

scene.add(
  new THREE.HemisphereLight(0xffffff, 0x68734b, 2)
);

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(-30, 60, 20);
sun.castShadow = true;
scene.add(sun);

// ======================================
// 100 x 100 METER TERRAIN
// ======================================

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({
    color: 0x9a9a63,
    roughness: 1
  })
);

ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);

// ======================================
// ROAD
// ======================================

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(11, 100),
  new THREE.MeshStandardMaterial({
    color: 0x393d40,
    roughness: 0.95
  })
);

road.rotation.x = -Math.PI / 2;
road.position.y = 0;
scene.add(road);

// Road center lines
for (let z = -45; z <= 45; z += 12) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 6),
    new THREE.MeshBasicMaterial({
      color: 0xe9dfb7
    })
  );

  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.02, z);
  scene.add(line);
}

// Road borders
for (const x of [-5.7, 5.7]) {
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 100),
    new THREE.MeshStandardMaterial({
      color: 0xc8c4a7
    })
  );

  edge.position.set(x, 0.05, 0);
  scene.add(edge);
}

// ======================================
// TERRAIN DETAILS
// ======================================

for (let i = 0; i < 18; i++) {
  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshStandardMaterial({
      color: 0x777e59
    })
  );

  hill.scale.set(
    3 + Math.random() * 7,
    2 + Math.random() * 4,
    4 + Math.random() * 7
  );

  const side = Math.random() > 0.5 ? 1 : -1;

  hill.position.set(
    side * (12 + Math.random() * 30),
    -1,
    -45 + Math.random() * 90
  );

  scene.add(hill);
}

// ======================================
// TRUCK
// ======================================

const truck = new THREE.Group();
scene.add(truck);

truck.position.set(0, 0, 20);

let truckReady = false;
let loadingFinished = false;

const loader = new GLTFLoader();

function setProgress(percent, status) {
  const value = Math.max(0, Math.min(100, percent));

  progressBar.style.width = value + '%';
  progressPercent.textContent = Math.round(value) + '%';
  loadingStatus.textContent = status;
}

function showError(type, description) {
  loadingStatus.textContent = 'Yuklash muvaffaqiyatsiz';
  errorBox.hidden = false;
  errorMessage.textContent =
    'Xatolik turi: ' + type + '. ' + description;

  progressBar.style.width = '0%';
  progressPercent.textContent = '0%';

  controls.hidden = true;
  hud.hidden = true;
  loadingScreen.hidden = false;

  console.error(type, description);
}

function startGame() {
  loadingScreen.hidden = true;
  controls.hidden = false;
  hud.hidden = false;
  loadingFinished = true;
}

// ======================================
// LOAD REAL MAN TGX GLB
// ======================================

async function loadTruck() {
  controls.hidden = true;
  hud.hidden = true;
  loadingScreen.hidden = false;
  errorBox.hidden = true;

  setProgress(0, 'MAN TGX fayli tekshirilmoqda...');

  if (truckReady) {
    truck.clear();
    truckReady = false;
  }

  try {
    // Check whether the exact file exists
    const response = await fetch(MODEL_URL, {
      method: 'HEAD',
      cache: 'no-store'
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw {
          type: 'FILE_NOT_FOUND',
          message: 'man-tgx.glb fayli topilmadi. GitHub papkasidagi fayl nomi va manzilini tekshiring.'
        };
      }

      throw {
        type: 'HTTP_ERROR',
        message: 'Server xatolik qaytardi: HTTP ' + response.status
      };
    }

    setProgress(5, 'MAN TGX yuklanmoqda...');

    loader.load(
      MODEL_URL,

      (gltf) => {
        try {
          setProgress(95, '3D model sahnaga joylashtirilmoqda...');

          const model = gltf.scene;

          if (!model) {
            throw new Error('3D sahna topilmadi');
          }

          // Calculate dimensions
          const originalBox = new THREE.Box3().setFromObject(model);
          const originalSize = originalBox.getSize(
            new THREE.Vector3()
          );

          const largest = Math.max(
            originalSize.x,
            originalSize.y,
            originalSize.z
          );

          if (!largest || !Number.isFinite(largest)) {
            throw new Error('Model o‘lchami noto‘g‘ri');
          }

          // Model size
          model.scale.setScalar(8 / largest);

          // Center model and place on ground
          const box = new THREE.Box3().setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());

          model.position.x -= center.x;
          model.position.y -= box.min.y;
          model.position.z -= center.z;

          // Enable shadows
          model.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });

          truck.add(model);
          truckReady = true;

          setProgress(100, 'MAN TGX 2010 V8 tayyor!');

          setTimeout(() => {
            if (truckReady) startGame();
          }, 500);

        } catch (error) {
          showError(
            'MODEL_PROCESSING_ERROR',
            'Model sahnaga joylashtirilmadi: ' + error.message
          );
        }
      },

      (progress) => {
        if (progress.total > 0) {
          const percent = 5 + (
            progress.loaded / progress.total
          ) * 85;

          setProgress(
            percent,
            'MAN TGX yuklanmoqda...'
          );
        } else {
          loadingStatus.textContent =
            'MAN TGX yuklanmoqda...';
        }
      },

      (error) => {
        showError(
          'MODEL_LOAD_ERROR',
          'GLB fayli o‘qilmadi. Fayl buzilgan yoki ichki 3D ma’lumotlarida muammo bor.'
        );
        console.error(error);
      }
    );

  } catch (error) {
    showError(
      error.type || 'NETWORK_ERROR',
      error.message || 'Internet yoki server bilan aloqa uzildi.'
    );
  }
}

// ======================================
// CONTROLS
// ======================================

const input = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

function bindButton(id, key) {
  const element = document.getElementById(id);

  element.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    input[key] = true;

    element.setPointerCapture(event.pointerId);
  });

  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(
    (eventName) => {
      element.addEventListener(eventName, () => {
        input[key] = false;
      });
    }
  );
}

bindButton('gas', 'gas');
bindButton('brake', 'brake');
bindButton('left', 'left');
bindButton('right', 'right');

retryButton.addEventListener('click', loadTruck);

// ======================================
// DRIVING
// ======================================

let speed = 0;
let steering = 0;

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (truckReady && loadingFinished) {
    if (input.gas) speed += 12 * dt;
    else speed -= 2 * dt;

    if (input.brake) speed -= 25 * dt;

    speed = THREE.MathUtils.clamp(speed, 0, 120);

    if (input.left) steering -= 1.5 * dt;
    if (input.right) steering += 1.5 * dt;

    steering *= 0.98;
    steering = THREE.MathUtils.clamp(
      steering, -0.65, 0.65
    );

    truck.position.z -= speed * dt * 0.12;

    // Keep truck inside the 100m terrain
    truck.position.z = THREE.MathUtils.clamp(
      truck.position.z, -38, 38
    );

    truck.position.x += steering * speed * dt * 0.025;

    truck.position.x = THREE.MathUtils.clamp(
      truck.position.x, -3.5, 3.5
    );

    truck.rotation.y = -steering * 0.25;

    document.getElementById('speed').textContent =
      Math.round(speed);

    document.getElementById('gear').textContent =
      speed < 1 ? 'N' : 'D';
  }

  // Follow camera
  camera.position.x +=
    (truck.position.x - camera.position.x) * 0.04;

  camera.position.z = truck.position.z + 14;
  camera.position.y = 5;

  camera.lookAt(
    truck.position.x,
    1.8,
    truck.position.z - 3
  );

  renderer.render(scene, camera);
}

animate();

// ======================================
// RESIZE
// ======================================

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
});

// START
loadTruck();
  

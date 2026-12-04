
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ==========================================
// SETTINGS
// ==========================================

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

// ==========================================
// SCENE
// ==========================================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b9d5);
scene.fog = new THREE.Fog(0x91b9d5, 100, 250);

const camera = new THREE.PerspectiveCamera(
  65,
  innerWidth / innerHeight,
  0.1,
  500
);

// ==========================================
// RENDERER
// ==========================================

let renderer;

try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });
} catch (error) {
  loadingStatus.textContent = 'WebGL ishga tushmadi';
  errorBox.hidden = false;
  errorMessage.textContent =
    'WEBGL_ERROR: Telefon brauzeri 3D grafikani ishga tushira olmadi.';
  throw error;
}

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

game.prepend(renderer.domElement);

// ==========================================
// LIGHTING
// ==========================================

scene.add(
  new THREE.HemisphereLight(0xffffff, 0x68734b, 2)
);

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(-30, 60, 20);
sun.castShadow = true;
scene.add(sun);

// ==========================================
// 100 x 100 METER TERRAIN
// ==========================================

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

// ==========================================
// ROAD
// ==========================================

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

// Road center markings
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

// Road edges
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

// ==========================================
// LANDSCAPE
// ==========================================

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

// ==========================================
// MAN TGX TRUCK
// ==========================================

const truck = new THREE.Group();
scene.add(truck);

truck.position.set(0, 0, 20);

let truckReady = false;
let loadingFinished = false;

const loader = new GLTFLoader();

// ==========================================
// LOADING SYSTEM
// ==========================================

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

// ==========================================
// LOAD MODEL
// ==========================================

function loadTruck() {
  controls.hidden = true;
  hud.hidden = true;
  loadingScreen.hidden = false;
  errorBox.hidden = true;

  truck.clear();
  truckReady = false;
  loadingFinished = false;

  setProgress(0, 'MAN TGX fayli tekshirilmoqda...');

  fetch(MODEL_URL, { method: 'HEAD', cache: 'no-store' })
    .then(response => {
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(
            'FILE_NOT_FOUND: man-tgx.glb fayli topilmadi.'
          );
        }

        throw new Error(
          'HTTP_ERROR: Server javobi ' + response.status
        );
      }

      setProgress(5, 'MAN TGX yuklanmoqda...');

      loader.load(
        MODEL_URL,

        (gltf) => {
          try {
            const model = gltf.scene;

            if (!model) {
              throw new Error('3D model topilmadi');
            }

            // Calculate model dimensions
            const originalBox = new THREE.Box3()
              .setFromObject(model);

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

            // Model scale
            model.scale.setScalar(8 / largest);

            // Center model and place wheels on ground
            const box = new THREE.Box3()
              .setFromObject(model);

            const center = box.getCenter(
              new THREE.Vector3()
            );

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

            setProgress(100, 'MAN TGX 2010 V8 tayyor!');

            setTimeout(() => {
              if (truckReady) {
                startGame();
              }
            }, 500);

          } catch (error) {
            showError(
              'MODEL_PROCESSING_ERROR',
              error.message
            );
          }
        },

        (progress) => {
          if (progress.total > 0) {
            const percent = 5 +
              (progress.loaded / progress.total) * 85;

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
            'GLB fayli o‘qilmadi. Fayl buzilgan yoki format noto‘g‘ri.'
          );

          console.error(error);
        }
      );
    })
    .catch(error => {
      showError(
        'FILE_OR_NETWORK_ERROR',
        error.message
      );
    });
}

// ==========================================
// DRIVING CONTROLS
// ==========================================

const input = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

function bindButton(id, key) {
  const element = document.getElementById(id);

  if (!element) return;

  element.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    input[key] = true;

    element.setPointerCapture(event.pointerId);
  });

  [
    'pointerup',
    'pointercancel',
    'lostpointercapture'
  ].forEach(eventName => {
    element.addEventListener(eventName, () => {
      input[key] = false;
    });
  });
}

bindButton('gas', 'gas');
bindButton('brake', 'brake');
bindButton('left', 'left');
bindButton('right', 'right');

// ==========================================
// EXTERNAL 360 CAMERA
// ==========================================

let cameraAngle = Math.PI;
let cameraHeight = 5;
let cameraDistance = 14;

let dragging = false;
let lastPointerX = 0;
let lastPointerY = 0;

renderer.domElement.addEventListener('pointerdown', (event) => {
  dragging = true;

  lastPointerX = event.clientX;
  lastPointerY = event.clientY;

  renderer.domElement.setPointerCapture(event.pointerId);
});

renderer.domElement.addEventListener('pointermove', (event) => {
  if (!dragging) return;

  const dx = event.clientX - lastPointerX;
  const dy = event.clientY - lastPointerY;

  cameraAngle -= dx * 0.008;

  cameraHeight = THREE.MathUtils.clamp(
    cameraHeight + dy * 0.04,
    2,
    14
  );

  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
});

function stopCameraDrag() {
  dragging = false;
}

renderer.domElement.addEventListener(
  'pointerup',
  stopCameraDrag
);

renderer.domElement.addEventListener(
  'pointercancel',
  stopCameraDrag
);

// ==========================================
// CAMERA FOLLOW
// ==========================================

function updateCamera() {
  const target = new THREE.Vector3(
    truck.position.x,
    2,
    truck.position.z
  );

  camera.position.set(
    truck.position.x +
      Math.sin(cameraAngle) * cameraDistance,

    truck.position.y + cameraHeight,

    truck.position.z +
      Math.cos(cameraAngle) * cameraDistance
  );

  camera.lookAt(target);
}

// ==========================================
// ENGINE AND STEERING
// ==========================================

let speed = 0;
let steering = 0;

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (truckReady && loadingFinished) {

    // Acceleration
    if (input.gas) {
      speed += 12 * dt;
    } else {
      speed -= 2 * dt;
    }

    // Brake
    if (input.brake) {
      speed -= 25 * dt;
    }

    speed = THREE.MathUtils.clamp(speed, 0, 120);

    // Steering
    let targetSteering = 0;

    if (input.left) {
      targetSteering = -0.55;
    }

    if (input.right) {
      targetSteering = 0.55;
    }

    steering = THREE.MathUtils.lerp(
      steering,
      targetSteering,
      Math.min(1, dt * 5)
    );

    // Turn truck
    truck.rotation.y = steering * 0.8;

    // Move FORWARD in model's +Z direction
    const distance = speed * dt * 0.12;

    truck.position.x +=
      Math.sin(truck.rotation.y) * distance;

    truck.position.z +=
      Math.cos(truck.rotation.y) * distance;

    // Terrain boundaries
    truck.position.x = THREE.MathUtils.clamp(
      truck.position.x,
      -40,
      40
    );

    truck.position.z = THREE.MathUtils.clamp(
      truck.position.z,
      -40,
      40
    );

    // Speed and gear
    document.getElementById('speed').textContent =
      Math.round(speed);

    document.getElementById('gear').textContent =
      speed < 1 ? 'N' : 'D';
  }

  updateCamera();

  renderer.render(scene, camera);
}

animate();

// ==========================================
// RESIZE
// ==========================================

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
});

// ==========================================
// RETRY
// ==========================================

retryButton.addEventListener('click', loadTruck);

// START GAME
loadTruck();
              

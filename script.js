
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_URL = "./Assets/Trucks/MAN/man-tgx.glb";

// Agar MAN orqa tomoni bilan yursa, 1 ni -1 ga almashtiramiz.
const MODEL_FORWARD = 1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 80, 180);

const camera = new THREE.PerspectiveCamera(
  65,
  window.innerWidth / window.innerHeight,
  0.1,
  500
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

document.body.appendChild(renderer.domElement);
renderer.domElement.style.position = "fixed";
renderer.domElement.style.inset = "0";
renderer.domElement.style.zIndex = "0";
renderer.domElement.style.touchAction = "none";

// LIGHTING
scene.add(new THREE.HemisphereLight(0xffffff, 0x596b45, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

// GROUND: 100 x 100 METR
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x477b3b })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ROAD
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(11, 100),
  new THREE.MeshStandardMaterial({ color: 0x303236 })
);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.025;
road.receiveShadow = true;
scene.add(road);

// ROAD LINES
const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });

for (let z = -46; z < 50; z += 8) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 4),
    lineMaterial
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.045, z);
  scene.add(line);
}

// SIMPLE ENVIRONMENT
const treeMaterial = new THREE.MeshStandardMaterial({ color: 0x245c2a });
const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x654321 });

for (let i = 0; i < 24; i++) {
  const z = -45 + i * 4;

  for (const x of [-12, 12]) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.3, 2, 8),
      trunkMaterial
    );
    trunk.position.set(x, 1, z);
    scene.add(trunk);

    const leaves = new THREE.Mesh(
      new THREE.ConeGeometry(1.4, 3.5, 8),
      treeMaterial
    );
    leaves.position.set(x, 3.5, z);
    scene.add(leaves);
  }
}

// TRUCK GROUP
const truck = new THREE.Group();
truck.position.set(0, 0, 20);
scene.add(truck);

let truckModel = null;
let frontWheels = [];

const loader = new GLTFLoader();

const loadingScreen = document.getElementById("loadingScreen");
const loadingBar = document.getElementById("loadingBar");
const loadingPercent = document.getElementById("loadingPercent");
const errorBox = document.getElementById("errorBox");

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));

  if (loadingBar) {
    loadingBar.style.width = p + "%";
  }

  if (loadingPercent) {
    loadingPercent.textContent = p + "%";
  }
}

function showError(message) {
  if (loadingScreen) loadingScreen.style.display = "flex";
  if (errorBox) {
    errorBox.style.display = "block";
    errorBox.textContent = message;
  }
  console.error(message);
}

function loadTruck() {
  setProgress(5);

  loader.load(
    MODEL_URL,
    (gltf) => {
      truckModel = gltf.scene;

      truckModel.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;

          const name = (obj.name || "").toLowerCase();

          // Oldingi g'ildiraklarni nomidan aniqlashga urinish
          if (
            /wheel|tire|tyre|front.*wh|wh.*front/.test(name) &&
            !/rear|back|backward/.test(name)
          ) {
            frontWheels.push(obj);
          }
        }
      });

      // Model o'lchamini moslashtirish
      const box = new THREE.Box3().setFromObject(truckModel);
      const size = new THREE.Vector3();
      box.getSize(size);

      const maxSize = Math.max(size.x, size.y, size.z);
      const scale = 8 / maxSize;
      truckModel.scale.setScalar(scale);

      // Modelni markazga va yerga joylashtirish
      const scaledBox = new THREE.Box3().setFromObject(truckModel);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);

      truckModel.position.x -= center.x;
      truckModel.position.z -= center.z;
      truckModel.position.y -= scaledBox.min.y;

      truck.add(truckModel);

      if (loadingScreen) loadingScreen.style.display = "none";

      setProgress(100);
      console.log("MAN TGX yuklandi!");
      console.log("Aniqlangan old g'ildiraklar:", frontWheels.length);
    },
    (xhr) => {
      if (xhr.total > 0) {
        setProgress(5 + (xhr.loaded / xhr.total) * 95);
      }
    },
    (error) => {
      showError(
        "MAN modeli yuklanmadi. MODEL_URL va GLB fayl nomini tekshiring."
      );
      console.error(error);
    }
  );
}

loadTruck();

// MOVEMENT
let speed = 0;
let steering = 0;

const maxSpeed = 22;
const acceleration = 10;
const braking = 20;
const steeringSpeed = 2.2;
const maxSteering = 0.55;

let gasPressed = false;
let brakePressed = false;
let leftPressed = false;
let rightPressed = false;

function bindHold(id, callback) {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    callback(true);
  });

  const release = (e) => {
    e.preventDefault();
    callback(false);
  };

  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("lostpointercapture", () => callback(false));
}

bindHold("gas", v => gasPressed = v);
bindHold("brake", v => brakePressed = v);
bindHold("left", v => leftPressed = v);
bindHold("right", v => rightPressed = v);

// CAMERA
let cameraAngle = Math.PI;
let cameraHeight = 5;
let cameraDistance = 14;

let dragging = false;
let lastX = 0;
let lastY = 0;

renderer.domElement.addEventListener("pointerdown", (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;

  renderer.domElement.setPointerCapture(e.pointerId);
});

renderer.domElement.addEventListener("pointermove", (e) => {
  if (!dragging) return;

  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;

  cameraAngle -= dx * 0.008;
  cameraHeight += dy * 0.025;

  cameraHeight = THREE.MathUtils.clamp(cameraHeight, 2, 15);

  lastX = e.clientX;
  lastY = e.clientY;
});

function stopCameraDrag() {
  dragging = false;
}

renderer.domElement.addEventListener("pointerup", stopCameraDrag);
renderer.domElement.addEventListener("pointercancel", stopCameraDrag);

// CAMERA ZOOM
renderer.domElement.addEventListener("wheel", (e) => {
  cameraDistance += e.deltaY * 0.02;
  cameraDistance = THREE.MathUtils.clamp(cameraDistance, 7, 30);
});

// CAMERA UPDATE
function updateCamera() {
  const heading = truck.rotation.y;

  const angle = cameraAngle + heading - Math.PI;

  const x = truck.position.x + Math.sin(angle) * cameraDistance;
  const z = truck.position.z + Math.cos(angle) * cameraDistance;

  camera.position.set(
    x,
    truck.position.y + cameraHeight,
    z
  );

  camera.lookAt(
    truck.position.x,
    truck.position.y + 2,
    truck.position.z
  );
}

// RESIZE
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// GAME LOOP
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  // ACCELERATION
  if (gasPressed) {
    speed += acceleration * dt;
  } else if (brakePressed) {
    speed -= braking * dt;
  } else {
    // Natural slowdown
    if (speed > 0) speed = Math.max(0, speed - 3 * dt);
    if (speed < 0) speed = Math.min(0, speed + 3 * dt);
  }

  speed = THREE.MathUtils.clamp(speed, -8, maxSpeed);

  // STEERING
  let steerTarget = 0;

  if (leftPressed) steerTarget = 1;
  if (rightPressed) steerTarget = -1;

  steering = THREE.MathUtils.damp(
    steering,
    steerTarget,
    steeringSpeed,
    dt
  );

  // Truck turns according to speed and steering
  if (Math.abs(speed) > 0.15) {
    truck.rotation.y += steering * 0.85 * (speed / maxSpeed) * dt;
  }

  // Front wheel visual steering
  for (const wheel of frontWheels) {
    wheel.rotation.y = steering * 0.55;
  }

  // FORWARD / REVERSE MOVEMENT
  const heading = truck.rotation.y;
  const direction = MODEL_FORWARD;

  truck.position.x += Math.sin(heading) * speed * direction * dt;
  truck.position.z += Math.cos(heading) * speed * direction * dt;

  // Keep truck inside the 100 x 100 area
  truck.position.x = THREE.MathUtils.clamp(truck.position.x, -46, 46);
  truck.position.z = THREE.MathUtils.clamp(truck.position.z, -46, 46);

  updateCamera();

  renderer.render(scene, camera);
}

animate();

// RETRY BUTTON
const retryButton = document.getElementById("retryButton");

if (retryButton) {
  retryButton.addEventListener("click", () => {
    location.reload();
  });
}

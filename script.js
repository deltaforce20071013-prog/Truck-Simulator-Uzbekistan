
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_URL = "./Assets/Trucks/MAN/man-tgx.glb";

const $ = id => document.getElementById(id);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 90, 200);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 500
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;

document.body.appendChild(renderer.domElement);
renderer.domElement.style.cssText =
  "position:fixed;inset:0;z-index:0;touch-action:none";

// LIGHT
scene.add(new THREE.HemisphereLight(0xffffff, 0x586044, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-30, 50, 20);
sun.castShadow = true;
scene.add(sun);

// GROUND
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x527b3c })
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
road.position.y = 0.03;
scene.add(road);

for (let z = -46; z < 50; z += 8) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.05, z);
  scene.add(line);
}

// TRUCK
const truck = new THREE.Group();
truck.position.set(0, 0, 20);
scene.add(truck);

// Model guruhlari
let truckModel = null;
let wheelData = [];
let modelLoaded = false;

// Loading
const loadingScreen = $("loadingScreen");
const loadingBar = $("loadingBar");
const loadingPercent = $("loadingPercent");
const loadingStatus = $("loadingStatus");
const errorBox = $("errorBox");
const retryButton = $("retryButton");
const controls = $("controls");

function setProgress(value, message) {
  const p = Math.round(Math.max(0, Math.min(100, value)));
  if (loadingBar) loadingBar.style.width = p + "%";
  if (loadingPercent) loadingPercent.textContent = p + "%";
  if (message && loadingStatus) loadingStatus.textContent = message;
}

function showError(message) {
  if (loadingStatus) loadingStatus.textContent = "YUKLASH XATOSI";
  if (errorBox) {
    errorBox.style.display = "block";
    errorBox.textContent = message;
  }
  if (retryButton) retryButton.style.display = "block";
  console.error(message);
}

if (retryButton) retryButton.onclick = () => location.reload();

// WHEEL DETECTION
function findWheels(model) {
  const wheels = [];

  model.updateMatrixWorld(true);

  model.traverse(obj => {
    if (!obj.isMesh) return;

    const name = (obj.name || "").toLowerCase();

    const looksLikeWheel =
      /wheel|tire|tyre|reifen|rad/.test(name);

    if (!looksLikeWheel) return;

    const worldPosition = new THREE.Vector3();
    obj.getWorldPosition(worldPosition);

    const parent = obj.parent;
    if (!parent) return;

    // Har bir g'ildirak uchun alohida pivot
    const pivot = new THREE.Group();

    parent.add(pivot);
    pivot.position.copy(parent.worldToLocal(worldPosition.clone()));

    // Meshni pivot ichiga ko'chirish, dunyodagi joyini saqlash
    const worldMatrix = obj.matrixWorld.clone();

    pivot.attach(obj);

    const wheel = {
      mesh: obj,
      pivot,
      originalRotation: obj.rotation.clone(),
      front: worldPosition.z > 0,
      radius: 0.55
    };

    wheels.push(wheel);
  });

  return wheels;
}

// MODEL LOAD
function loadTruck() {
  setProgress(2, "MAN TGX yuklanmoqda...");

  const loader = new GLTFLoader();

  loader.load(
    MODEL_URL,
    gltf => {
      try {
        truckModel = gltf.scene;

        const box = new THREE.Box3().setFromObject(truckModel);
        const size = new THREE.Vector3();
        box.getSize(size);

        const largest = Math.max(size.x, size.y, size.z);

        if (!largest) throw new Error("Model o'lchami noto'g'ri.");

        truckModel.scale.setScalar(8 / largest);

        const scaledBox = new THREE.Box3().setFromObject(truckModel);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);

        truckModel.position.x -= center.x;
        truckModel.position.z -= center.z;
        truckModel.position.y -= scaledBox.min.y;

        truck.add(truckModel);

        wheelData = findWheels(truckModel);

        modelLoaded = true;

        console.log("Topilgan g'ildiraklar:", wheelData.length);

        setProgress(100, "MAN TGX tayyor!");

        setTimeout(() => {
          if (loadingScreen) loadingScreen.style.display = "none";
          if (controls) controls.style.display = "flex";
        }, 400);

      } catch (e) {
        showError("Model xatosi: " + e.message);
      }
    },
    xhr => {
      if (xhr.total > 0) {
        setProgress(5 + xhr.loaded / xhr.total * 95);
      }
    },
    error => {
      showError("MAN modeli yuklanmadi.");
      console.error(error);
    }
  );
}

loadTruck();

// CONTROLS
let speed = 0;
let gas = false;
let brake = false;
let left = false;
let right = false;
let steering = 0;

function hold(id, callback) {
  const el = $(id);
  if (!el) return;

  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    callback(true);
  });

  const release = () => callback(false);

  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("lostpointercapture", release);
}

hold("gas", v => gas = v);
hold("brake", v => brake = v);
hold("left", v => left = v);
hold("right", v => right = v);

// CAMERA
let cameraAngle = Math.PI;
let cameraHeight = 5;
let cameraDistance = 14;

let dragging = false;
let lastX = 0;
let lastY = 0;

renderer.domElement.addEventListener("pointerdown", e => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
});

renderer.domElement.addEventListener("pointermove", e => {
  if (!dragging) return;

  cameraAngle -= (e.clientX - lastX) * 0.008;
  cameraHeight += (e.clientY - lastY) * 0.025;
  cameraHeight = THREE.MathUtils.clamp(cameraHeight, 2, 14);

  lastX = e.clientX;
  lastY = e.clientY;
});

renderer.domElement.addEventListener("pointerup", () => dragging = false);
renderer.domElement.addEventListener("pointercancel", () => dragging = false);

// CAMERA UPDATE
function updateCamera() {
  const angle = cameraAngle + truck.rotation.y - Math.PI;

  camera.position.set(
    truck.position.x + Math.sin(angle) * cameraDistance,
    cameraHeight,
    truck.position.z + Math.cos(angle) * cameraDistance
  );

  camera.lookAt(
    truck.position.x,
    truck.position.y + 2,
    truck.position.z
  );
}

// WHEEL ANIMATION
function updateWheels(dt) {
  for (const wheel of wheelData) {
    // Faqat old g'ildiraklar rul bilan buriladi.
    // Bu yerda pivotning asl koordinatasi saqlanadi.
    if (wheel.front) {
      wheel.pivot.rotation.y = steering * 0.45;
    }

    // Aylanishni g'ildirak meshining o'ziga qo'shamiz.
    // Asl o'q aniqlanmaganligi sababli bu taxminiy lokal X o'qi.
    wheel.mesh.rotation.x =
      wheel.originalRotation.x + speed * dt / wheel.radius;
  }
}

// GAME LOOP
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (modelLoaded) {
    if (gas) speed += 10 * dt;
    else if (brake) speed -= 18 * dt;
    else speed = THREE.MathUtils.damp(speed, 0, 0.8, dt);

    speed = THREE.MathUtils.clamp(speed, -8, 22);

    let target = 0;
    if (left) target = 1;
    if (right) target = -1;

    steering = THREE.MathUtils.damp(steering, target, 5, dt);

    if (Math.abs(speed) > 0.1) {
      truck.rotation.y += steering * 0.9 * (speed / 22) * dt;
    }

    truck.position.x += Math.sin(truck.rotation.y) * speed * dt;
    truck.position.z += Math.cos(truck.rotation.y) * speed * dt;

    truck.position.x = THREE.MathUtils.clamp(truck.position.x, -46, 46);
    truck.position.z = THREE.MathUtils.clamp(truck.position.z, -46, 46);

    updateWheels(dt);

    if ($("speed")) {
      $("speed").textContent = Math.round(Math.abs(speed) * 3.6);
    }

    if ($("gear")) {
      $("gear").textContent =
        speed < -0.1 ? "R" : speed > 0.1 ? "D" : "N";
    }
  }

  updateCamera();
  renderer.render(scene, camera);
}

animate();

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
      

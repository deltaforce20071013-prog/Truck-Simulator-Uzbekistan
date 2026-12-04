
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_URL = new URL(
  "./Assets/Trucks/MAN/man-tgx.glb",
  import.meta.url
).href;

// Sahifa elementlari
const loadingScreen = document.getElementById("loadingScreen");
const loadingBar = document.getElementById("loadingBar");
const loadingPercent = document.getElementById("loadingPercent");
const loadingStatus = document.getElementById("loadingStatus");
const errorBox = document.getElementById("errorBox");
const retryButton = document.getElementById("retryButton");
const controls = document.getElementById("controls");

function progress(value) {
  const p = Math.round(Math.max(0, Math.min(100, value)));
  loadingBar.style.width = p + "%";
  loadingPercent.textContent = p + "%";
}

function showError(message) {
  loadingStatus.textContent = "Yuklashda xatolik!";
  errorBox.style.display = "block";
  errorBox.textContent = message;
  retryButton.style.display = "block";
  console.error(message);
}

retryButton.addEventListener("click", () => location.reload());

// Three.js
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 80, 180);

const camera = new THREE.PerspectiveCamera(
  65,
  innerWidth / innerHeight,
  0.1,
  500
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
renderer.domElement.style.position = "fixed";
renderer.domElement.style.inset = "0";
renderer.domElement.style.zIndex = "0";
renderer.domElement.style.touchAction = "none";

// Yorug'lik
scene.add(new THREE.HemisphereLight(0xffffff, 0x526044, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-30, 50, 20);
scene.add(sun);

// Yer 100 x 100 metr
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x527f3c })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Yo'l
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(11, 100),
  new THREE.MeshStandardMaterial({ color: 0x303236 })
);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.03;
scene.add(road);

// Yo'l chiziqlari
for (let z = -46; z <= 46; z += 8) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.05, z);
  scene.add(line);
}

// MAN uchun guruh
const truck = new THREE.Group();
truck.position.set(0, 0, 20);
scene.add(truck);

let truckModel = null;
let frontWheels = [];
let steeringAngle = 0;

// Model yuklash
const loader = new GLTFLoader();

loadingStatus.textContent = "MAN TGX modeli tekshirilmoqda...";
progress(1);

async function startLoading() {
  try {
    const response = await fetch(MODEL_URL, { cache: "no-store" });

    if (!response.ok) {
      throw new Error("Model topilmadi: HTTP " + response.status);
    }

    const blob = await response.blob();

    if (blob.size < 1000) {
      throw new Error("GLB fayl hajmi noto'g'ri.");
    }

    loadingStatus.textContent = "MAN TGX yuklanmoqda...";

    const objectURL = URL.createObjectURL(blob);

    loader.load(
      objectURL,
      (gltf) => {
        URL.revokeObjectURL(objectURL);

        truckModel = gltf.scene;

        truckModel.traverse((obj) => {
          if (!obj.isMesh) return;

          obj.castShadow = true;
          obj.receiveShadow = true;

          const name = (obj.name || "").toLowerCase();

          if (
            /wheel|tire|tyre/.test(name) &&
            !/rear|back/.test(name)
          ) {
            frontWheels.push(obj);
          }
        });

        // Modelni mos o'lchamga keltirish
        const originalBox = new THREE.Box3().setFromObject(truckModel);
        const size = new THREE.Vector3();
        originalBox.getSize(size);

        const largest = Math.max(size.x, size.y, size.z);

        if (!largest || !Number.isFinite(largest)) {
          throw new Error("Model o'lchamini aniqlab bo'lmadi.");
        }

        truckModel.scale.setScalar(8 / largest);

        const box = new THREE.Box3().setFromObject(truckModel);
        const center = new THREE.Vector3();
        box.getCenter(center);

        truckModel.position.x -= center.x;
        truckModel.position.z -= center.z;
        truckModel.position.y -= box.min.y;

        truck.add(truckModel);

        progress(100);
        loadingStatus.textContent = "Tayyor!";

        setTimeout(() => {
          loadingScreen.style.display = "none";
          controls.style.display = "flex";
        }, 400);

        console.log("MAN TGX muvaffaqiyatli yuklandi.");
        console.log("Old g'ildiraklar:", frontWheels.length);
      },
      (xhr) => {
        if (xhr.total > 0) {
          progress(10 + xhr.loaded / xhr.total * 90);
        }
      },
      (error) => {
        URL.revokeObjectURL(objectURL);
        showError("3D modelni o'qishda xatolik. GLB faylni tekshiring.");
        console.error(error);
      }
    );
  } catch (error) {
    showError(error.message || "Model yuklanmadi.");
  }
}

startLoading();

// Boshqaruv
let speed = 0;
let gas = false;
let brake = false;
let left = false;
let right = false;

function holdButton(id, setter) {
  const button = document.getElementById(id);

  button.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    setter(true);
  });

  const release = () => setter(false);

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

holdButton("gas", v => gas = v);
holdButton("brake", v => brake = v);
holdButton("left", v => left = v);
holdButton("right", v => right = v);

// Kamera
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

  cameraAngle -= (e.clientX - lastX) * 0.008;
  cameraHeight += (e.clientY - lastY) * 0.025;
  cameraHeight = THREE.MathUtils.clamp(cameraHeight, 2, 14);

  lastX = e.clientX;
  lastY = e.clientY;
});

function stopDrag() {
  dragging = false;
}

renderer.domElement.addEventListener("pointerup", stopDrag);
renderer.domElement.addEventListener("pointercancel", stopDrag);

// Kamera joylashuvi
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

// O'yin sikli
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (gas) speed += 10 * dt;
  else if (brake) speed -= 18 * dt;
  else {
    speed = THREE.MathUtils.damp(speed, 0, 0.8, dt);
  }

  speed = THREE.MathUtils.clamp(speed, -8, 22);

  let targetSteering = 0;

  if (left) targetSteering = 1;
  if (right) targetSteering = -1;

  steeringAngle = THREE.MathUtils.damp(
    steeringAngle,
    targetSteering,
    5,
    dt
  );

  if (Math.abs(speed) > 0.1) {
    truck.rotation.y += steeringAngle * 0.9 * (speed / 22) * dt;
  }

  // Old g'ildiraklarning ko'rinadigan burilishi
  for (const wheel of frontWheels) {
    wheel.rotation.y = steeringAngle * 0.5;
  }

  // Harakat: +Z yo'nalishi
  truck.position.x += Math.sin(truck.rotation.y) * speed * dt;
  truck.position.z += Math.cos(truck.rotation.y) * speed * dt;

  truck.position.x = THREE.MathUtils.clamp(truck.position.x, -46, 46);
  truck.position.z = THREE.MathUtils.clamp(truck.position.z, -46, 46);

  document.getElementById("speed").textContent =
    Math.round(Math.abs(speed) * 3.6);

  document.getElementById("gear").textContent =
    speed < -0.1 ? "R" : speed > 0.1 ? "D" : "N";

  updateCamera();
  renderer.render(scene, camera);
}

animate();

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
  


import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// ===============================
// ASSET
// ===============================

const MODEL_URL =
  "./Assets/Trucks/MAN/man-tgx.glb";

// ===============================
// SCENE
// ===============================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b7d5);
scene.fog = new THREE.Fog(0x87b7d5, 80, 230);

const camera = new THREE.PerspectiveCamera(
  60,
  innerWidth / innerHeight,
  0.1,
  500
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById("game").prepend(renderer.domElement);

// ===============================
// LIGHTS
// ===============================

scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 2));

const sunlight = new THREE.DirectionalLight(0xffffff, 2.5);
sunlight.position.set(-30, 60, 25);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
scene.add(sunlight);

// ===============================
// WORLD 100 x 100
// ===============================

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x477744 })
);

ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.03;
ground.receiveShadow = true;
scene.add(ground);

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(11, 100),
  new THREE.MeshStandardMaterial({ color: 0x292929 })
);

road.rotation.x = -Math.PI / 2;
road.position.y = 0;
road.receiveShadow = true;
scene.add(road);

const lineMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff
});

for (let z = -45; z < 50; z += 10) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 4),
    lineMaterial
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.015, z);
  scene.add(line);
}

// ===============================
// VEHICLE
// ===============================

const vehicle = new THREE.Group();
scene.add(vehicle);

let truckModel = null;

const frontWheels = [];
const rearWheels = [];

let wheelRadius = 0.55;

// Model coordinates:
// X = vehicle width
// Y = height
// Z = vehicle length
// Front = positive Z
// Wheel axle = X
// Steering axis = Y

// ===============================
// SPLIT DISCONNECTED MESH PARTS
// ===============================

function splitComponents(sourceGeometry) {
  let geometry = sourceGeometry.clone();

  geometry = mergeVertices(geometry, 0.0001);

  const position = geometry.getAttribute("position");
  const index = geometry.index;

  if (!position || !index) return [];

  const parent = Array.from(
    { length: position.count },
    (_, i) => i
  );

  function find(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  function unite(a, b) {
    const ra = find(a);
    const rb = find(b);

    if (ra !== rb) parent[rb] = ra;
  }

  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);

    unite(a, b);
    unite(b, c);
  }

  const groups = new Map();

  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const root = find(a);

    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(
      index.getX(i),
      index.getX(i + 1),
      index.getX(i + 2)
    );
  }

  const result = [];

  for (const indices of groups.values()) {
    if (indices.length < 30) continue;

    const used = [...new Set(indices)];
    const center = new THREE.Vector3();

    for (const id of used) {
      center.x += position.getX(id);
      center.y += position.getY(id);
      center.z += position.getZ(id);
    }

    center.divideScalar(used.length);

    const newGeometry = new THREE.BufferGeometry();

    for (const [name, attribute] of Object.entries(
      geometry.attributes
    )) {
      const values = [];

      for (const id of used) {
        for (let k = 0; k < attribute.itemSize; k++) {
          let value = attribute.array[
            id * attribute.itemSize + k
          ];

          if (name === "position") {
            if (k === 0) value -= center.x;
            if (k === 1) value -= center.y;
            if (k === 2) value -= center.z;
          }

          values.push(value);
        }
      }

      newGeometry.setAttribute(
        name,
        new THREE.Float32BufferAttribute(
          values,
          attribute.itemSize
        )
      );
    }

    const remap = new Map(
      used.map((oldId, newId) => [oldId, newId])
    );

    const newIndices = indices.map(id => remap.get(id));
    newGeometry.setIndex(newIndices);
    newGeometry.computeBoundingBox();
    newGeometry.computeBoundingSphere();

    result.push({ geometry: newGeometry, center });
  }

  geometry.dispose();
  return result;
}

// ===============================
// WHEEL RIG
// ===============================

function makeWheelRig(mesh, type) {
  const parent = mesh.parent;

  mesh.updateMatrix();

  // Move geometry into the original parent's coordinate system.
  const bakedGeometry = mesh.geometry.clone();
  bakedGeometry.applyMatrix4(mesh.matrix);

  const pieces = splitComponents(bakedGeometry);
  bakedGeometry.dispose();

  if (!pieces.length) {
    console.warn("Wheel geometry could not be split:", mesh.name);
    return;
  }

  const wheels = [];

  for (const piece of pieces) {
    const box = new THREE.Box3().setFromBufferAttribute(
      piece.geometry.getAttribute("position")
    );

    const size = new THREE.Vector3();
    box.getSize(size);

    // Reject tiny non-wheel fragments.
    if (size.x < 0.15 || size.y < 0.15 || size.z < 0.15) {
      piece.geometry.dispose();
      continue;
    }

    const pivot = new THREE.Group();
    pivot.position.copy(piece.center);

    const wheelMesh = new THREE.Mesh(
      piece.geometry,
      mesh.material
    );

    wheelMesh.castShadow = true;
    wheelMesh.receiveShadow = true;

    pivot.add(wheelMesh);
    parent.add(pivot);

    pivot.userData.rollAngle = 0;
    pivot.userData.radius = Math.max(
      size.y,
      size.z
    ) / 2;

    pivot.userData.steerAngle = 0;
    pivot.userData.wheelType = type;

    wheels.push(pivot);
  }

  parent.remove(mesh);
  mesh.geometry.dispose();

  if (type === "front") {
    frontWheels.push(...wheels);
  } else {
    rearWheels.push(...wheels);
  }
}

// ===============================
// LOAD MAN MODEL
// ===============================

const loader = new GLTFLoader();

loader.load(
  MODEL_URL,
  gltf => {
    truckModel = gltf.scene;

    truckModel.updateMatrixWorld(true);

    const wheelFrontMesh = [];
    const wheelRearMesh = [];

    truckModel.traverse(obj => {
      if (!obj.isMesh) return;

      obj.castShadow = true;
      obj.receiveShadow = true;

      if (obj.name === "Object_25") {
        wheelFrontMesh.push(obj);
      }

      if (obj.name === "Object_28") {
        wheelRearMesh.push(obj);
      }
    });

    if (!wheelFrontMesh.length || !wheelRearMesh.length) {
      document.getElementById("message").textContent =
        "Ogohlantirish: GLB mesh nomlari mos kelmadi";
      console.error(
        "Expected Object_25 and Object_28. Check the actual GLB."
      );
    }

    wheelFrontMesh.forEach(mesh => {
      makeWheelRig(mesh, "front");
    });

    wheelRearMesh.forEach(mesh => {
      makeWheelRig(mesh, "rear");
    });

    // Fit model to ground and center it.
    const bounds = new THREE.Box3().setFromObject(truckModel);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    bounds.getSize(size);
    bounds.getCenter(center);

    // Scale only if the model is unusually large.
    const scale = 4.3 / size.y;
    truckModel.scale.setScalar(scale);

    truckModel.position.x = -center.x * scale;
    truckModel.position.z = -center.z * scale;
    truckModel.position.y = -bounds.min.y * scale;

    vehicle.add(truckModel);

    // Scale wheel radius with the model.
    wheelRadius *= scale;

    document.getElementById("loading").style.display = "none";
    document.getElementById("message").textContent =
      `MAN tayyor | Old: ${frontWheels.length} | Orqa: ${rearWheels.length}`;

    console.log("Front wheels:", frontWheels.length);
    console.log("Rear wheels:", rearWheels.length);
    console.log("Model dimensions:", size);

    camera.position.set(8, 5, -10);
    camera.lookAt(vehicle.position);
  },
  progress => {
    if (progress.total > 0) {
      const percent = Math.round(
        progress.loaded / progress.total * 100
      );

      document.getElementById("loadingText").textContent =
        `MAN TGX yuklanmoqda: ${percent}%`;

      document.getElementById("progressBar").style.width =
        percent + "%";
    }
  },
  error => {
    console.error(error);
    document.getElementById("loadingText").textContent =
      "Model yuklanmadi. GLB manzilini tekshiring.";
  }
);

// ===============================
// INPUT
// ===============================

const input = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

function holdButton(id, key) {
  const button = document.getElementById(id);

  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    input[key] = true;
    button.classList.add("active");
    button.setPointerCapture(e.pointerId);
  });

  const release = e => {
    e.preventDefault();
    input[key] = false;
    button.classList.remove("active");
  };

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

holdButton("gas", "gas");
holdButton("brake", "brake");
holdButton("left", "left");
holdButton("right", "right");

// ===============================
// CAMERA DRAG
// ===============================

let cameraAngle = 0;
let cameraHeight = 5;
let cameraDistance = 11;

let dragging = false;
let lastX = 0;
let lastY = 0;

renderer.domElement.addEventListener("pointerdown", e => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});

renderer.domElement.addEventListener("pointermove", e => {
  if (!dragging) return;

  cameraAngle -= (e.clientX - lastX) * 0.008;
  cameraHeight += (e.clientY - lastY) * 0.025;

  cameraHeight = THREE.MathUtils.clamp(
    cameraHeight, 1.5, 15
  );

  lastX = e.clientX;
  lastY = e.clientY;
});

renderer.domElement.addEventListener("pointerup", () => {
  dragging = false;
});

renderer.domElement.addEventListener("pointercancel", () => {
  dragging = false;
});

document.getElementById("cameraReset").onclick = () => {
  cameraAngle = 0;
  cameraHeight = 5;
  cameraDistance = 11;
};

// ===============================
// PHYSICS
// ===============================

let speed = 0;
let steering = 0;
let steeringTarget = 0;

const maxSpeed = 22;
const acceleration = 9;
const braking = 18;
const friction = 2.2;

const clock = new THREE.Clock();

function updatePhysics(dt) {
  if (input.gas) {
    speed += acceleration * dt;
  } else if (input.brake) {
    speed -= braking * dt;
  } else {
    if (speed > 0) {
      speed = Math.max(0, speed - friction * dt);
    } else if (speed < 0) {
      speed = Math.min(0, speed + friction * dt);
    }
  }

  speed = THREE.MathUtils.clamp(speed, -8, maxSpeed);

  const direction =
    (input.left ? 1 : 0) -
    (input.right ? 1 : 0);

  steeringTarget = direction * 0.48;

  steering = THREE.MathUtils.damp(
    steering,
    steeringTarget,
    7,
    dt
  );

  // Rotate the vehicle only while moving.
  if (Math.abs(speed) > 0.05) {
    vehicle.rotation.y +=
      steering * speed * 0.018 * dt * 60;
  }

  const movement = speed * dt;

  // Vehicle forward direction is local +Z.
  vehicle.position.x +=
    Math.sin(vehicle.rotation.y) * movement;

  vehicle.position.z +=
    Math.cos(vehicle.rotation.y) * movement;

  // FRONT: steering and rolling.
  for (const wheel of frontWheels) {
    wheel.rotation.y = steering;

    wheel.rotation.x -=
      movement / Math.max(wheel.userData.radius, 0.2);
  }

  // REAR: rolling only. Never steering.
  for (const wheel of rearWheels) {
    wheel.rotation.x -=
      movement / Math.max(wheel.userData.radius, 0.2);
  }

  document.getElementById("speed").innerHTML =
    `${Math.abs(Math.round(speed * 3.6))} <small>km/h</small>`;

  document.getElementById("gear").textContent =
    speed > 0.1 ? "D" : speed < -0.1 ? "R" : "N";
}

// ===============================
// CAMERA FOLLOW
// ===============================

function updateCamera(dt) {
  const target = new THREE.Vector3(
    vehicle.position.x,
    vehicle.position.y + 1.5,
    vehicle.position.z
  );

  const desired = new THREE.Vector3(
    Math.sin(cameraAngle) * cameraDistance,
    cameraHeight,
    -Math.cos(cameraAngle) * cameraDistance
  );

  desired.add(target);

  camera.position.lerp(desired, 1 - Math.exp(-4 * dt));
  camera.lookAt(target);
}

// ===============================
// ANIMATION
// ===============================

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  updatePhysics(dt);
  updateCamera(dt);

  renderer.render(scene, camera);
}

animate();

// ===============================
// RESIZE
// ===============================

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
});
    

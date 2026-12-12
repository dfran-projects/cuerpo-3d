import * as THREE from 'three';
import { MindARThree } from 'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-three.prod.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// ---------------------------------------------------------------------------
// Configuración
// ---------------------------------------------------------------------------
const MODEL_URL = 'assets/base_basic_pbr.glb'; // Modelo PBR comprimido (Draco + WebP)
const TARGET_HEIGHT = 1.47; // Altura del modelo (0.78 → 1.05 → 1.47: +40 % adicional de tamaño)
const SMOOTH_TAU = 0.15; // Segundos de suavizado de pose: más alto = menos vibración, más bajo = más responsivo

// ---------------------------------------------------------------------------
// Referencias al DOM
// ---------------------------------------------------------------------------
const el = {
  container: document.getElementById('container'),
  intro: document.getElementById('intro'),
  startBtn: document.getElementById('startBtn'),
  loading: document.getElementById('loading'),
  loadingText: document.getElementById('loadingText'),
  logoOverlay: document.getElementById('logoOverlay'),
  status: document.getElementById('status'),
  error: document.getElementById('error'),
  errorText: document.getElementById('errorText'),
  retryBtn: document.getElementById('retryBtn'),
};

// ---------------------------------------------------------------------------
// Cargador de GLTF con decodificador Draco (necesario porque el .glb está
// comprimido con KHR_draco_mesh_compression)
// ---------------------------------------------------------------------------
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.150.1/examples/jsm/libs/draco/');
dracoLoader.setDecoderConfig({ type: 'wasm' });

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------
let mindarThree = null;
let anchor = null;
let smoothed = null;      // Grupo cuyo transformado se suaviza cada frame (el modelo vive aquí)
let isTracking = false;   // ¿Hay marcador detectado?
let justFound = false;    // Acaba de detectarse (para "enganchar" sin arrastre)
let lastTime = performance.now();

// Vectores temporales para leer la pose del ancla (evita crear objetos por frame)
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

// Centra el modelo, lo escala para que su altura quede fija y lo pone DE PIE
// sobre el marcador. El modelo original está apoyado en Y = 0.
function fitModel(root) {
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = TARGET_HEIGHT / size.y;
  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  // Contenedor que orienta el producto de forma VERTICAL sobre el marcador:
  // al girar 90° en X, el eje Y del modelo (su "arriba") pasa a apuntar hacia
  // arriba (eje Z del marcador). Así el producto se ve de pie aunque el
  // marcador se escanee en horizontal (acostado sobre una mesa).
  const holder = new THREE.Group();
  holder.add(root);
  holder.rotation.x = Math.PI / 2;
  return holder;
}

// Iluminación tipo estudio para que el material PBR luzca bien
function addLights(scene) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.1);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(1.5, 3, 2);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xffffff, 1.0);
  rim.position.set(-2, 1.5, -1.5);
  scene.add(rim);
}

function setStatus(msg) {
  el.status.textContent = msg;
}

// Lee la pose (posición + rotación + escala) actual del ancla de MindAR.
function readAnchorPose() {
  anchor.group.updateWorldMatrix(true, false);
  anchor.group.matrixWorld.decompose(_pos, _quat, _scale);
}

// Suaviza la pose del modelo: interpola hacia la pose detectada para eliminar
// el temblor (jitter) del tracking, manteniendo un retardo pequeño y estable.
function updateSmoothing() {
  if (!isTracking || !smoothed) return;

  readAnchorPose();

  if (justFound) {
    // Al detectar el marcador, engancha directamente (sin arrastre previo)
    smoothed.position.copy(_pos);
    smoothed.quaternion.copy(_quat);
    smoothed.scale.copy(_scale);
    justFound = false;
  } else {
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.1); // limita dt para evitar saltos
    lastTime = now;
    const alpha = 1 - Math.exp(-dt / SMOOTH_TAU);
    smoothed.position.lerp(_pos, alpha);
    smoothed.quaternion.slerp(_quat, alpha);
    smoothed.scale.lerp(_scale, alpha);
  }
}

// ---------------------------------------------------------------------------
// Inicio de la experiencia
// ---------------------------------------------------------------------------
async function start() {
  el.intro.classList.add('hidden');
  el.error.classList.add('hidden');
  el.loading.classList.remove('hidden');
  el.loadingText.textContent = 'Iniciando cámara y cargando modelo…';

  try {
    mindarThree = new MindARThree({
      container: el.container,
      imageTargetSrc: 'targets/marcador.mind',
      maxTrack: 1,
      // Suavizado de pose integrado (filtro OneEuro de MindAR).
      // Valores MÁS BAJOS de filterMinCF y filterBeta = menos temblor (más estable),
      // a cambio de un ligero retardo al mover la cámara.
      filterMinCF: 0.0001,
      filterBeta: 100,
      uiLoading: 'no',
      uiScanning: 'no',
      uiError: 'no',
    });

    anchor = mindarThree.addAnchor(0);
    anchor.onTargetFound = () => {
      setStatus('Modelo activo ✓');
      isTracking = true;
      justFound = true;
      if (smoothed) smoothed.visible = true;
    };
    anchor.onTargetLost = () => {
      setStatus('Buscando marcador…');
      isTracking = false;
      if (smoothed) smoothed.visible = false;
    };

    // Grupo suavizado: el modelo se añade aquí (no al ancla) para poder
    // interpolar su pose y eliminar el temblor del tracking.
    smoothed = new THREE.Group();
    smoothed.visible = false;
    mindarThree.scene.add(smoothed);

    addLights(mindarThree.scene);

    // En paralelo: arranca la cámara + tracking y carga el modelo
    await Promise.all([
      mindarThree.start(),
      (async () => {
        const gltf = await gltfLoader.loadAsync(MODEL_URL);
        smoothed.add(fitModel(gltf.scene));
      })(),
    ]);

    const { renderer, scene, camera } = mindarThree;
    renderer.setAnimationLoop(() => {
      updateSmoothing();
      renderer.render(scene, camera);
    });

    el.loading.classList.add('hidden');
    el.logoOverlay.classList.remove('hidden');
    el.status.classList.remove('hidden');
  } catch (err) {
    console.error(err);
    el.loading.classList.add('hidden');
    el.errorText.textContent = err && err.message
      ? err.message
      : 'Revisa que permitiste el acceso a la cámara y que abres el sitio por HTTPS.';
    el.error.classList.remove('hidden');
  }
}

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------
el.startBtn.addEventListener('click', start);
el.retryBtn.addEventListener('click', () => location.reload());

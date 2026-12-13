import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { PLATE } from "./nameplate.js";

export function createViewer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const env = new THREE.PMREMGenerator(renderer);
  scene.environment = env.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 3000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 40;
  controls.maxDistance = 1200;

  // The part's face points down for printing; turn it to face the viewer.
  const turntable = new THREE.Group();
  turntable.rotation.y = Math.PI;
  scene.add(turntable);

  // Low side light, so the shallow engraving casts readable shadows.
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(-110, 190, 130);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -150, right: 150, top: 80, bottom: -80, near: 20, far: 500 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.05;
  scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, 1.4);
  back.position.set(170, 110, -110);
  scene.add(back);

  const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.62 });
  const plate = new THREE.Mesh(new THREE.BufferGeometry(), material("#f2b632"));
  const panel = new THREE.Mesh(new THREE.BufferGeometry(), material("#4d5755"));
  plate.material.vertexColors = true;
  for (const mesh of [plate, panel]) {
    mesh.castShadow = mesh.receiveShadow = true;
    turntable.add(mesh);
  }
  panel.visible = false;

  function setTriangles(mesh, triangles) {
    const raw = new THREE.BufferGeometry();
    raw.setAttribute("position", new THREE.BufferAttribute(triangles.slice(), 3));
    const smooth = toCreasedNormals(raw, 0.35);
    if (mesh === plate) shadeEngraving(smooth);
    mesh.geometry.dispose();
    mesh.geometry = smooth;
    draw();
  }

  // Deepen the engraved floor slightly: on a real print it reads as shadow.
  function shadeEngraving(geometry) {
    const { array, count } = geometry.attributes.position;
    const shade = new Float32Array(count * 3).fill(1);
    for (let v = 0; v < count; v += 3) {
      const floor = [0, 1, 2].every((k) => Math.abs(array[(v + k) * 3 + 2] - PLATE.engraveDepth) < 0.01);
      if (floor) shade.fill(0.5, v * 3, v * 3 + 9);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  }

  let subject = { length: 120, height: 26 };
  let side = "front";
  let touched = false; // stop re-framing once the person has moved the camera
  controls.addEventListener("start", () => { touched = true; });

  function frame(nextSide = side) {
    side = nextSide;
    const length = panel.visible ? 282 : subject.length;
    const height = panel.visible ? 48 : subject.height;
    const half = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const distance = Math.max((length * 0.58) / (half * camera.aspect), (height * 1.1) / half) + 20;
    const direction = side === "front" ? [-0.32, 0.3, 1] : [0.45, 0.55, -1];
    camera.position.set(...direction).setLength(distance);
    controls.target.set(0, 0, -PLATE.thickness);
    controls.update();
    touched = false;
    draw();
  }

  let queued = false;
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      controls.update(); // fires "change" again while damping settles
      renderer.render(scene, camera);
    });
  }
  controls.addEventListener("change", draw);

  canvas.addEventListener("keydown", (event) => {
    const turn = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[event.key];
    if (!turn) return;
    event.preventDefault();
    touched = true;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    s.theta += turn[0];
    s.phi = THREE.MathUtils.clamp(s.phi + turn[1], 0.05, Math.PI - 0.05);
    camera.position.setFromSpherical(s).add(controls.target);
    draw();
  });

  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (touched) draw();
    else frame();
  }).observe(canvas);

  return {
    setPlate(triangles, size) {
      subject = size;
      setTriangles(plate, triangles);
      if (!touched) frame();
    },
    setPanel(triangles) { setTriangles(panel, triangles); },
    showPanel(visible) { panel.visible = visible; frame(); },
    setColor(color) { plate.material.color.set(color); draw(); },
    view: frame,
  };
}

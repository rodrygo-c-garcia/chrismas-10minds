import * as THREE from 'three';
import { isPhone, seeded, vec } from './kit';

export function addLights(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  // The cheaper material of phones ignores the reflections of the room; this makes up for them.
  scene.add(new THREE.HemisphereLight(0xb7cdf0, 0x5a4a3c, isPhone ? 1.25 : 0.95));

  const key = new THREE.DirectionalLight(0xffeedd, 2.3);
  key.position.set(-11, 17, 15);
  key.target.position.set(0, 5, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(isPhone ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 17, bottom: -14, near: 3, far: 62 });
  key.shadow.normalBias = 0.05;
  key.shadow.bias = -0.0006;
  scene.add(key, key.target);

  const back = new THREE.DirectionalLight(0xffd9ae, 1.3);
  back.position.set(12, 9, -14);
  scene.add(back);

  scene.environment = reflections(renderer);
  scene.environmentIntensity = 0.4;
}

/** A tiny room full of warm lights, only seen as reflections on the glass spheres. */
function reflections(renderer: THREE.WebGLRenderer) {
  const rnd = seeded(7);
  const room = new THREE.Scene();
  const ball = (color: string, power: number, radius: number, at: THREE.Vector3) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 12, 8),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(power),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.copy(at);
    room.add(mesh);
  };
  ball('#2b4570', 0.7, 50, vec(0, 0, 0));
  ball('#eaf2ff', 14, 4, vec(-18, 20, 20));
  for (let i = 0; i < 46; i++) {
    const a = rnd.range(0, Math.PI * 2);
    const r = rnd.range(10, 20);
    ball(i % 5 ? '#ffc071' : '#7fe6f5', 9, rnd.range(0.2, 0.5), vec(Math.cos(a) * r, rnd.range(-4, 12), Math.sin(a) * r));
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room, 0.01);
  generator.dispose();
  return texture;
}

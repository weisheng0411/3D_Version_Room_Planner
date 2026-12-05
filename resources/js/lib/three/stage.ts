import {
    AmbientLight,
    Box3,
    Color,
    DirectionalLight,
    HemisphereLight,
    PerspectiveCamera,
    PMREMGenerator,
    Scene,
    Vector3,
} from 'three';
import type { Object3D, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Soft daylight that shows original materials as authored. */
export function addLights(
    scene: Scene,
    renderer: WebGLRenderer,
): DirectionalLight {
    const pmrem = new PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.add(new HemisphereLight('#fffaf2', '#d8cbb8', 0.6));
    scene.add(new AmbientLight('#ffffff', 0.15));

    const sun = new DirectionalLight('#fff4e5', 1.6);
    sun.position.set(4, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    return sun;
}

export function stageScene(): Scene {
    const scene = new Scene();
    scene.background = new Color('#f4efe7');

    return scene;
}

/** Point a camera at an object from a three-quarter view, filling the frame. */
export function frame(
    camera: PerspectiveCamera,
    object: Object3D,
    target = new Vector3(),
    distanceFactor = 1.35,
): void {
    const box = new Box3().setFromObject(object);
    const size = box.getSize(new Vector3());
    box.getCenter(target);
    const radius = Math.max(size.length() / 2, 0.05);
    const distance =
        (radius / Math.sin((camera.fov * Math.PI) / 360)) * distanceFactor;
    const direction = new Vector3(1, 0.75, 1.15).normalize();
    camera.position.copy(target).addScaledVector(direction, distance);
    camera.near = distance / 100;
    camera.far = distance * 100;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
}

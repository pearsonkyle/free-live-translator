import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Outfit, WardrobeItem } from '../content/wardrobe';
import type { MouthTrack } from '../engines/lipsync/track';
import { Performer, type Mood } from '../engines/performance/performer';
import { framing, headAnchors, headPivot, type Anchors, type Box } from './anchors';
import { buildOutfit, disposeGroup, type OutfitMeshes } from './items';

/**
 * The study buddy in 3D: the GNM head (from the buddy pack), a bust, the
 * outfit, lights and a camera. A plain class so React only mounts and
 * unmounts it. It draws at most 30 frames a second, slows down when nothing
 * much is happening, sleeps between blinks under Reduce motion, and stops
 * when it is off screen or the tab is hidden.
 *
 * The lip shading reads the head's vertex colours as the talking-avatar
 * demo does (red upper lip, green lower lip, blue mouth inside, alpha around
 * the mouth); this is a simpler take on that idea.
 */

export interface StageOptions {
  outfit: Outfit;
  itemOf: (id: string) => WardrobeItem | undefined;
  reduceMotion: boolean;
  /** Spin slowly and let the learner drag to turn (the wardrobe). */
  turntable?: boolean;
  seed?: number;
}

const FOV = 28;
const FRAME_MS = 1000 / 30;
const IDLE_FRAME_MS = 1000 / 12;
const SPIN = 0.35;

/**
 * Fixed colours for the parts the outfit does not change. The eye interior
 * is the inside of the socket: drawn from its back faces only, it darkens
 * the corners without covering the eyeball.
 */
const PART_COLOURS: Readonly<
  Record<string, { colour: string; roughness: number; side?: THREE.Side }>
> = {
  sclera: { colour: '#f4f0ea', roughness: 0.35 },
  pupil: { colour: '#0b0b0d', roughness: 0.3 },
  eye_interior: { colour: '#1c1614', roughness: 1, side: THREE.BackSide },
  upper_teeth: { colour: '#e2dccb', roughness: 0.45 },
  lower_teeth: { colour: '#d7cfb9', roughness: 0.45 },
  tongue: { colour: '#9a4552', roughness: 0.6 },
};

const LIP_TINT = new THREE.Color('#b4535d');

function lipColour(skin: string): THREE.Color {
  return new THREE.Color(skin).lerp(LIP_TINT, 0.42);
}

interface SkinUniforms {
  lipColour: { value: THREE.Color };
  /** The head's own transform, so the cut works on the rest pose in world units. */
  restMatrix: { value: THREE.Matrix4 };
  /** (height, front z, slope): skin below the line is hidden; the bust's neck shows instead. */
  neckCut: { value: THREE.Vector3 };
}

/** Skin with lips and a dark mouth from the head's vertex colours, and the ragged neck cut away. */
function skinMaterial(skin: string): {
  material: THREE.MeshStandardMaterial;
  uniforms: SkinUniforms;
} {
  const material = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.9, metalness: 0 });
  material.name = 'skin';
  const uniforms: SkinUniforms = {
    lipColour: { value: lipColour(skin) },
    restMatrix: { value: new THREE.Matrix4() },
    neckCut: { value: new THREE.Vector3(-1e3, 0, 0) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 color;\nuniform mat4 restMatrix;\nvarying vec4 vOral;\nvarying vec3 vRest;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvOral = color;\nvRest = (restMatrix * vec4(position, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 lipColour;\nuniform vec3 neckCut;\nvarying vec4 vOral;\nvarying vec3 vRest;',
      )
      .replace(
        'void main() {',
        'void main() {\n  if (vRest.y < neckCut.x - max(0.0, vRest.z - neckCut.y) * neckCut.z) discard;',
      )
      .replace(
        '#include <color_fragment>',
        [
          '#include <color_fragment>',
          'float lips = clamp(vOral.r + vOral.g, 0.0, 1.0);',
          'diffuseColor.rgb = mix(diffuseColor.rgb, lipColour, lips * 0.6);',
          'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.04, 0.05), clamp(vOral.b, 0.0, 1.0) * 0.92);',
          'diffuseColor.rgb *= 1.0 - vOral.a * 0.05;',
        ].join('\n'),
      );
  };
  material.customProgramCacheKey = () => 'buddy-skin';
  return { material, uniforms };
}

function boxOf(object: THREE.Object3D): Box {
  const box = new THREE.Box3().setFromObject(object);
  return { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] };
}

export class BuddyStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 10);
  /** Turns the whole buddy (turntable). */
  private readonly turn = new THREE.Group();
  /** Turns the head around the neck. */
  private readonly pivot = new THREE.Group();
  private readonly morphMeshes: THREE.Mesh[] = [];
  private readonly performer: Performer;
  private readonly anchors: Anchors;
  private readonly skin: { material: THREE.MeshStandardMaterial; uniforms: SkinUniforms };
  private readonly iris: THREE.MeshStandardMaterial;
  private outfitMeshes: OutfitMeshes | null = null;
  private itemOf: (id: string) => WardrobeItem | undefined;

  private mood: Mood = 'idle';
  private moodSince = 0;
  private reduceMotion: boolean;
  private turntable: boolean;
  private track: MouthTrack | null = null;
  private trackStart = 0;
  private yaw = 0;
  private drag: { pointer: number; x: number; yaw: number } | null = null;

  private onScreen = true;
  private frame = 0;
  private timer = 0;
  private lastDraw = 0;
  private lastTime = 0;
  private disposed = false;
  private readonly cleanups: (() => void)[] = [];

  /** Loads the head from the buddy pack's bytes and starts drawing. */
  static async create(
    canvas: HTMLCanvasElement,
    head: ArrayBuffer,
    options: StageOptions,
  ): Promise<BuddyStage> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(head, '');
    return new BuddyStage(canvas, gltf.scene, options);
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    head: THREE.Object3D,
    options: StageOptions,
  ) {
    this.itemOf = options.itemOf;
    this.reduceMotion = options.reduceMotion;
    this.turntable = options.turntable ?? false;
    this.performer = new Performer(options.seed ?? 7);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.skin = skinMaterial(options.outfit.skin);
    this.iris = new THREE.MeshStandardMaterial({ color: options.outfit.eyes, roughness: 0.35 });
    const parts = new Map<string, THREE.Object3D>();
    head.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) {
        return;
      }
      const found = object as THREE.Mesh;
      const old = found.material;
      const name = Array.isArray(old) ? '' : old.name;
      (Array.isArray(old) ? old : [old]).forEach((material) => {
        material.dispose();
      });
      if (name === 'skin') {
        found.material = this.skin.material;
      } else if (name === 'iris') {
        found.material = this.iris;
      } else {
        const part = PART_COLOURS[name] ?? { colour: '#888888', roughness: 0.8 };
        found.material = new THREE.MeshStandardMaterial({
          color: part.colour,
          roughness: part.roughness,
          side: part.side ?? THREE.FrontSide,
        });
      }
      parts.set(name, found);
      if (found.morphTargetDictionary && found.morphTargetInfluences) {
        this.morphMeshes.push(found);
      }
    });
    head.updateMatrixWorld(true);
    const skinMesh = parts.get('skin');
    const eyeMesh = parts.get('sclera');
    if (!skinMesh || !eyeMesh) {
      throw new Error('The buddy head has no skin or eyes');
    }
    this.anchors = headAnchors(boxOf(skinMesh), boxOf(eyeMesh));
    const cut = this.anchors.neckCut;
    this.skin.uniforms.restMatrix.value.copy(skinMesh.matrixWorld);
    this.skin.uniforms.neckCut.value.set(cut.y, cut.frontZ, cut.slope);

    // The head turns around a point in the neck.
    const [px, py, pz] = headPivot(this.anchors);
    this.pivot.position.set(px, py, pz);
    head.position.set(-px, -py, -pz);
    this.pivot.add(head);
    this.turn.add(this.pivot);
    this.scene.add(this.turn);

    this.scene.add(new THREE.HemisphereLight('#fff8ef', '#6f665b', 1.15));
    const key = new THREE.DirectionalLight('#ffdfc5', 1.35);
    key.position.set(0.6, 1.1, 1.3);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight('#d6e4ff', 0.5);
    fill.position.set(-1, 0.4, 0.8);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight('#ffffff', 0.35);
    rim.position.set(0, 0.8, -1);
    this.scene.add(rim);

    this.setOutfit(options.outfit);
    this.watch();
    this.resize();
    this.wake();
  }

  /** Changes what the buddy wears and its colours. */
  setOutfit(outfit: Outfit, itemOf?: (id: string) => WardrobeItem | undefined): void {
    if (itemOf) {
      this.itemOf = itemOf;
    }
    if (this.outfitMeshes) {
      this.pivot.remove(this.outfitMeshes.head);
      this.turn.remove(this.outfitMeshes.body);
      disposeGroup(this.outfitMeshes.head);
      disposeGroup(this.outfitMeshes.body);
    }
    const meshes = buildOutfit(outfit, this.anchors, this.itemOf);
    const [px, py, pz] = headPivot(this.anchors);
    meshes.head.position.set(-px, -py, -pz);
    this.pivot.add(meshes.head);
    this.turn.add(meshes.body);
    this.outfitMeshes = meshes;
    this.skin.material.color.set(outfit.skin);
    this.skin.uniforms.lipColour.value.copy(lipColour(outfit.skin));
    this.iris.color.set(outfit.eyes);
    this.wake();
  }

  setMood(mood: Mood): void {
    if (mood !== this.mood) {
      this.mood = mood;
      this.moodSince = this.now();
      this.wake();
    }
  }

  /** Moves the mouth along a track; `startedAt` is when the sound began, on `performance.now()`. */
  say(track: MouthTrack, startedAt: number): void {
    this.track = track;
    this.trackStart = startedAt / 1000;
    this.wake();
  }

  stopSpeaking(): void {
    this.track = null;
    this.wake();
  }

  get speaking(): boolean {
    return this.track !== null && this.now() - this.trackStart < this.track.duration;
  }

  setReduceMotion(reduceMotion: boolean): void {
    this.reduceMotion = reduceMotion;
    this.wake();
  }

  setTurntable(turntable: boolean): void {
    this.turntable = turntable;
    if (!turntable) {
      this.yaw = 0;
    }
    this.wake();
  }

  resize(): void {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.camera.aspect = aspect;
    const { target, distance } = framing(this.anchors, FOV, aspect);
    this.camera.position.set(
      target[0],
      target[1] + this.anchors.height * 0.04,
      target[2] + distance,
    );
    this.camera.lookAt(target[0], target[1], target[2]);
    this.camera.updateProjectionMatrix();
    this.wake();
  }

  /** Frees the GPU: geometry, materials and the context itself. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    window.clearTimeout(this.timer);
    for (const cleanup of this.cleanups) {
      cleanup();
    }
    disposeGroup(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private now(): number {
    return performance.now() / 1000;
  }

  private watch(): void {
    const onVisibility = (): void => {
      this.wake();
    };
    document.addEventListener('visibilitychange', onVisibility);
    this.cleanups.push(() => {
      document.removeEventListener('visibilitychange', onVisibility);
    });
    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver((entries) => {
        this.onScreen = entries.some((entry) => entry.isIntersecting);
        this.wake();
      });
      observer.observe(this.canvas);
      this.cleanups.push(() => {
        observer.disconnect();
      });
    }
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        this.resize();
      });
      observer.observe(this.canvas);
      this.cleanups.push(() => {
        observer.disconnect();
      });
    }
    const down = (event: PointerEvent): void => {
      if (!this.turntable) {
        return;
      }
      this.drag = { pointer: event.pointerId, x: event.clientX, yaw: this.yaw };
      this.canvas.setPointerCapture(event.pointerId);
      this.wake();
    };
    const move = (event: PointerEvent): void => {
      if (this.drag?.pointer !== event.pointerId) {
        return;
      }
      this.yaw =
        this.drag.yaw +
        ((event.clientX - this.drag.x) / Math.max(1, this.canvas.clientWidth)) * Math.PI * 2;
      this.wake();
    };
    const up = (event: PointerEvent): void => {
      if (this.drag?.pointer === event.pointerId) {
        this.drag = null;
      }
    };
    this.canvas.addEventListener('pointerdown', down);
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
    this.cleanups.push(() => {
      this.canvas.removeEventListener('pointerdown', down);
      this.canvas.removeEventListener('pointermove', move);
      this.canvas.removeEventListener('pointerup', up);
      this.canvas.removeEventListener('pointercancel', up);
    });
  }

  private get visible(): boolean {
    return this.onScreen && document.visibilityState !== 'hidden';
  }

  /** True while something is moving that needs a full frame rate. */
  private busy(t: number): boolean {
    if (this.speaking || this.drag || (this.turntable && !this.reduceMotion)) {
      return true;
    }
    if (this.mood === 'listening' || this.mood === 'thinking') {
      return !this.reduceMotion;
    }
    if (this.mood !== 'idle' && t - this.moodSince < 3.5) {
      return true;
    }
    // A blink is starting or under way.
    const blink = this.performer.nextBlinkAfter(t - 0.2);
    return blink - t < 0.05 && t - blink < 0.2;
  }

  /** Schedules the next frame, or sleeps until something changes. */
  private wake(): void {
    if (this.disposed || this.frame !== 0) {
      return;
    }
    window.clearTimeout(this.timer);
    this.timer = 0;
    if (!this.visible) {
      return;
    }
    this.frame = requestAnimationFrame((ms) => {
      this.frame = 0;
      this.tick(ms);
    });
  }

  private tick(ms: number): void {
    if (this.disposed || !this.visible) {
      return;
    }
    const t = ms / 1000;
    const busy = this.busy(t);
    const gap = busy ? FRAME_MS : IDLE_FRAME_MS;
    if (ms - this.lastDraw >= gap - 2) {
      this.draw(t);
      this.lastDraw = ms;
    }
    if (busy || !this.reduceMotion) {
      // Keep going: at full speed while busy, or slowly for the gentle drift.
      this.frame = requestAnimationFrame((next) => {
        this.frame = 0;
        this.tick(next);
      });
      return;
    }
    // Reduce motion and nothing happening: sleep until just before the next blink.
    const next = this.performer.nextBlinkAfter(t);
    this.timer = window.setTimeout(
      () => {
        this.timer = 0;
        this.wake();
      },
      Math.max(16, (next - t) * 1000 - 20),
    );
  }

  private draw(t: number): void {
    const elapsed = this.lastTime === 0 ? 0 : Math.min(0.1, t - this.lastTime);
    this.lastTime = t;
    const speaking = this.speaking;
    const pose = this.performer.frame(t, {
      mood: this.mood,
      moodSince: this.moodSince,
      reduceMotion: this.reduceMotion,
      speaking,
    });
    const weights: Record<string, number> = { ...pose.weights };
    if (this.track) {
      if (speaking) {
        for (const [morph, value] of Object.entries(this.track.weightsAt(t - this.trackStart))) {
          weights[morph] = Math.max(weights[morph] ?? 0, value);
        }
      } else {
        this.track = null;
      }
    }
    for (const mesh of this.morphMeshes) {
      const dictionary = mesh.morphTargetDictionary;
      const influences = mesh.morphTargetInfluences;
      if (!dictionary || !influences) {
        continue;
      }
      influences.fill(0);
      for (const [morph, value] of Object.entries(weights)) {
        const index = dictionary[morph];
        if (index !== undefined) {
          influences[index] = value;
        }
      }
    }
    this.pivot.rotation.set(pose.head.pitch, pose.head.yaw, pose.head.roll);
    if (this.turntable && !this.drag && !this.reduceMotion) {
      this.yaw += SPIN * elapsed;
    }
    this.turn.rotation.y = this.yaw;
    this.renderer.render(this.scene, this.camera);
  }
}

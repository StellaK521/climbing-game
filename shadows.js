// Soft shadows where the climber is close to something: under her feet, around her hands, and behind her body.
// The sun's own shadow is in world.js. This one works from all sides, so she looks like she touches the tree.
//
// Her body is a handful of balls. The closer a spot on the tree or the ground is to a ball, the darker it gets.

const CLOSE_DARK = 0.88;    // how dark it gets where she touches something: 0 is no shadow, 1 is black
// Each ball: how to find what it hangs on, where it is on that (in the measurements of clothes.js), and how big it is. They are a little bigger than her body, so the shadow shows around her
const CLOSE_BALLS = [
  ...[0, 1].flatMap((i) => [
    [(m) => m.shoes[i], [0, -4, 1], 5.5], [(m) => m.shoes[i], [0, -5, -8], 5],   // heel and toes
    [(m) => m.hands[i], [i ? 7 : -7, 0, 0], 6],
    [(m) => m.bones[i ? "shinRight" : "shinLeft"], [0, -2, 0], 9],
    [(m) => m.bones[i ? "foreRight" : "foreLeft"], [0, 0, 0], 6.5],
  ]),
  [(m) => m.bones.hips, [0, -2, 0], 20],
  [(m) => m.bones.chest, [0, -14, 0], 17],
  [(m) => m.bones.chest, [0, 0, 0], 18],
  [(m) => m.head, [0, 12, 0], 12],
];
const closeBalls = { value: CLOSE_BALLS.map(() => new THREE.Vector4(0, 0, 1e6, 1)) };
const closeAround = { value: new THREE.Vector4(0, 0, 1e6, 1) };   // a big ball around her: outside it there is nothing to work out

// Lets the soft shadow fall on everything made of this material
function catchShadow(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey() + "close";
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { closeBalls, closeAround });
    shader.fragmentShader = (`uniform vec4 closeBalls[${CLOSE_BALLS.length}]; uniform vec4 closeAround;\n` + shader.fragmentShader).replace("#include <opaque_fragment>", `
      if (distance(-vViewPosition, closeAround.xyz) < closeAround.w) {
        float light = 1.0;
        for (int i = 0; i < ${CLOSE_BALLS.length}; i++) {
          vec3 to = closeBalls[i].xyz + vViewPosition;
          float far = max(length(to), 0.01), size = closeBalls[i].w;
          float facing = clamp(dot(normal, to) / far * 0.8 + 0.2, 0.0, 1.0);
          light *= 1.0 - min(1.15 * facing * size * size / (far * far), 0.9) * smoothstep(size * 5.0, size * 2.0, far);
        }
        light = mix(1.0, light, smoothstep(closeAround.w, closeAround.w * 0.8, distance(-vViewPosition, closeAround.xyz)));
        outgoingLight *= mix(vec3(1.0), vec3(light * 0.94, light * 0.97, light), ${CLOSE_DARK.toFixed(2)});
      }
      #include <opaque_fragment>`);
  };
  return material;
}

// Every frame, after she and the camera have moved
function updateCloseShadows() {
  rig.updateMatrixWorld(true);
  const view = camera.matrixWorldInverse.copy(camera.matrixWorld).invert(), v = new THREE.Vector3();
  CLOSE_BALLS.forEach(([find, at, size], i) => {
    const on = find(model);
    v.set(...at).multiplyScalar(SIZE).applyMatrix4(on.matrixWorld).applyMatrix4(view);
    closeBalls.value[i].set(v.x, v.y, v.z, size * SIZE);
  });
  v.setFromMatrixPosition(model.bones.chest.matrixWorld).applyMatrix4(view);
  closeAround.value.set(v.x, v.y, v.z, 260);
}

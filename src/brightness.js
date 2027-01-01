// The Brightness slider: lifts the dark parts of the finished picture and leaves black and
// white where they are, so dim rooms open up without washing out the fires. Saved on this
// device only, because every screen is different.
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const BRIGHTNESS = { min: 80, max: 200, normal: 100 };

export function cleanBrightness(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return BRIGHTNESS.normal;
  return Math.min(BRIGHTNESS.max, Math.max(BRIGHTNESS.min, n));
}

export function createBrightnessPass() {
  const pass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uPower: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float uPower; varying vec2 vUv; void main() { vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(pow(max(c.rgb, 0.0), vec3(uPower)), c.a); }',
  });
  pass.enabled = false; // costs nothing at normal brightness
  pass.set = (value) => {
    const percent = cleanBrightness(value);
    pass.uniforms.uPower.value = 100 / percent;
    pass.enabled = percent !== BRIGHTNESS.normal;
  };
  return pass;
}

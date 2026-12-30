/* TYPES */
import type { Mesh } from '../types/index.ts';

const VERTEX = `
    attribute vec2 corner, at;
    varying vec2 v;
    void main() { v = at; gl_Position = vec4(corner, 0., 1.); }`;
const FRAGMENT = `
    precision mediump float;
    uniform sampler2D skin;
    varying vec2 v;
    void main() { gl_FragColor = texture2D(skin, v, -.6); }`;

/** Every point has an x and a y. */
const NUMBERS_EACH = 2;

type Numbers = Float32Array<ArrayBuffer>;

function createProgram(gl: WebGL2RenderingContext) {
    const program = gl.createProgram();
    const add = (type: number, source: string) => {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    };
    add(gl.VERTEX_SHADER, VERTEX);
    add(gl.FRAGMENT_SHADER, FRAGMENT);
    gl.linkProgram(program);
    gl.useProgram(program);
    return program;
}

function useTexture(gl: WebGL2RenderingContext, picture: ImageBitmap) {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

/** A canvas that can draw the net. Null when this browser has no WebGL2. */
export function createGl(
    mesh: Mesh,
    picture: ImageBitmap,
    corners: Numbers,
    triangles: Uint16Array<ArrayBuffer>,
) {
    const gl = document.createElement('canvas').getContext('webgl2', { antialias: false });
    if (!gl) {
        return null;
    }
    const program = createProgram(gl);
    const feed = (name: string, data: Numbers, use: number) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, data, use);
        const at = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, NUMBERS_EACH, gl.FLOAT, false, 0, 0);
    };
    const places = mesh.points.flatMap(([x, y]) => [x / mesh.width, y / mesh.height]);
    feed('at', new Float32Array(places), gl.STATIC_DRAW);
    // The last one stays bound, so the skin can refill it for every frame.
    feed('corner', corners, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
    useTexture(gl, picture);
    return gl;
}

// @ts-nocheck
// The small amount of WebGL2 plumbing the scenes need.
export const QUAD = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

export function createGl(canvas) {
	const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
	if (!gl) throw new Error('WebGL2 is not available');
	const float = !!gl.getExtension('EXT_color_buffer_float');
	const half = float || !!gl.getExtension('EXT_color_buffer_half_float');
	gl.getExtension('OES_texture_float_linear');
	const parallel = gl.getExtension('KHR_parallel_shader_compile'), card = gl.getExtension('WEBGL_debug_renderer_info');
	// no graphics card: the processor draws every picture itself
	const slow = !!card && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(card.UNMASKED_RENDERER_WEBGL));
	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);

	function shader(type, src) {
		const s = gl.createShader(type);
		gl.shaderSource(s, src);
		gl.compileShader(s);
		return s;
	}
	let building = [];
	const until = async (done) => { while (!gl.isContextLost() && !done()) await new Promise((r) => setTimeout(r, 12)); };
	/** Wait for the graphics side to finish what it was given. */
	async function caughtUp() {
		const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
		gl.flush();
		await until(() => gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED);
		gl.deleteSync(fence);
	}
	let trial;
	/** Shaders are built in the background. This waits for the ones asked for so far, without holding the page up. */
	async function built() {
		const mine = building;
		building = [];
		if (parallel) await until(() => mine.every(({ p }) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)));
		else await caughtUp();
		if (gl.isContextLost()) return;
		// some of the work is only done the first time a shader draws, so let the big ones do that now, out of sight
		trial ??= target(2, 2);
		trial.bind();
		gl.bindVertexArray(vao);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, null);
		for (const { p, open, full } of mine) {
			open();
			if (!full) continue;
			gl.useProgram(p);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		await caughtUp();
	}
	function program(vs, fs) {
		const p = gl.createProgram(), a = shader(gl.VERTEX_SHADER, vs), b = shader(gl.FRAGMENT_SHADER, fs);
		gl.attachShader(p, a);
		gl.attachShader(p, b);
		gl.linkProgram(p);
		const units = {};
		let at = null;
		/** Look up what the shader takes. The browser stops here until the shader is built. */
		function open() {
			if (at) return;
			if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p));
			at = {};
			let unit = 0;
			for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
				const u = gl.getActiveUniform(p, i), name = u.name.replace('[0]', '');
				at[name] = [gl.getUniformLocation(p, u.name), u.type, u.size];
				if (u.type === gl.SAMPLER_2D) units[name] = unit++;
			}
		}
		building.push({ p, open, full: vs === QUAD });
		return {
			/** Bind and set uniforms from plain values: numbers, arrays, textures. Names the shader does not use are skipped. */
			use(...sets) {
				open();
				gl.useProgram(p);
				for (const set of sets) {
					for (const k in set) {
						const u = at[k], v = set[k];
						if (!u) continue;
						const [loc, type, size] = u;
						if (type === gl.SAMPLER_2D) {
							gl.activeTexture(gl.TEXTURE0 + units[k]);
							gl.bindTexture(gl.TEXTURE_2D, v);
							gl.uniform1i(loc, units[k]);
						} else if (type === gl.FLOAT) size > 1 ? gl.uniform1fv(loc, v) : gl.uniform1f(loc, v);
						else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
						else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v);
						else if (type === gl.FLOAT_VEC4) gl.uniform4fv(loc, v);
						else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(loc, false, v);
						else if (type === gl.INT) gl.uniform1i(loc, v);
					}
				}
			}
		};
	}
	function texture(w, h, internal, format, type, data = null, { filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, wrapT = wrap } = {}) {
		const t = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, t);
		gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
		return t;
	}
	/** A picture from a 2D canvas, with mipmaps so it stays clean in the small preview. */
	function picture(canvas, t = gl.createTexture(), premultiply = false) {
		gl.bindTexture(gl.TEXTURE_2D, t);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		return t;
	}
	/** Somewhere to draw. kind: 'color' (HDR when the GPU allows), 'float4' for the particle simulation. */
	function target(w, h, kind = 'color', { count = 1, depth = false, filter } = {}) {
		const spec = kind === 'float4' ? [gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST]
			: half ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR];
		const fb = gl.createFramebuffer(), tex = [];
		gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
		for (let i = 0; i < count; i++) {
			tex.push(texture(w, h, spec[0], spec[1], spec[2], null, { filter: filter ?? spec[3] }));
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, tex[i], 0);
		}
		if (count > 1) gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
		let rb = null;
		if (depth) {
			rb = gl.createRenderbuffer();
			gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
			gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
			gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
		}
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		return {
			fb, tex: tex[0], texs: tex, w, h,
			bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); },
			free() { gl.deleteFramebuffer(fb); tex.forEach((t) => gl.deleteTexture(t)); if (rb) gl.deleteRenderbuffer(rb); }
		};
	}
	let release;
	/** Four samples a pixel where the GPU can, for drawing 3D shapes with smooth edges: bind, draw squeezed colours, then resolve into a target. */
	function smooth(w, h) {
		const format = half ? gl.RGBA16F : gl.RGBA8, samples = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)?.[0] ?? 0);
		const flat = target(w, h, 'color', { filter: gl.NEAREST }), fb = gl.createFramebuffer();
		const parts = [[format, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([f, at]) => {
			const rb = gl.createRenderbuffer();
			gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
			gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h);
			gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
			gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb);
			return rb;
		});
		release ??= program(QUAD, `#version 300 es
precision highp float; uniform sampler2D uT; out vec4 o;
void main(){ vec4 c = texelFetch(uT, ivec2(gl_FragCoord.xy), 0); o = vec4(c.rgb / max(1. - max(c.r, max(c.g, c.b)), .02), c.a); }`);
		return {
			w, h,
			free() { flat.free(); gl.deleteFramebuffer(fb); parts.forEach((rb) => gl.deleteRenderbuffer(rb)); },
			bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); },
			resolve(to) {
				gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
				gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.fb);
				gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
				to.bind();
				release.use({ uT: flat.tex });
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			}
		};
	}
	return { gl, float, half, slow, program, built, texture, picture, target, smooth, quad: () => gl.drawArrays(gl.TRIANGLES, 0, 3) };
}

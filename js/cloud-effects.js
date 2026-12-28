(() => {
    const canvas = document.getElementById("cloud-canvas");
    if (!canvas) return;

    const gl = canvas.getContext("webgl");
    if (!gl) return;

    const vertexSource = `
        attribute vec2 a_position;
        varying vec2 v_uv;

        void main() {
            v_uv = (a_position + 1.0) / 2.0;
            gl_Position = vec4(a_position, 0.0, 1.0);
        }
    `;

    const fragmentSource = `
        precision highp float;

        uniform sampler2D u_image;
        uniform float u_time;
        uniform vec2 u_resolution;
        uniform vec2 u_imageSize;

        varying vec2 v_uv;

        float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);

            float a = hash(i);
            float b = hash(i + vec2(1.0, 0.0));
            float c = hash(i + vec2(0.0, 1.0));
            float d = hash(i + vec2(1.0, 1.0));

            return mix(
                mix(a, b, u.x),
                mix(c, d, u.x),
                u.y
            );
        }

        float fbm(vec2 p) {
            float value = 0.0;
            float amplitude = 0.5;

            for (int i = 0; i < 4; i++) {
                value += amplitude * noise(p);
                p *= 2.03;
                amplitude *= 0.5;
            }

            return value;
        }

        void main() {
            vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);

            float screenRatio = u_resolution.x / u_resolution.y;
            float imageRatio = u_imageSize.x / u_imageSize.y;

            vec2 crop = vec2(
                min(1.0, screenRatio / imageRatio),
                min(1.0, imageRatio / screenRatio)
            );

            uv = (uv - 0.5) * crop + 0.5;

            float t = u_time * 0.18;

            float leftMask = 1.0 - smoothstep(0.16, 0.30, uv.x);
            float rightMask = smoothstep(0.72, 0.89, uv.x);
            float verticalMask = 1.0 - smoothstep(0.72, 0.80, uv.y);
            float rightHeight = smoothstep(0.25, 0.38, uv.y);

            float mask = max(leftMask, rightMask * rightHeight);
            mask *= verticalMask;

            vec2 flow;

            flow.x = fbm(uv * 12.0 + vec2(0.0, t)) - 0.5;
            flow.y = fbm(uv * 18.0 + vec2(4.7, t)) - 0.5;

            vec2 displacement = flow * vec2(0.008, 0.025) * mask;

            vec2 animatedUV = clamp(uv + displacement, 0.0, 1.0);

            gl_FragColor = texture2D(u_image, animatedUV);
        }
    `;

    function createShader(type, source) {
        const shader = gl.createShader(type);

        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error("Erro no shader:", gl.getShaderInfoLog(shader));
            return null;
        }

        return shader;
    }

    const vertex = createShader(gl.VERTEX_SHADER, vertexSource);
    const fragment = createShader(gl.FRAGMENT_SHADER, fragmentSource);

    if (!vertex || !fragment) return;

    const program = gl.createProgram();

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(program));
        return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);

    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([
            -1, -1,
             1, -1,
            -1,  1,
             1,  1
        ]),
        gl.STATIC_DRAW
    );

    const position = gl.getAttribLocation(program, "a_position");

    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();

    const timeLocation = gl.getUniformLocation(program, "u_time");
    const resolutionLocation = gl.getUniformLocation(program, "u_resolution");
    const imageSizeLocation = gl.getUniformLocation(program, "u_imageSize");

    const image = new Image();

    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

    image.onload = () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);

        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            image
        );

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        gl.uniform1i(gl.getUniformLocation(program, "u_image"), 0);
        gl.uniform2f(imageSizeLocation, image.width, image.height);

        const startTime = performance.now();

        function render(time) {
            const width = window.innerWidth;
            const height = window.innerHeight;

            if (canvas.width !== width || canvas.height !== height) {
                canvas.width = width;
                canvas.height = height;
            }

            gl.viewport(0, 0, width, height);

            gl.uniform2f(resolutionLocation, width, height);
            gl.uniform1f(timeLocation, (time - startTime) / 1000);

            if (!reducedMotion.matches) {
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            } else {
                gl.clear(gl.COLOR_BUFFER_BIT);
            }

            requestAnimationFrame(render);
        }

        console.log("Cosmic Reverie: animação das nuvens iniciada.");

        requestAnimationFrame(render);
    };

    image.onerror = () => {
        console.error("Não foi possível carregar a paisagem.");
    };

    image.src = "assets/backgrounds/landscape.png";
})();
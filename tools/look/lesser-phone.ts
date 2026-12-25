// What a page is made to believe, and held to, so that it meets here what it would meet on a phone
// with less to give. Everything in this file runs in the page, before any script of its own
// (on-a-lesser-phone.ts puts it there), so nothing here may use what is outside its function.

export interface Limits {
  /** Pictures a shader's fragment part may read, and its corner part. */
  pictures: number;
  picturesInCorners: number;
  /** Lots of four numbers handed from corner to dot. */
  handedOn: number;
  /** Lots of four numbers told to a shader's fragment part, and to its corner part. */
  told: number;
  toldCorners: number;
  /** Dots across the largest picture. */
  pictureSize: number;
  samples: number;
  /** What the browser of such a phone does not offer. */
  extensionsMissing: string[];
}

export interface ShaderMeasured {
  /** Three.js's name for the material, or its kind. */
  name: string;
  pictures: number;
  picturesInCorners: number;
  handedOn: number;
  told: number;
  toldCorners: number;
}

export interface Seen {
  /** Every asking for more than the phone has. */
  refused: string[];
  /** Bytes in the graphics card's memory, now and at the most. */
  pictureBytes: number;
  cornerBytes: number;
  mostBytes: number;
  largestPicture: number;
}

/** Tells the page the phone's limits, refuses what is over them, and adds up the memory it asks for. */
export function holdToLimits(limits: Limits): void {
  const seen: Seen = {
    refused: [],
    pictureBytes: 0,
    cornerBytes: 0,
    mostBytes: 0,
    largestPicture: 0,
  };
  (window as unknown as { __seenByPhone: Seen }).__seenByPhone = seen;
  const card = WebGL2RenderingContext.prototype;
  const told = new Map<number, number>([
    [card.MAX_TEXTURE_IMAGE_UNITS, limits.pictures],
    [card.MAX_VERTEX_TEXTURE_IMAGE_UNITS, limits.picturesInCorners],
    [card.MAX_VARYING_VECTORS, limits.handedOn],
    [card.MAX_VARYING_COMPONENTS, limits.handedOn * 4],
    [card.MAX_FRAGMENT_UNIFORM_VECTORS, limits.told],
    [card.MAX_FRAGMENT_UNIFORM_COMPONENTS, limits.told * 4],
    [card.MAX_VERTEX_UNIFORM_VECTORS, limits.toldCorners],
    [card.MAX_VERTEX_UNIFORM_COMPONENTS, limits.toldCorners * 4],
    [card.MAX_TEXTURE_SIZE, limits.pictureSize],
    [card.MAX_RENDERBUFFER_SIZE, limits.pictureSize],
    [card.MAX_SAMPLES, limits.samples],
  ]);
  // eslint-disable-next-line @typescript-eslint/unbound-method -- (each is called with its own card below)
  const { getParameter, getExtension, getSupportedExtensions } = card;
  card.getParameter = function (what: number): unknown {
    return told.get(what) ?? (getParameter.call(this, what) as unknown);
  };
  card.getExtension = function (this: WebGL2RenderingContext, name: string): unknown {
    const isMissing = limits.extensionsMissing.includes(name);
    return isMissing ? null : (getExtension as (name: string) => unknown).call(this, name);
  } as typeof getExtension;
  card.getSupportedExtensions = function () {
    return (getSupportedExtensions.call(this) ?? []).filter(
      (name) => !limits.extensionsMissing.includes(name),
    );
  };

  // (a shader three.js has let go of can no longer be asked for its translation)
  card.deleteShader = () => undefined;

  // The memory. A picture's bytes are those of its largest copy, and a third again for the smaller ones.
  const bytesOf = new Map<object, number>();
  function hold(what: object | null, bytes: number, kind: 'pictureBytes' | 'cornerBytes'): void {
    if (what === null) return;
    seen[kind] += bytes - (bytesOf.get(what) ?? 0);
    bytesOf.set(what, bytes);
    seen.mostBytes = Math.max(seen.mostBytes, seen.pictureBytes + seen.cornerBytes);
  }
  const bytesADot = new Map<number, number>([
    [card.RGBA16F, 8],
    [card.RGBA32F, 16],
    [card.RG16F, 4],
    [card.RG32F, 8],
    [card.R32F, 4],
    [card.R16F, 2],
    [card.R8, 1],
    [card.RG8, 2],
    [card.LUMINANCE, 1],
    [card.DEPTH_COMPONENT16, 2],
  ]);
  const USUAL_BYTES_A_DOT = 4;
  const WITH_SMALLER_COPIES = 4 / 3;
  function holdPicture(
    gl: WebGL2RenderingContext,
    target: number,
    format: number,
    width: number,
    height: number,
    layers = 1,
  ): void {
    const across = Math.max(width, height);
    seen.largestPicture = Math.max(seen.largestPicture, across);
    if (across > limits.pictureSize) seen.refused.push(`a picture of ${width} x ${height} dots`);
    const isLayered = target === gl.TEXTURE_2D_ARRAY || target === gl.TEXTURE_3D;
    const bound = getParameter.call(
      gl,
      isLayered ? gl.TEXTURE_BINDING_2D_ARRAY : gl.TEXTURE_BINDING_2D,
    ) as WebGLTexture | null;
    const bytes = width * height * layers * (bytesADot.get(format) ?? USUAL_BYTES_A_DOT);
    hold(bound, bytes * WITH_SMALLER_COPIES, 'pictureBytes');
  }
  type AnyCall = (this: WebGL2RenderingContext, ...given: unknown[]) => unknown;
  const calls = card as unknown as Record<string, AnyCall>;
  /** Has `also` told of every call by this name. */
  function follow(
    name: string,
    also: (gl: WebGL2RenderingContext, given: readonly unknown[]) => void,
  ): void {
    const usual = calls[name];
    calls[name] = function (...given) {
      also(this, given);
      return usual.apply(this, given);
    };
  }
  follow('texImage2D', (gl, given) => {
    const [target, level, format] = given as number[];
    if (level !== 0) return;
    const source = given[5] as { width: number; height: number };
    // (six arguments: a picture or a canvas gives its own size)
    if (given.length === 6) holdPicture(gl, target, format, source.width, source.height);
    else holdPicture(gl, target, format, given[3] as number, given[4] as number);
  });
  follow('texImage3D', (gl, given) => {
    const [target, level, format, width, height, layers] = given as number[];
    if (level === 0) holdPicture(gl, target, format, width, height, layers);
  });
  follow('renderbufferStorage', (gl, given) => {
    const [, format, width, height] = given as number[];
    const bytes = width * height * (bytesADot.get(format) ?? USUAL_BYTES_A_DOT);
    hold(gl.getParameter(gl.RENDERBUFFER_BINDING) as object | null, bytes, 'pictureBytes');
  });
  follow('renderbufferStorageMultisample', (gl, given) => {
    const [, samples, format, width, height] = given as number[];
    const bytes = samples * width * height * (bytesADot.get(format) ?? USUAL_BYTES_A_DOT);
    hold(gl.getParameter(gl.RENDERBUFFER_BINDING) as object | null, bytes, 'pictureBytes');
  });
  follow('bufferData', (gl, given) => {
    const [target, sizeOrData] = given as [number, number | ArrayBufferView | null];
    const bytes = typeof sizeOrData === 'number' ? sizeOrData : (sizeOrData?.byteLength ?? 0);
    const binding =
      target === gl.ELEMENT_ARRAY_BUFFER
        ? gl.ELEMENT_ARRAY_BUFFER_BINDING
        : gl.ARRAY_BUFFER_BINDING;
    hold(gl.getParameter(binding) as object | null, bytes, 'cornerBytes');
  });
  for (const [name, kind] of [
    ['deleteTexture', 'pictureBytes'],
    ['deleteRenderbuffer', 'pictureBytes'],
    ['deleteBuffer', 'cornerBytes'],
  ] as const) {
    follow(name, (_, [what]) => {
      hold(what as object | null, 0, kind);
    });
  }
}

/** Measures every shader the page has built, by day and by night. */
export function measureShaders(): ShaderMeasured[] {
  const hooks = window.__scene;
  for (const dayPhase of [0.5, 0]) {
    hooks.stopClockAt(20);
    hooks.jumpToTimeOfDay(dayPhase);
    window.__runFrames(1, 50);
    hooks.renderer.compile(hooks.scene, hooks.camera);
  }
  const gl = hooks.renderer.getContext() as WebGL2RenderingContext;
  const translated = gl.getExtension('WEBGL_debug_shaders');
  const pictureKinds = new Set<number>([
    gl.SAMPLER_2D,
    gl.SAMPLER_CUBE,
    gl.SAMPLER_3D,
    gl.SAMPLER_2D_ARRAY,
    gl.SAMPLER_2D_SHADOW,
  ]);
  // Kinds as [rows, numbers in a row].
  const shapes = new Map<number, readonly [number, number]>([
    [gl.FLOAT_VEC2, [1, 2]],
    [gl.FLOAT_VEC3, [1, 3]],
    [gl.FLOAT_VEC4, [1, 4]],
    [gl.FLOAT_MAT2, [2, 2]],
    [gl.FLOAT_MAT3, [3, 3]],
    [gl.FLOAT_MAT4, [4, 4]],
  ]);
  const shapesByName = new Map<string, readonly [number, number]>([
    ['vec2', [1, 2]],
    ['vec3', [1, 3]],
    ['vec4', [1, 4]],
    ['mat3', [3, 3]],
    ['mat4', [4, 4]],
  ]);
  /** How many lots of four so many rows of one, two, three and four numbers fill, laid together. */
  function lots(rows: readonly (readonly [number, number])[]): number {
    const having = [0, 0, 0, 0, 0];
    for (const [many, numbers] of rows) having[numbers] += many;
    const [, ones, twos, threes, fours] = having;
    const pairs = Math.ceil(twos / 2);
    const roomForOnes = threes + (twos % 2) * 2;
    return fours + threes + pairs + Math.ceil(Math.max(0, ones - roomForOnes) / 4);
  }

  return (hooks.renderer.info.programs ?? []).map((built) => {
    // (its uniforms are first asked for here: until then three.js has not said what is wrong with it)
    const { program, name } = built as unknown as { program: WebGLProgram; name: string };
    const parts = gl.getAttachedShaders(program) ?? [];
    const partOf = (kind: number) =>
      parts.find((shader) => gl.getShaderParameter(shader, gl.SHADER_TYPE) === kind);
    const fragmentPart = partOf(gl.FRAGMENT_SHADER);
    const cornerPart = partOf(gl.VERTEX_SHADER);
    const textOf = (part: WebGLShader | undefined) =>
      part === undefined ? '' : (gl.getShaderSource(part) ?? '');
    const measured = [fragmentPart, cornerPart].map((part) => {
      const text = textOf(part);
      let pictures = 0;
      const rows: (readonly [number, number])[] = [];
      const uniforms = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
      for (let index = 0; index < uniforms; index++) {
        const uniform = gl.getActiveUniform(program, index);
        if (uniform === null) continue;
        // (named in the part's text, it counts: one that only the other part reads may be counted twice)
        const [root] = uniform.name.split(/[.[]/);
        if (!new RegExp(`\\b${root}\\b`).test(text)) continue;
        if (pictureKinds.has(uniform.type)) pictures += uniform.size;
        else {
          const [many, numbers] = shapes.get(uniform.type) ?? [1, 1];
          // (each of an array takes a row to itself)
          rows.push([many * uniform.size, uniform.size > 1 ? 4 : numbers]);
        }
      }
      return { pictures, told: lots(rows) };
    });
    // (what the part takes in, `#if`s and all, is known from the browser's translation: the
    // software renderer's names it in a line, a graphics card's is a shader again)
    const fragmentText = textOf(fragmentPart).replace(/\/\/[^\n]*/g, '');
    const translation =
      fragmentPart === undefined ? '' : (translated?.getTranslatedShaderSource(fragmentPart) ?? '');
    const listed = /^Inputs:(.*)$/m.exec(translation)?.[1].trim().split(/\s+/);
    const takenIn =
      listed ??
      [...translation.matchAll(/^in (?:highp |mediump |lowp )?\w+ _u(\w+)/gm)].map(
        ([, name]) => name,
      );
    const handed = takenIn.flatMap((each) => {
      const declared = new RegExp(`(\\w+)\\s+${each}\\s*(?:\\[\\s*(\\d+))?`).exec(fragmentText);
      const isRead = fragmentText.split(new RegExp(`\\b${each}\\b`)).length > 2;
      if (declared === null || !isRead) return [];
      const [rows, numbers] = shapesByName.get(declared[1]) ?? [1, 1];
      return [[rows * Number(declared.at(2) ?? '1'), numbers] as const];
    });
    return {
      name,
      pictures: measured[0].pictures,
      picturesInCorners: measured[1].pictures,
      handedOn: lots(handed),
      told: measured[0].told,
      toldCorners: measured[1].told,
    };
  });
}

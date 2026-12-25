// Every sum of every fragment shader kept as a half float is: ten bits of a number and no more, as
// a phone's card may keep whatever is marked mediump or lowp. A desktop's card pays the mark no
// heed, and no browser of today can be asked to (docs/research/testing-for-phones.md), so the
// shader's own text is written anew as the page hands it over: `float a = b * c;` becomes
// `float a = half_( b * c );`. Places, in a phone's half precision, are the first to go: a
// distance of 200 m is known to an eighth of a metre.
//
// It runs in the page before any script of its own, so nothing here may use what is outside it.
// What it cannot see: the steps inside one line of sums, which a card would round too. It shows
// less harm than there may be, and never more.

export function halveTheSums(): void {
  const ROUNDED = [
    'highp float half_( highp float x ) { return unpackHalf2x16( packHalf2x16( vec2( x, 0.0 ) ) ).x; }',
    'highp vec2 half_( highp vec2 x ) { return unpackHalf2x16( packHalf2x16( x ) ); }',
    'highp vec3 half_( highp vec3 x ) { return vec3( half_( x.xy ), half_( x.z ) ); }',
    'highp vec4 half_( highp vec4 x ) { return vec4( half_( x.xy ), half_( x.zw ) ); }',
    '',
  ].join('\n');

  /** Where the sum that starts here ends: at a comma or a semicolon that is its own. */
  function endOfSum(text: string, from: number): number {
    let depth = 0;
    for (let at = from; at < text.length; at++) {
      const letter = text[at];
      if (letter === '(' || letter === '[' || letter === '{') depth++;
      else if (letter === ')' || letter === ']' || letter === '}') {
        if (depth === 0) return at;
        depth--;
      } else if (depth === 0 && (letter === ',' || letter === ';')) return at;
    }
    return text.length;
  }

  function inHalves(source: string): string {
    // (comments may hold anything; a macro's text is left as it is)
    const text = source.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const names = new Set(
      [...text.matchAll(/\b(?:float|vec[234])\s+(\w+)/g)].map(([, name]) => name),
    );
    // (a second name in one declaration: `float a = 1.0, b = 2.0;`)
    for (const [, list] of text.matchAll(/\b(?:float|vec[234])\s+(\w+\s*(?:=[^;]*)?,[^;(){}]*);/g))
      for (const [, name] of list.matchAll(/,\s*(\w+)\s*(?==|,|$)/g)) names.add(name);

    // (a name that stands for something else elsewhere in the shader is let be)
    for (const [, name] of text.matchAll(
      /\b(?:u?int|bool|[iub]vec[234]|mat[234]|[A-Z]\w*)\s+(\w+)/g,
    ))
      names.delete(name);

    const ASSIGNED = /\b(\w+)((?:\.\w+|\[[^\]]*\])*)\s*([-+*/]?)=(?!=)\s*/g;
    let depth = 0;
    let counted = 0;
    /** Whether a sum may stand there: not outside every function, nor in a constant, nor in a macro. */
    function maySum(at: number): boolean {
      for (; counted < at; counted++) {
        if (text[counted] === '{') depth++;
        else if (text[counted] === '}') depth--;
      }
      const statement = /[^;{}]*$/.exec(text.slice(Math.max(0, at - 2000), at))?.[0] ?? '';
      const line = text.slice(text.lastIndexOf('\n', at) + 1, at);
      return depth > 0 && !/\bconst\b/.test(statement) && !line.trimStart().startsWith('#');
    }
    let written = '';
    let copied = 0;
    for (let found = ASSIGNED.exec(text); found !== null; found = ASSIGNED.exec(text)) {
      const [whole, name, part, sum] = found;
      if (!names.has(name) || !maySum(found.index)) continue;
      const from = found.index + whole.length;
      const to = endOfSum(text, from);
      const target = `${name}${part}`;
      const given = text.slice(from, to);
      written += text.slice(copied, found.index);
      written +=
        sum === ''
          ? `${target} = half_( ${given} )`
          : `${target} = half_( ${target} ${sum} ( ${given} ) )`;
      copied = to;
      ASSIGNED.lastIndex = to;
    }
    written += text.slice(copied);
    // What the shader is handed or told is rounded wherever it is read.
    for (const [, name] of [
      ...written.matchAll(
        /\b(?:uniform|varying|in)\s+(?:highp\s+)?(?:float|vec[234])\s+(\w+)\s*;/g,
      ),
    ]) {
      const isNamedOnce =
        [...written.matchAll(new RegExp(`\\b(?:float|vec[234])\\s+${name}\\b`, 'g'))].length === 1;
      if (isNamedOnce)
        written = written.replace(
          new RegExp(`(?<!(?:float|vec[234])\\s+)\\b${name}\\b`, 'g'),
          `half_( ${name} )`,
        );
    }
    const precision = /^\s*precision\s+\w+\s+float\s*;/m.exec(written);
    if (precision === null) return source;
    const after = precision.index + precision[0].length;
    return `${written.slice(0, after)}\n${ROUNDED}${written.slice(after)}`;
  }

  const card = WebGL2RenderingContext.prototype;
  // eslint-disable-next-line @typescript-eslint/unbound-method -- (called with its own card below)
  const { shaderSource } = card;
  card.shaderSource = function (shader, source) {
    const isFragment = this.getShaderParameter(shader, this.SHADER_TYPE) === this.FRAGMENT_SHADER;
    shaderSource.call(this, shader, isFragment ? inHalves(source) : source);
  };
}

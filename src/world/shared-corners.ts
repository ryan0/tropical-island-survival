import { BufferAttribute, BufferGeometry, type InterleavedBufferAttribute } from 'three';

// The plants, the rocks and the coral are built as loose triangles, each with three corners of
// its own (plant-triangles.ts), which is the plainest way to build a thing from parts. But a
// corner that three triangles share is then three corners, and the graphics card works each of
// them out: it was more than half of all the corners of a frame (at the hedge 2,459 thousand
// where 1,194 thousand are different, 21 December 2026). And a phone's graphics card writes every
// corner it has worked out to memory, with all that the fragment shader is told there, and reads
// it back for each part of the screen it falls in. So what is drawn by the hundred has its
// corners shared: the same triangles in the same order, each naming its corners from a list in
// which no two are alike. Only corners alike in everything, to the last bit, are made one, so
// that no picture changes.

/** The numbers of an attribute as whole numbers of 32 bits, to be told apart to the last bit: a float is one, and four bytes are. */
function bitsOf({ array, itemSize }: BufferAttribute): Uint32Array {
  const isWhole = array instanceof Float32Array || (array instanceof Int8Array && itemSize === 4);
  if (!isWhole) throw new Error('a shape whose corners are neither floats nor fours of bytes');
  return new Uint32Array(array.buffer, array.byteOffset, array.byteLength / 4);
}

/** An attribute of the same kind as another, from its numbers as `bitsOf` gives them. */
function likeIt({ array, itemSize, normalized }: BufferAttribute, bits: Uint32Array) {
  const numbers =
    array instanceof Float32Array ? new Float32Array(bits.buffer) : new Int8Array(bits.buffer);
  return new BufferAttribute(numbers, itemSize, normalized);
}

function isPlain(
  attribute: BufferAttribute | InterleavedBufferAttribute,
): attribute is BufferAttribute {
  return attribute instanceof BufferAttribute;
}

/** The shape with no corner given twice. One whose triangles share their corners already is left as it is. */
export function withCornersShared(shape: BufferGeometry): BufferGeometry {
  if (shape.index !== null) return shape;

  const names = Object.keys(shape.attributes);
  const attributes = names.map((name) => {
    const attribute = shape.attributes[name];
    if (!isPlain(attribute)) throw new Error(`a shape whose ${name} is not a list of its own`);
    return attribute;
  });
  const bits = attributes.map(bitsOf);
  const corners = shape.getAttribute('position').count;
  const sizes = bits.map(({ length }) => length / corners);

  // The different corners found so far are looked up by a number worked out from all their bits:
  // each has a place in a table twice the size it needs, and one that finds its place taken by
  // another goes to the next. (A map by text took a third of a second for the whole island here,
  // which is over a second on a phone.)
  let places = 16;
  while (places < corners * 2) places *= 2;
  const cornerAt = new Int32Array(places).fill(-1);
  const kept = new Uint32Array(corners);
  const index = new Uint32Array(corners);
  let different = 0;
  const areAlike = (a: number, b: number): boolean => {
    for (let which = 0; which < bits.length; which++) {
      const size = sizes[which];
      const own = bits[which];
      for (let part = 0; part < size; part++) {
        if (own[a * size + part] !== own[b * size + part]) return false;
      }
    }
    return true;
  };
  for (let corner = 0; corner < corners; corner++) {
    let sum = 2166136261;
    for (let which = 0; which < bits.length; which++) {
      const size = sizes[which];
      const own = bits[which];
      for (let part = 0; part < size; part++) {
        sum = Math.imul(sum ^ own[corner * size + part], 16777619);
        sum ^= sum >>> 13;
      }
    }
    let place = (sum >>> 0) & (places - 1);
    while (cornerAt[place] >= 0 && !areAlike(kept[cornerAt[place]], corner)) {
      place = (place + 1) & (places - 1);
    }
    if (cornerAt[place] < 0) {
      cornerAt[place] = different;
      kept[different] = corner;
      different++;
    }
    index[corner] = cornerAt[place];
  }

  const shared = new BufferGeometry();
  attributes.forEach((attribute, which) => {
    const size = sizes[which];
    const from = bits[which];
    const to = new Uint32Array(different * size);
    for (let corner = 0; corner < different; corner++) {
      for (let part = 0; part < size; part++) {
        to[corner * size + part] = from[kept[corner] * size + part];
      }
    }
    shared.setAttribute(names[which], likeIt(attribute, to));
  });
  shared.setIndex(new BufferAttribute(different > 65535 ? index : Uint16Array.from(index), 1));
  shared.groups = shape.groups;
  shared.name = shape.name;
  return shared;
}

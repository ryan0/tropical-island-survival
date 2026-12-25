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

/** The shape with no corner given twice, each in fewer bytes than floats take. */
export function withCornersShared(shape: BufferGeometry): BufferGeometry {
  return inFewerBytes(shape.index === null ? shareCorners(shape) : shape);
}

function shareCorners(shape: BufferGeometry): BufferGeometry {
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

// Which way a corner faces and where it lies in its picture are held as whole numbers of 16 bits: eight
// bytes and four, where floats are twelve and eight. (A corner that is worked out is read from
// memory first, and a leaf's was 44 to 76 bytes.) So fine that no dot shows it. (In bytes, a
// coral's skin did, whose picture is laid by the way it faces.) A facing has a fourth number that
// means nothing, for the card, which reads in fours.
const FACINGS = ['normal', 'shutNormal'];
const LARGEST_WITH_A_SIGN = 32767;
const LARGEST = 65535;

/** What each list of numbers is held as: shapes share lists, and then share these. */
const inFewer = new WeakMap<BufferAttribute, BufferAttribute>();

function facingInFewer({ array, count }: BufferAttribute): BufferAttribute {
  const numbers = new Int16Array(count * 4);
  for (let corner = 0; corner < count; corner++) {
    const [x, y, z] = [array[corner * 3], array[corner * 3 + 1], array[corner * 3 + 2]];
    // (some are longer than one, which these numbers cannot say: only the way they point is asked of those)
    const scale = LARGEST_WITH_A_SIGN / Math.max(1, Math.abs(x), Math.abs(y), Math.abs(z));
    numbers.set([Math.round(x * scale), Math.round(y * scale), Math.round(z * scale)], corner * 4);
  }
  return new BufferAttribute(numbers, 4, true);
}

/** A picture that is laid over and over is read past its edge, which these numbers cannot say: that is left as it is. */
function placesInPicture(places: BufferAttribute): BufferAttribute {
  const array = Array.from(places.array);
  if (!array.every((place) => place >= 0 && place <= 1)) return places;
  const numbers = Uint16Array.from(array, (place) => Math.round(place * LARGEST));
  return new BufferAttribute(numbers, 2, true);
}

function inFewerBytes(shape: BufferGeometry): BufferGeometry {
  const small = new BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    const isPacked = FACINGS.includes(name) || name === 'uv';
    if (!isPacked || !isPlain(attribute) || !(attribute.array instanceof Float32Array)) {
      small.setAttribute(name, attribute);
      continue;
    }
    const held =
      inFewer.get(attribute) ??
      (name === 'uv' ? placesInPicture(attribute) : facingInFewer(attribute));
    inFewer.set(attribute, held);
    small.setAttribute(name, held);
  }
  small.index = shape.index;
  small.groups = shape.groups;
  small.name = shape.name;
  return small;
}

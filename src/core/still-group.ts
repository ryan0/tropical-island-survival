import { Group, type Object3D } from 'three';

/** A group that may name those of its children that three.js is to look at (`listThoseShown`). */
export interface GroupOfShown extends Group {
  childrenShown?: Object3D[];
}

/**
 * A group for what never moves: each thing in it stays where whoever made it has put it, which is
 * at the world's origin unless its `matrixWorld` says otherwise. (three.js works out afresh, at every
 * frame, where every object of the scene is: the squares of plants and corals and the sea's tiles
 * are most of its objects, and were a tenth of the program's own time.)
 */
export function createStillGroup(): GroupOfShown {
  const group = new Group();
  group.matrixAutoUpdate = false;
  group.updateMatrixWorld = () => undefined;
  return group;
}

/**
 * Has three.js, as it draws the scene, go through those of a group's children that are shown now, and
 * not through the hidden (tools/three-patches-plugin.ts). From then on it is to be called whenever one
 * of them is shown or hidden.
 */
export function listThoseShown(group: GroupOfShown): void {
  const shown = (group.childrenShown ??= []);
  shown.length = 0;
  for (const child of group.children) if (child.visible) shown.push(child);
}

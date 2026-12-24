/** Reads a picture's file, which a browser does in its own time. */
export async function readPicture(file: string): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.src = file;
  await picture.decode();
  return picture;
}

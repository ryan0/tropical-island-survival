// A phone darkens its screen half a minute after it was last touched, and a dark screen draws no
// frames. The browser's own way of keeping it lit is given only to pages that came over https (or
// from the phone itself, down a cable); a film that is playing in sight keeps it lit everywhere.

/** Two seconds of black, 16 dots square (ffmpeg: `color=c=black:s=16x16:r=2`, VP8). */
const FILM =
  'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAIrEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggIV7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAn0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIi2W+xRTSfRScgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QdzWUA4JCwgRC6gRCagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WIi2W+xRTSfRRnyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAyLjAwMDAwMDAwMAAfQ7Z17eeBAKOjgQAAgBACAJ0BKhAAEAAARwiFhYiFhIgCAgAMDWAA/v+rUICjlYEB9ACxAQABEBAAGAAYWC/0AAgAAKOVgQPoALEBAAEQEAAYABhYL/QACAAAo5WBBdwAsQEAARAQABgAGFgv9AAIAAAcU7trkbuPs4EAt4r3gQHxggGj8IED';

/** Keeps the screen lit until the page is left. To be asked for by a touch. */
export async function keepScreenLit(film: HTMLVideoElement): Promise<void> {
  // (its types say every page has it)
  const { wakeLock } = navigator as { wakeLock?: WakeLock };
  if (wakeLock !== undefined) {
    try {
      await wakeLock.request('screen');
      return;
    } catch {
      // (refused where the battery is low: the film may still do it)
    }
  }
  film.hidden = false;
  film.src = FILM;
  await film.play().catch(() => undefined);
}

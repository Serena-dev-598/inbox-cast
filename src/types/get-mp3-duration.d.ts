declare module "get-mp3-duration" {
  /** Returns duration in milliseconds, or NaN when unknown. */
  export default function getMP3Duration(buffer: Buffer | Uint8Array): number;
}

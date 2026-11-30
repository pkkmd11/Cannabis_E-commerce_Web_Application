export function getVideoPlaybackErrorMessage(src: string, errorCode?: number): string {
  const path = src.split(/[?#]/, 1)[0];
  const extension = path.match(/\.(mp4|webm)$/i)?.[1]?.toUpperCase();
  const format = extension ? `${extension} ` : "";

  if (errorCode === 3 || errorCode === 4) {
    return `This ${format}video could not be played. Retry or open it in a new tab. The browser may not support its format or codec, or the media response may be unavailable. For broad phone compatibility, use MP4 with H.264 video and AAC audio.`;
  }

  return "This video could not be loaded. Check your connection and try again.";
}

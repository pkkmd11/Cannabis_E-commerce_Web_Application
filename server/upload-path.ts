import { realpath } from "node:fs/promises";
import { isAbsolute, relative, sep } from "node:path";

export const VIDEO_SOURCE_FILE_NAME = "source.upload";
export const VIDEO_CONVERTED_FILE_NAME = "converted.mp4";

export type VideoOutputKind = "source" | "converted";

export async function resolveContainedFilePath(
  rootDirectory: string,
  candidatePath: string,
): Promise<string> {
  const [realRoot, realCandidate] = await Promise.all([
    realpath(rootDirectory),
    realpath(candidatePath),
  ]);
  const relativePath = relative(realRoot, realCandidate);

  if (
    relativePath.length === 0
    || relativePath === ".."
    || relativePath.startsWith(`..${sep}`)
    || isAbsolute(relativePath)
  ) {
    throw new Error("Generated upload file must remain inside its temporary directory");
  }

  return realCandidate;
}

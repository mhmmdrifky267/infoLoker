export type CvScanVerdict = "CLEAN" | "INFECTED";

export function parseClamAvResponse(response: string): CvScanVerdict {
  const normalized = response.replace(/\0+$/, "").trim();

  if (normalized === "stream: OK") return "CLEAN";
  if (/^stream: .+ FOUND$/.test(normalized)) return "INFECTED";

  throw new Error("ClamAV returned an unrecognized scan result.");
}

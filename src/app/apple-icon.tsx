import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const contentType = "image/png";
export const size = { height: 180, width: 180 };

export default function AppleIcon(): ImageResponse {
  const mark = readFileSync(join(process.cwd(), "public/rello-mark.svg"));

  return new ImageResponse(
    <div
      style={{
        alignItems: "center",
        background: "#003b55",
        display: "flex",
        height: "100%",
        justifyContent: "center",
        width: "100%",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img only */}
      <img
        src={`data:image/svg+xml;base64,${mark.toString("base64")}`}
        alt=""
        width={96}
        height={110}
      />
    </div>,
    size,
  );
}

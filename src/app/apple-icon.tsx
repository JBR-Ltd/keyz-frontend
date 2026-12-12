import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const contentType = "image/png";
export const size = { height: 180, width: 180 };

export default function AppleIcon(): ImageResponse {
  const mark = readFileSync(join(process.cwd(), "public/rello-mark.svg"));

  // A background image instead of <img>: the CI and local ESLint versions disagree on the img rule
  return new ImageResponse(
    <div
      style={{
        backgroundColor: "#003b55",
        backgroundImage: `url(data:image/svg+xml;base64,${mark.toString("base64")})`,
        backgroundPosition: "42px 35px",
        backgroundRepeat: "no-repeat",
        backgroundSize: "96px 110px",
        display: "flex",
        height: "100%",
        width: "100%",
      }}
    />,
    size,
  );
}

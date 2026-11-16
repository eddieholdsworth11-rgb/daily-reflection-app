import { ImageResponse } from "next/og";

// Placeholder app icon (a moon on a night sky), rendered to PNG at build time.
// The final icon is Eddie's design call.
const SIZES = ["180", "192", "512"] as const;

export function generateStaticParams() {
  return SIZES.map((size) => ({ size }));
}

export async function GET(
  _request: Request,
  { params }: RouteContext<"/icons/[size]">,
) {
  const { size } = await params;
  if (!SIZES.includes(size as (typeof SIZES)[number])) {
    return new Response("Not found", { status: 404 });
  }
  const px = Number(size);
  const moon = Math.round(px * 0.42);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1e2235",
        }}
      >
        <div
          style={{
            width: moon,
            height: moon,
            borderRadius: "50%",
            background: "#f3e9c6",
            display: "flex",
          }}
        />
      </div>
    ),
    { width: px, height: px },
  );
}

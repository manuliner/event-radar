import {
  SITE_CANVAS,
  SITE_INK,
  SITE_INK_MUTED,
  SITE_NAME,
  SITE_ORIGIN,
  SITE_SIGNAL,
} from "@/lib/site-metadata";

export function SiteOgMarkup() {
  const host = new URL(SITE_ORIGIN).host;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        background: `linear-gradient(180deg, ${SITE_CANVAS} 0%, #e7eef0 48%, #d9e4e6 100%)`,
        color: SITE_INK,
      }}
    >
      <div
        style={{
          position: "absolute",
          right: -140,
          top: -120,
          width: 620,
          height: 620,
          borderRadius: 620,
          background: "rgba(15, 110, 106, 0.14)",
          display: "flex",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 48,
          top: 86,
          width: 420,
          height: 420,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {[1, 0.72, 0.46, 0.22].map((scale) => (
          <div
            key={scale}
            style={{
              position: "absolute",
              width: 420 * scale,
              height: 420 * scale,
              borderRadius: 420,
              border: `2px solid ${SITE_SIGNAL}`,
              opacity: 0.45,
              display: "flex",
            }}
          />
        ))}
        <div
          style={{
            width: 22,
            height: 22,
            borderRadius: 22,
            background: SITE_SIGNAL,
            display: "flex",
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px 80px",
          width: 760,
          height: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "IBM Plex Sans",
            fontSize: 22,
            fontWeight: 500,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: SITE_INK_MUTED,
          }}
        >
          Karlsruhe
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 18,
            fontFamily: "Fraunces",
            fontSize: 88,
            fontWeight: 600,
            lineHeight: 0.95,
            letterSpacing: "-0.03em",
          }}
        >
          {SITE_NAME}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 28,
            maxWidth: 560,
            fontFamily: "IBM Plex Sans",
            fontSize: 28,
            lineHeight: 1.35,
            color: SITE_INK_MUTED,
          }}
        >
          Programme aus Karlsruhe. Merk dir Termine, teile einen Link.
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 48,
            fontFamily: "IBM Plex Sans",
            fontSize: 22,
            fontWeight: 500,
            color: SITE_SIGNAL,
          }}
        >
          {host}
        </div>
      </div>
    </div>
  );
}

export function EventOgMarkup({
  title,
  venue,
  when,
  imageSrc,
  venueColor,
}: {
  title: string;
  venue: string;
  when: string;
  imageSrc: string | null;
  venueColor: string;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        background: imageSrc
          ? "#152226"
          : `linear-gradient(145deg, ${venueColor}33, ${venueColor}99 55%, #152226cc)`,
        color: "#fff",
      }}
    >
      {imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element -- ImageResponse markup
        <img
          src={imageSrc}
          alt=""
          width={1200}
          height={630}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            objectFit: "cover",
          }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          background: imageSrc
            ? "linear-gradient(180deg, rgba(21,34,38,0.12) 28%, rgba(21,34,38,0.72) 72%, rgba(21,34,38,0.92) 100%)"
            : "linear-gradient(180deg, rgba(21,34,38,0.15) 20%, rgba(21,34,38,0.55) 100%)",
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          padding: "56px 64px",
          width: "100%",
          height: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "IBM Plex Sans",
            fontSize: 22,
            fontWeight: 500,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            color: "rgba(243,239,230,0.9)",
            textShadow: "0 2px 10px rgba(0,0,0,0.45)",
          }}
        >
          {venue}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 12,
            fontFamily: "Fraunces",
            fontSize: title.length > 42 ? 52 : 64,
            fontWeight: 600,
            lineHeight: 1.05,
            letterSpacing: "-0.03em",
            maxWidth: 1040,
            textShadow: "0 2px 14px rgba(0,0,0,0.55)",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 18,
            fontFamily: "IBM Plex Sans",
            fontSize: 26,
            fontWeight: 500,
            color: SITE_CANVAS,
            textShadow: "0 2px 10px rgba(0,0,0,0.45)",
          }}
        >
          {when}
        </div>
      </div>
    </div>
  );
}

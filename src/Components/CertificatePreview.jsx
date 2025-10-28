import React, {
  forwardRef,
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
} from "react";

/** Auto-fit text unless a fixed font size is provided */
function AutoFitText({
  text,
  boxHeight,             // scaled box height (px on screen)
  fixedSize,             // scaled px size if provided
  weight = 700,
  align = "center",
  lineHeight = 1.15,
  color = "#0b0f12",
}) {
  const wrapRef = useRef(null);
  const [size, setSize] = useState(
    typeof fixedSize === "number" ? fixedSize : 24
  );

  useEffect(() => {
    if (typeof fixedSize === "number") setSize(fixedSize);
  }, [fixedSize]);

  useLayoutEffect(() => {
    if (typeof fixedSize === "number") return; // fixed size: no auto-fit
    const wrap = wrapRef.current;
    if (!wrap) return;

    const maxFont = Math.max(10, boxHeight * 0.8);
    const minFont = Math.max(6, boxHeight * 0.2);

    let current = maxFont;
    setSize(current);

    // Measure after paint
    const raf = requestAnimationFrame(() => {
      const fits = () =>
        wrap.scrollWidth <= wrap.clientWidth &&
        wrap.scrollHeight <= wrap.clientHeight;

      while (!fits() && current > minFont) {
        current -= 1;
        setSize(current);
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [text, boxHeight, fixedSize]);

  return (
    <div
      ref={wrapRef}
      style={{
        fontSize: `${size}px`,
        fontWeight: weight,
        lineHeight,
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent:
          align === "left"
            ? "flex-start"
            : align === "right"
            ? "flex-end"
            : "center",
        textAlign: align,
        color,
        overflow: "hidden",
        wordBreak: "break-word",
      }}
    >
      {text}
    </div>
  );
}

/** Absolutely positioned text box (receives scaled values) */
function FieldBox({ box, text, weight = 700, debug = false }) {
  const {
    x,
    y,
    w,
    h,
    align = "center",
    fontSize, // already scaled up in parent; if undefined -> auto-fit
    lineHeight = 1.15,
  } = box;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        padding: 6,
        borderRadius: 10,
        ...(debug
          ? {
              outline: "2px dashed rgba(12,109,255,.7)",
              background: "rgba(12,109,255,.06)",
            }
          : {}),
      }}
    >
      <AutoFitText
        text={text}
        boxHeight={h}
        fixedSize={typeof fontSize === "number" ? fontSize : undefined}
        weight={weight}
        align={align}
        lineHeight={lineHeight}
      />
    </div>
  );
}

/**
 * CertificatePreview (responsive + stateless)
 * Props:
 * - ref: forwarded to the preview root (for html2canvas)
 * - bgUrl: background image URL
 * - data: { Name, Course, Date }
 * - boxes: { name, course, date } with x,y,w,h,align, optional fontSize (all in TEMPLATE PX)
 * - showGuides: boolean
 *
 * Behavior:
 * - Detect the template's natural size (dims.w/h) from the loaded image.
 * - Measure container width via ResizeObserver -> scale = min(containerWidth, MAX_PREVIEW_W) / dims.w
 * - Render at renderW x renderH and multiply each box dimension + fontSize by scale.
 * - This keeps the certificate **shrunk** to the page and never grows past the container.
 */
const MAX_PREVIEW_W = 900; // Hard cap to keep it small on laptops

const CertificatePreview = forwardRef(
  ({ bgUrl, data, boxes, showGuides = false }, ref) => {
    const { Name = "", Course = "", Date = "" } = data || {};
    const [dims, setDims] = useState({ w: 1600, h: 1131 }); // fallback natural size

    const containerRef = useRef(null);
    const [containerWidth, setContainerWidth] = useState(0);

    // Track container width for responsive scaling
    useEffect(() => {
      if (!containerRef.current) return;
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const cw =
            entry.contentBoxSize && entry.contentBoxSize[0]
              ? entry.contentBoxSize[0].inlineSize
              : entry.contentRect.width;
          setContainerWidth(cw);
        }
      });
      ro.observe(containerRef.current);
      return () => ro.disconnect();
    }, []);

    // Compute scale & rendered size
    const baseW = Math.min(containerWidth || dims.w, MAX_PREVIEW_W);
    const scale = dims.w > 0 ? Math.max(0.1, baseW / dims.w) : 1;
    const renderW = Math.round(dims.w * scale);
    const renderH = Math.round(dims.h * scale);

    // Scale a design-space box -> screen-space box
    const scaleBox = (b) => {
      const fixedSizeScaled =
        typeof b.fontSize === "number" ? b.fontSize * scale : undefined;
      return {
        x: b.x * scale,
        y: b.y * scale,
        w: b.w * scale,
        h: b.h * scale,
        align: b.align,
        fontSize: fixedSizeScaled,
        lineHeight: b.lineHeight,
      };
    };

    const nameBox = boxes?.name ? scaleBox(boxes.name) : null;
    const courseBox = boxes?.course ? scaleBox(boxes.course) : null;
    const dateBox = boxes?.date ? scaleBox(boxes.date) : null;

    return (
      <div
        ref={containerRef}
        style={{ width: "100%", maxWidth: "100%", display: "grid", placeItems: "center" }}
      >
        <div
          ref={ref}
          style={{
            position: "relative",
            width: `${renderW}px`,
            height: `${renderH}px`,
            background: "#fff",
            overflow: "hidden",
            borderRadius: 12,
          }}
          className="cert-root"
        >
          {bgUrl && (
            <img
              src={bgUrl}
              alt="template"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
              onLoad={(e) => {
                const img = e.currentTarget;
                setDims({
                  w: img.naturalWidth || 1600,
                  h: img.naturalHeight || 1131,
                });
              }}
            />
          )}

          {Name && nameBox && (
            <FieldBox box={nameBox} text={Name} weight={900} debug={showGuides} />
          )}
          {Course && courseBox && (
            <FieldBox box={courseBox} text={Course} weight={800} debug={showGuides} />
          )}
          {Date && dateBox && (
            <FieldBox box={dateBox} text={Date} weight={700} debug={showGuides} />
          )}
        </div>
      </div>
    );
  }
);

export default CertificatePreview;

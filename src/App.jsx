import React, { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import CertificatePreview from "./Components/CertificatePreview";
import { saveZip } from "./Utils/DownloadZip";

// Design-space boxes (in template pixels)
const DEFAULT_BOXES = {
  name:   { x: 300, y: 420, w: 1080, h: 130, align: "center", fontSize: 180 },
  course: { x: 620, y: 560, w: 520,  h: 80,  align: "center", fontSize: 100 },
  date:   { x: 980, y: 650, w: 300,  h: 60,  align: "left",   fontSize: 48  },
};

export default function App() {
  const [rows, setRows] = useState([]);
  const [current, setCurrent] = useState(0);
  const [bgUrl, setBgUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [boxes, setBoxes] = useState(DEFAULT_BOXES);
  const [showGuides, setShowGuides] = useState(true);

  const ref = useRef(null);

  const currentRow = useMemo(
    () =>
      rows[current] || {
        Name: "",
        Course: "",
        Date: "",
      },
    [rows, current]
  );

  const onExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json(ws, { defval: "" });
    setRows(json);
    setCurrent(0);
  };

  const onTemplateImg = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setBgUrl(url);
  };

  const toNum = (v, d = 0) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : d;
  };

  const setBox = (field, key, val) => {
    setBoxes((b) => ({
      ...b,
      [field]: { ...b[field], [key]: key === "align" ? val : toNum(val) },
    }));
  };

  const setAlign = (field, align) => setBox(field, "align", align);

  const generateAll = async () => {
    if (!rows.length) {
      alert("Upload an Excel file first.");
      return;
    }
    setLoading(true);
    try {
      const files = [];
      for (let i = 0; i < rows.length; i++) {
        setCurrent(i);
        await new Promise((r) => setTimeout(r, 150)); // let DOM update
        const pdfBlob = await renderPDF(ref.current);
        const nameSafe = (rows[i].Name || `recipient_${i + 1}`)
          .toString()
          .replace(/\s+/g, "_");
        files.push({ name: `${nameSafe}_certificate.pdf`, blob: pdfBlob });
      }
      await saveZip(files, "certificates.zip");
    } finally {
      setLoading(false);
    }
  };

  const downloadCurrentPDF = async () => {
    const blob = await renderPDF(ref.current);
    const fileName = `${(currentRow.Name || "recipient")
      .toString()
      .replace(/\s+/g, "_")}_certificate.pdf`;
    triggerSave(blob, fileName);
  };

  return (
    <div className="container">
      <div className="header">
        <div className="brand">Certificate Generation</div>
        <div className="small">Top: preview · Bottom: measurements</div>
      </div>

      {/* Single column stack: preview first, controls after */}
      <div className="stack">
        {/* PREVIEW */}
        <div className="card">
          <div className="label">Preview</div>
          <div className="preview-wrap">
            <CertificatePreview
              ref={ref}
              bgUrl={bgUrl}
              data={currentRow}
              boxes={boxes}
              showGuides={showGuides}
            />
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            <button
              className="button ghost"
              onClick={() => setCurrent(Math.max(0, current - 1))}
              disabled={current <= 0}
            >
              Prev
            </button>
            <button
              className="button ghost"
              onClick={() => setCurrent(Math.min(rows.length - 1, current + 1))}
              disabled={current >= rows.length - 1}
            >
              Next
            </button>
            <button className="button" onClick={downloadCurrentPDF}>
              Download current PDF
            </button>
          </div>
          <div className="small" style={{ marginTop: 8 }}>
            Row {rows.length ? current + 1 : 0} / {rows.length}
          </div>
        </div>

        {/* CONTROLS BELOW */}
        <div className="card controls">
          <div>
            <div className="label">
              Upload Excel (.xlsx / .xls) — expects columns:
              <b> Name</b>, <b>Course</b>, <b>Date</b>
            </div>
            <input
              className="input"
              type="file"
              accept=".xlsx,.xls"
              onChange={onExcel}
            />
          </div>

          <div>
            <div className="label">Upload Certificate Template Image (PNG/JPG)</div>
            <input
              className="input"
              type="file"
              accept="image/*"
              onChange={onTemplateImg}
            />
          </div>

          <div className="hr"></div>

          {/* Toggle guides */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <input
              id="guides"
              type="checkbox"
              checked={showGuides}
              onChange={(e) => setShowGuides(e.target.checked)}
            />
            <label htmlFor="guides" className="small">
              Show field guides
            </label>
          </div>

          <div className="hr"></div>

          {/* NAME BOX CONTROLS */}
          <Section title="Name box">
            <BoxControls
              value={boxes.name}
              onChange={(k, v) => setBox("name", k, v)}
            />
            <AlignControls
              value={boxes.name.align}
              onChange={(a) => setAlign("name", a)}
            />
          </Section>

          {/* COURSE BOX CONTROLS */}
          <Section title="Course box">
            <BoxControls
              value={boxes.course}
              onChange={(k, v) => setBox("course", k, v)}
            />
            <AlignControls
              value={boxes.course.align}
              onChange={(a) => setAlign("course", a)}
            />
          </Section>

          {/* DATE BOX CONTROLS */}
          <Section title="Date box">
            <BoxControls
              value={boxes.date}
              onChange={(k, v) => setBox("date", k, v)}
            />
            <AlignControls
              value={boxes.date.align}
              onChange={(a) => setAlign("date", a)}
            />
          </Section>

          <div className="hr"></div>

          {/* Actions */}
          <div style={{ display: "grid", gap: 8 }}>
            <button
              className="button primary"
              onClick={generateAll}
              disabled={loading || !rows.length}
            >
              {loading
                ? "Generating…"
                : `Generate Certificates (${rows.length || 0}) → ZIP`}
            </button>
            <div className="small">
              Tip: Leave font size empty for auto-fit, or set an exact px size (it will scale with the preview).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Small UI helpers ---------- */
function Section({ title, children }) {
  return (
    <div style={{ border: "1px solid #e6eefb", borderRadius: 12, padding: 10 }}>
      <div className="label" style={{ marginBottom: 6 }}>
        {title}
      </div>
      <div style={{ display: "grid", gap: 8 }}>{children}</div>
    </div>
  );
}

function BoxControls({ value, onChange }) {
  return (
    <div className="row-5">
      <div>
        <div className="label">X</div>
        <input
          className="input"
          type="number"
          value={value.x}
          onChange={(e) => onChange("x", e.target.value)}
        />
      </div>
      <div>
        <div className="label">Y</div>
        <input
          className="input"
          type="number"
          value={value.y}
          onChange={(e) => onChange("y", e.target.value)}
        />
      </div>
      <div>
        <div className="label">Width</div>
        <input
          className="input"
          type="number"
          value={value.w}
          onChange={(e) => onChange("w", e.target.value)}
        />
      </div>
      <div>
        <div className="label">Height</div>
        <input
          className="input"
          type="number"
          value={value.h}
          onChange={(e) => onChange("h", e.target.value)}
        />
      </div>
      <div>
        <div className="label">Font size (px)</div>
        <input
          className="input"
          type="number"
          placeholder="Auto"
          value={value.fontSize ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            onChange("fontSize", v === "" ? undefined : v);
          }}
        />
        <div className="small">Empty = auto-fit</div>
      </div>
    </div>
  );
}

function AlignControls({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <div className="label">Align</div>
      <select
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="left">left</option>
        <option value="center">center</option>
        <option value="right">right</option>
      </select>
    </div>
  );
}

/* ---------- PDF rendering ---------- */
async function renderPDF(node) {
  // Capture the responsive output; scale=2 for sharpness
  const canvas = await html2canvas(node, { scale: 2, useCORS: true });
  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  const img = new Image();
  img.src = imgData;
  await img.decode();
  const ratio = Math.min(pageW / img.width, pageH / img.height);
  const w = img.width * ratio;
  const h = img.height * ratio;
  const x = (pageW - w) / 2;
  const y = (pageH - h) / 2;

  pdf.addImage(imgData, "PNG", x, y, w, h);
  return pdf.output("blob");
}

function triggerSave(blob, filename) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

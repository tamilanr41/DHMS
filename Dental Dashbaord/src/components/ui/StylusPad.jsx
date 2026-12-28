import { useEffect, useRef, useState } from 'react';
import { PenTool, Eraser, Trash2 } from 'lucide-react';

const INK_COLORS = [
  { key: 'navy', value: '#0f172a', label: 'Black Ink' },
  { key: 'blue', value: '#1d4ed8', label: 'Doctor Blue' },
  { key: 'red', value: '#dc2626', label: 'Alert Red' },
];

const PEN_SIZES = [
  { key: 'thin', value: 1.8, label: 'Fine' },
  { key: 'med', value: 3, label: 'Medium' },
  { key: 'thick', value: 5, label: 'Bold' },
];

/**
 * HTML5 Pointer-based Stylus / Handwriting / Signature Pad
 * Works smoothly with Stylus Pen (Apple Pencil / S-Pen / Wacom), Touch, and Mouse.
 */
export function StylusPad({ value = '', onChange, title = 'Stylus Rx / Doctor Signature Pad' }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const lastRef = useRef({ x: 0, y: 0 });
  const [inkColor, setInkColor] = useState('#1d4ed8');
  const [penSize, setPenSize] = useState(2.6);
  const [eraser, setEraser] = useState(false);
  const [hasInk, setHasInk] = useState(Boolean(value));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setHasInk(true);
      };
      img.src = value;
    }
  }, [value]);

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture?.(e.pointerId);
    drawingRef.current = true;
    lastRef.current = getPos(e);
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (eraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = penSize * 4.5;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = inkColor;
      const pressure = e.pressure && e.pressure > 0 ? e.pressure : 0.6;
      ctx.lineWidth = Math.max(1.2, penSize * (0.7 + pressure * 0.8));
    }

    ctx.beginPath();
    ctx.moveTo(lastRef.current.x, lastRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    ctx.restore();

    lastRef.current = pos;
    setHasInk(true);
  };

  const commitStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && onChange) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const clearPad = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    onChange?.('');
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-blue-200 bg-blue-50/45 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-blue-900">
          <PenTool className="h-3.5 w-3.5 text-blue-600" />
          {title}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          {INK_COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              title={c.label}
              onClick={() => {
                setEraser(false);
                setInkColor(c.value);
              }}
              className={`h-5 w-5 rounded-full border-2 transition cursor-pointer ${
                !eraser && inkColor === c.value ? 'scale-110 border-blue-600 ring-2 ring-blue-200' : 'border-white shadow-sm'
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}

          <div className="mx-1 h-4 w-px bg-blue-200" />

          {PEN_SIZES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                setEraser(false);
                setPenSize(s.value);
              }}
              className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                !eraser && penSize === s.value
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-blue-50'
              }`}
            >
              {s.label}
            </button>
          ))}

          <button
            type="button"
            title="Eraser"
            onClick={() => setEraser((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
              eraser
                ? 'bg-amber-500 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-amber-50'
            }`}
          >
            <Eraser className="h-3 w-3" /> Erase
          </button>

          <button
            type="button"
            title="Clear Pad"
            onClick={clearPad}
            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" /> Clear
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-blue-200 bg-white shadow-inner">
        <canvas
          ref={canvasRef}
          width={760}
          height={200}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={commitStroke}
          onPointerCancel={commitStroke}
          onPointerLeave={commitStroke}
          style={{ touchAction: 'none' }}
          className="h-[150px] w-full cursor-crosshair bg-[linear-gradient(to_bottom,transparent_95%,#e2e8f0_96%)] bg-[length:100%_28px]"
        />
        {!hasInk && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-medium text-slate-400">
            Write handwritten Rx notes or doctor signature with stylus / touch / mouse
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { PDFDocumentLoadingTask } from 'pdfjs-dist';

interface PdfSlipCanvasViewerProps {
  pdfBytes: Uint8Array;
  blobUrl: string;
  title: string;
}

export const PdfSlipCanvasViewer: React.FC<PdfSlipCanvasViewerProps> = ({
  pdfBytes,
  blobUrl,
  title,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [rendering, setRendering] = useState(true);
  const [pageCount, setPageCount] = useState(0);
  const [fallbackToIframe, setFallbackToIframe] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;
    const container = containerRef.current;

    const renderPdf = async () => {
      if (!container) return;
      setRendering(true);
      setFallbackToIframe(false);
      setPageCount(0);
      container.replaceChildren();

      try {
        const [pdfjsLib, workerMod] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ]);
        if (cancelled) return;
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

        // Clone buffer so pdf.js worker transfer cannot detach caller's copy
        const dataCopy = pdfBytes.slice();
        loadingTask = pdfjsLib.getDocument({ data: dataCopy });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setPageCount(pdfDoc.numPages);
        const containerWidth = Math.max(280, Math.min(container.clientWidth || 680, 900));
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          const unscaledViewport = page.getViewport({ scale: 1 });
          const cssScale = (containerWidth - 16) / unscaledViewport.width;
          const renderViewport = page.getViewport({ scale: cssScale * dpr });

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(renderViewport.width);
          canvas.height = Math.floor(renderViewport.height);
          canvas.style.width = `${Math.floor(unscaledViewport.width * cssScale)}px`;
          canvas.style.height = `${Math.floor(unscaledViewport.height * cssScale)}px`;
          canvas.className = 'block mx-auto bg-white shadow-sm rounded border border-slate-200 max-w-full h-auto';
          canvas.setAttribute('aria-label', `${title} — Page ${pageNum}`);

          container.appendChild(canvas);

          await page.render({
            canvas,
            viewport: renderViewport,
          }).promise;
        }
      } catch {
        if (!cancelled) {
          setFallbackToIframe(true);
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    };

    renderPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => undefined);
      }
    };
  }, [pdfBytes, title]);

  if (fallbackToIframe) {
    return (
      <iframe
        src={blobUrl}
        title={title}
        className="w-full h-[460px] sm:h-[580px] bg-white"
      />
    );
  }

  return (
    <div className="relative bg-slate-100 p-2 sm:p-3 min-h-[260px] max-h-[640px] overflow-y-auto">
      {rendering && (
        <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0D5C2F]" />
          <span>Rendering slip preview…</span>
        </div>
      )}
      <div ref={containerRef} className="space-y-3" />
      {!rendering && pageCount > 1 && (
        <p className="mt-2 text-center text-[11px] text-slate-500">
          Showing {pageCount} pages
        </p>
      )}
    </div>
  );
};

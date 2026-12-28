import React, { useEffect, useRef, useState } from 'react';

interface PrintPayload {
  html: string;
  css: string;
  title: string;
}

const PRINT_BASE_STYLE = `
html, body {
  margin: 0 !important;
  padding: 0 !important;
  background: #ffffff !important;
  overflow: visible !important;
  height: auto !important;
  min-height: 0 !important;
}
#print-root { display: block; }
`;

/**
 * Hidden renderer used by the desktop shell. It waits for the main process to
 * send the document, renders it with the theme CSS, waits for fonts and images,
 * then reports back so the main process can call webContents.printToPDF().
 */
export const PrintView: React.FC = () => {
  const [payload, setPayload] = useState<PrintPayload | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    const api = window.markflow;
    if (!api) return;
    const unsubscribe = api.onPrintPayload((incoming) => {
      completedRef.current = false;
      setPayload(incoming);
    });
    api.printViewReady();
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!payload) return;
    document.title = payload.title || 'Document';
    let cancelled = false;

    const nextFrame = () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });

    const waitForImages = async () => {
      const images = Array.from(document.querySelectorAll<HTMLImageElement>('#print-root img'));
      await Promise.all(
        images.map((image) => {
          if (image.complete) return Promise.resolve();
          return new Promise<void>((resolve) => {
            const done = () => resolve();
            image.addEventListener('load', done, { once: true });
            image.addEventListener('error', done, { once: true });
            window.setTimeout(done, 5000);
          });
        })
      );
    };

    (async () => {
      try {
        await nextFrame();
        await waitForImages();
        if (document.fonts?.ready) await document.fonts.ready;
        await nextFrame();
        if (cancelled || completedRef.current) return;
        completedRef.current = true;
        window.markflow?.printRendered(true);
      } catch (error) {
        if (cancelled) return;
        window.markflow?.printRendered(false, error instanceof Error ? error.message : String(error));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [payload]);

  if (!payload) {
    return (
      <>
        <style>{PRINT_BASE_STYLE}</style>
        <div id="print-root" />
      </>
    );
  }

  return (
    <>
      <style>{PRINT_BASE_STYLE}</style>
      <style>{payload.css}</style>
      <div id="print-root" className="markdown-preview" dangerouslySetInnerHTML={{ __html: payload.html }} />
    </>
  );
};

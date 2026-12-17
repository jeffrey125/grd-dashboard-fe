import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, Stack } from '@mui/material';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export default function Preview({ blob, close }: { blob: Blob; close: () => void }) {
  const [url, setUrl] = useState('');
  const [page, setPage] = useState(1),
    [total, setTotal] = useState(1),
    [zoom, setZoom] = useState(1);
  const printFrame = useRef<HTMLIFrameElement>(null);
  const [canPrint, setCanPrint] = useState(false);
  useEffect(() => {
    const value = URL.createObjectURL(blob);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [blob]);
  return (
    <Dialog open fullScreen onClose={close} aria-labelledby="label-preview-title">
      <DialogTitle id="label-preview-title">Print preview</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Alert severity="info">
            Avery 5163 · US Letter · Portrait · Actual size (100%). Turn off Fit to page.
          </Alert>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button onClick={close}>Back to placement</Button>
            <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span>
              Sheet {page} of {total}
            </span>
            <Button disabled={page >= total} onClick={() => setPage(page + 1)}>
              Next
            </Button>
            <Button disabled={zoom <= 0.5} onClick={() => setZoom(zoom - 0.25)}>
              Zoom out
            </Button>
            <Button disabled={zoom >= 2} onClick={() => setZoom(zoom + 0.25)}>
              Zoom in
            </Button>
            <Button component="a" href={url} download="grd-sample-labels.pdf">
              Download PDF
            </Button>
            <Button
              variant="contained"
              disabled={!url}
              onClick={() => {
                if (canPrint && printFrame.current?.contentWindow) {
                  try {
                    printFrame.current.contentWindow.print();
                    return;
                  } catch {
                    /* Use the browser PDF viewer. */
                  }
                }
                window.open(url, '_blank', 'noopener,noreferrer');
              }}
            >
              Print
            </Button>
          </Stack>
          {url && (
            <>
              <iframe
                title="Printable PDF"
                ref={printFrame}
                src={url}
                onLoad={() => setCanPrint(true)}
                style={{
                  position: 'absolute',
                  width: 1,
                  height: 1,
                  opacity: 0,
                  pointerEvents: 'none',
                }}
                tabIndex={-1}
              />
              <Box
                sx={{
                  overflow: 'auto',
                  p: 2,
                  bgcolor: 'background.default',
                  '& .react-pdf__Document': { width: 'fit-content', mx: 'auto', boxShadow: 2 },
                }}
              >
                <Document
                  file={url}
                  onLoadSuccess={({ numPages }) => setTotal(numPages)}
                  error={
                    <Alert severity="error">
                      Preview could not load. Download the PDF to review it.
                    </Alert>
                  }
                >
                  <Page
                    pageNumber={page}
                    width={Math.min(window.innerWidth - 70, 740) * zoom}
                    renderTextLayer={false}
                    renderAnnotationLayer={false}
                  />
                </Document>
              </Box>
            </>
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

import { PageHeader } from '@components/layout/page-header';
import { useSession } from '@features/auth';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useBlocker } from '@tanstack/react-router';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { renderPdf } from './api';
import { assign, copies, type Entry, entryKey, makeBatch, sequential, updateRows } from './batch';
import { Lookup } from './lookup';
import { Sheet } from './sheet';

const Preview = lazy(() => import('./preview'));
type Choice = { title: string; text: string; actions: { label: string; run: () => void }[] };

function Quantity({ value, save }: { value: number; save: (quantity: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  return (
    <TextField
      label="Quantity"
      type="number"
      size="small"
      sx={{ width: 95 }}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== String(value)) {
          save(Number(draft));
          setDraft(String(value));
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.target.blur();
      }}
    />
  );
}

export function SampleLabelsPage() {
  const { session } = useSession();
  const [store] = useState(makeBatch);
  const state = useStore(store);
  const { rows, custom, start } = state;
  const all = copies(rows);
  const slots = custom ? state.slots : sequential(rows, start);
  const sheets = custom ? state.sheets : Math.max(1, Math.ceil((all.length + start - 1) / 10));
  const [viewPage, setPage] = useState(0);
  const page = Math.min(viewPage, sheets - 1);
  const [moving, setMoving] = useState<string>();
  const active =
    all.find((c) => c.key === moving)?.key ?? all.find((c) => slots[c.key] === undefined)?.key;
  const [notice, setNotice] = useState('');
  const [choice, setChoice] = useState<Choice>();
  const [blob, setBlob] = useState<Blob>();
  const [edit, setEdit] = useState<Entry>();
  const blocker = useBlocker({
    shouldBlockFn: () => rows.length > 0,
    enableBeforeUnload: rows.length > 0,
    withResolver: true,
  });
  useEffect(() => {
    if (!rows.length) return;
    function beforeSignOut(event: Event) {
      if (!window.confirm('Discard your label batch and sign out?')) event.preventDefault();
    }
    window.addEventListener('grd-before-sign-out', beforeSignOut);
    return () => window.removeEventListener('grd-before-sign-out', beforeSignOut);
  }, [rows.length]);
  const pdf = useMutation({
    mutationFn: (compact: boolean) => renderPdf(session.client, rows, slots, sheets, compact),
    onSuccess: setBlob,
  });
  const confirm = (title: string, text: string, label: string, run: () => void) =>
    setChoice({ title, text, actions: [{ label, run }] });
  function update(next: Entry[]) {
    try {
      updateRows(store, next);
      setNotice('');
      setMoving(undefined);
      pdf.reset();
    } catch (error) {
      setNotice((error as Error).message);
    }
  }
  function add(incoming: Entry[]) {
    const merged = rows.map((row) => ({ ...row }));
    let duplicates = 0;
    for (const row of incoming) {
      const match = merged.find((r) => entryKey(r) === entryKey(row));
      if (match) {
        duplicates++;
        match.quantity += row.quantity;
      } else merged.push(row);
    }
    if (incoming.some((r) => !Number.isInteger(r.quantity) || r.quantity < 1)) {
      setNotice('Copies must be positive whole numbers.');
      return;
    }
    if (duplicates)
      confirm(
        'Merge duplicate entries?',
        'Add the selected copies to the existing batch entries?',
        'Merge copies',
        () => update(merged),
      );
    else update(merged);
  }
  function toggle() {
    if (custom)
      confirm(
        'Replace custom placements?',
        'Automatic placement will arrange every copy from the starting slot.',
        'Use automatic',
        () => {
          store.setState({ custom: false, undo: [] });
          setMoving(undefined);
          setPage(0);
        },
      );
    else {
      store.setState({ slots, sheets, custom: true, undo: [] });
      setMoving(undefined);
    }
  }
  function preview() {
    const occupied = new Set(Object.values(slots).map((n) => Math.floor(n / 10)));
    if (occupied.size < sheets)
      setChoice({
        title: 'Keep empty sheets?',
        text: `${sheets - occupied.size} empty sheet(s) in this layout.`,
        actions: [
          { label: 'Remove empty sheets', run: () => pdf.mutate(true) },
          { label: 'Keep empty sheets', run: () => pdf.mutate(false) },
        ],
      });
    else pdf.mutate(false);
  }
  return (
    <Stack spacing={2}>
      <PageHeader title="Sample Labels" description="Prepare Avery 5163 sample labels." />
      {notice && (
        <Alert severity="warning" onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}
      {pdf.isError && <Alert severity="error">{pdf.error.message}</Alert>}
      <Box
        component="fieldset"
        disabled={pdf.isPending}
        sx={{
          border: 0,
          p: 0,
          m: 0,
          minWidth: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(300px,0.88fr) minmax(340px,1.12fr)' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Stack spacing={2}>
          <Lookup add={add} />
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={2}>
              <Typography variant="h6">Print batch</Typography>
              <Typography>
                {all.length} labels · {sheets} {sheets === 1 ? 'sheet' : 'sheets'}
              </Typography>
              {rows.map((row) => (
                <Box key={entryKey(row)} sx={{ borderBottom: 1, borderColor: 'divider', pb: 1 }}>
                  <Typography>
                    {row.ingredient} · #{row.sampleNumber}
                  </Typography>
                  <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                  >
                    <Quantity
                      key={row.quantity}
                      value={row.quantity}
                      save={(quantity) =>
                        update(rows.map((r) => (r === row ? { ...r, quantity } : r)))
                      }
                    />
                    <Button onClick={() => setEdit({ ...row })}>Edit label</Button>
                    <Button onClick={() => update(rows.filter((r) => r !== row))}>Remove</Button>
                  </Stack>
                </Box>
              ))}
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Typography>Placement</Typography>
                {['Automatic', 'Custom'].map((mode, i) => (
                  <Button
                    key={mode}
                    variant={custom === !!i ? 'contained' : 'outlined'}
                    aria-pressed={custom === !!i}
                    onClick={() => {
                      if (custom !== !!i) toggle();
                    }}
                  >
                    {mode}
                  </Button>
                ))}
              </Stack>
              {!custom ? (
                <TextField
                  select
                  label="Starting slot"
                  value={start}
                  onChange={(e) => store.setState({ start: Number(e.target.value) })}
                >
                  {Array.from({ length: 10 }, (_, index) => index).map((i) => (
                    <MenuItem key={i + 1} value={i + 1}>
                      {i + 1}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <Button
                  onClick={() => {
                    store.setState({ slots: {}, undo: [...state.undo, state.slots] });
                    setMoving(undefined);
                    setPage(0);
                  }}
                >
                  Reset placements
                </Button>
              )}
              <Stack direction="row" spacing={1}>
                <Button
                  variant="contained"
                  disabled={
                    !all.length || Object.keys(slots).length !== all.length || pdf.isPending
                  }
                  onClick={preview}
                >
                  {pdf.isPending ? 'Preparing PDF…' : 'Preview PDF'}
                </Button>
                <Button
                  disabled={!rows.length}
                  onClick={() =>
                    confirm(
                      'Clear batch?',
                      'All samples and placements will be discarded.',
                      'Clear batch',
                      () => {
                        store.setState(store.getInitialState());
                        setMoving(undefined);
                        setPage(0);
                        setNotice('');
                        pdf.reset();
                      },
                    )
                  }
                >
                  Clear batch
                </Button>
              </Stack>
            </Stack>
          </Paper>
        </Stack>
        <Sheet
          {...{ rows, slots, sheets, page, setPage, custom, active }}
          choose={(slot, key) => {
            if (key) setMoving(key === moving ? undefined : key);
            else if (active) {
              assign(store, active, slot);
              setMoving(undefined);
            }
          }}
          addSheet={() => {
            store.setState({ sheets: sheets + 1 });
            setPage(sheets);
          }}
          undo={
            state.undo.length
              ? () => {
                  store.setState({ slots: state.undo.at(-1) ?? {}, undo: state.undo.slice(0, -1) });
                  setMoving(undefined);
                }
              : undefined
          }
        />
      </Box>
      <Dialog
        aria-labelledby="batch-choice-title"
        open={!!choice}
        onClose={() => setChoice(undefined)}
      >
        <DialogTitle id="batch-choice-title">{choice?.title}</DialogTitle>
        <DialogContent>{choice?.text}</DialogContent>
        <DialogActions>
          <Button onClick={() => setChoice(undefined)}>Cancel</Button>
          {choice?.actions.map((a) => (
            <Button
              key={a.label}
              onClick={() => {
                setChoice(undefined);
                a.run();
              }}
            >
              {a.label}
            </Button>
          ))}
        </DialogActions>
      </Dialog>
      <Dialog aria-labelledby="edit-label-title" open={!!edit} onClose={() => setEdit(undefined)}>
        <DialogTitle id="edit-label-title">Edit label text</DialogTitle>
        {edit && (
          <>
            <DialogContent>
              <TextField
                autoFocus
                fullWidth
                label="Ingredient on label"
                value={edit.ingredient}
                helperText={`Airtable name: ${edit.original}`}
                onChange={(e) => setEdit({ ...edit, ingredient: e.target.value })}
              />
              <Button onClick={() => setEdit({ ...edit, ingredient: edit.original })}>
                Restore original
              </Button>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setEdit(undefined)}>Cancel</Button>
              <Button
                disabled={!edit.ingredient.trim() || edit.ingredient.trim().length > 1024}
                onClick={() => {
                  update(
                    rows.map((r) =>
                      entryKey(r) === entryKey(edit)
                        ? { ...edit, ingredient: edit.ingredient.trim() }
                        : r,
                    ),
                  );
                  setEdit(undefined);
                }}
              >
                Save label
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      <Dialog
        aria-labelledby="discard-label-title"
        open={blocker.status === 'blocked'}
        onClose={() => blocker.reset?.()}
      >
        <DialogTitle id="discard-label-title">Discard your label batch?</DialogTitle>
        <DialogContent>Leaving discards {all.length} labels and their placements.</DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => blocker.reset?.()}>
            Stay on page
          </Button>
          <Button onClick={() => blocker.proceed?.()}>Discard and leave</Button>
        </DialogActions>
      </Dialog>
      {blob && (
        <Suspense fallback={<Typography>Loading PDF viewer…</Typography>}>
          <Preview blob={blob} close={() => setBlob(undefined)} />
        </Suspense>
      )}
    </Stack>
  );
}

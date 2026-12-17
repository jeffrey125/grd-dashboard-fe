import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { copies, type Entry, type Slots } from './batch';

export function Sheet({
  rows,
  slots,
  sheets,
  page,
  setPage,
  custom,
  active,
  choose,
  addSheet,
  undo,
}: {
  rows: Entry[];
  slots: Slots;
  sheets: number;
  page: number;
  setPage: (n: number) => void;
  custom: boolean;
  active?: string;
  choose: (pos: number, key?: string) => void;
  addSheet: () => void;
  undo?: () => void;
}) {
  const all = copies(rows),
    current = all.find((c) => c.key === active);
  const bySlot = new Map(all.map((c) => [slots[c.key], c]));
  return (
    <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}>
      <Stack spacing={2}>
        <Typography variant="h6">{custom ? 'Custom placement' : 'Sheet preview'}</Typography>
        <Typography color="text.secondary">
          Avery 5163 · US Letter · Sheet {page + 1} of {sheets}
        </Typography>
        {custom && (
          <Typography role="status">
            {Object.keys(slots).length} of {all.length} placed ·{' '}
            {all.length - Object.keys(slots).length} remaining.{' '}
            {current
              ? `Place ${current.row.ingredient} · #${current.row.sampleNumber} · copy ${current.copy} of ${current.row.quantity}. Select an empty slot.`
              : 'Select a placed label to move it.'}
          </Typography>
        )}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
            gap: 0.5,
            p: 1,
            bgcolor: 'background.default',
          }}
        >
          {Array.from({ length: 10 }, (_, index) => index).map((i) => {
            const pos = page * 10 + i,
              copy = bySlot.get(pos);
            return (
              <Button
                key={pos}
                aria-label={`Slot ${i + 1}, ${copy ? copy.row.ingredient : 'empty'}`}
                aria-pressed={!!copy && copy.key === active}
                disabled={!custom || (!copy && !active)}
                onClick={() => choose(pos, copy?.key)}
                sx={{
                  position: 'relative',
                  aspectRatio: '2/1',
                  p: 1,
                  textTransform: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  border: '1px dashed',
                  borderColor: copy?.key === active && active ? 'primary.main' : 'divider',
                  bgcolor: 'background.paper',
                  '&.Mui-disabled': { color: 'text.primary' },
                  overflow: 'hidden',
                }}
              >
                <Box
                  component="span"
                  sx={{
                    position: 'absolute',
                    left: 4,
                    top: 1,
                    fontSize: 10,
                    color: 'text.secondary',
                  }}
                >
                  {i + 1}
                </Box>
                {copy ? (
                  <>
                    <Box
                      component="img"
                      alt=""
                      src="/brand/grd-logo.svg"
                      sx={{ width: '29%', maxHeight: '34%', objectFit: 'contain' }}
                    />
                    <Typography variant="caption" noWrap sx={{ maxWidth: '100%' }}>
                      {copy.row.ingredient}
                    </Typography>
                    <Typography variant="caption">GRD SAMPLE# {copy.row.sampleNumber}</Typography>
                  </>
                ) : custom ? (
                  '＋'
                ) : (
                  ''
                )}
              </Button>
            );
          })}
        </Box>
        {sheets > 1 && (
          <Stack direction="row" spacing={1} sx={{ overflowX: 'auto' }}>
            {Array.from({ length: sheets }, (_, index) => index).map((n) => (
              <Button
                key={n}
                aria-label={`Show sheet ${n + 1}`}
                aria-pressed={page === n}
                variant={page === n ? 'outlined' : 'text'}
                onClick={() => setPage(n)}
                sx={{ flexDirection: 'column', minWidth: 46 }}
              >
                <Box
                  aria-hidden
                  sx={{ display: 'grid', gridTemplateColumns: 'repeat(2,8px)', gap: '1px' }}
                >
                  {Array.from({ length: 10 }, (_, index) => index).map((i) => (
                    <Box
                      key={i + 1}
                      sx={{
                        height: 4,
                        bgcolor: bySlot.has(n * 10 + i) ? 'primary.main' : 'divider',
                      }}
                    />
                  ))}
                </Box>
                {n + 1}
              </Button>
            ))}
          </Stack>
        )}
        {custom && (
          <Stack direction="row">
            <Button disabled={!undo} onClick={undo}>
              Undo placement
            </Button>
            <Button onClick={addSheet} disabled={sheets >= 1000}>
              Add sheet
            </Button>
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

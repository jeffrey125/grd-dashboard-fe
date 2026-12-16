import { useSession } from '@features/auth';
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { lookup } from './api';
import type { Entry } from './batch';

export function Lookup({ add }: { add: (rows: Entry[]) => void }) {
  const { session } = useSession();
  const form = useForm<{ number: string }>();
  const [selected, setSelected] = useState<Record<string, number>>({});
  const result = useMutation({
    mutationFn: (value: string) => lookup(session.client, value),
    retry: false,
  });
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Typography variant="h6">Find sample</Typography>
        <Stack
          component="form"
          direction="row"
          spacing={1}
          onSubmit={form.handleSubmit(({ number }) => {
            setSelected({});
            result.mutate(number.trim());
          })}
        >
          <TextField
            size="small"
            label="Sample number"
            fullWidth
            {...form.register('number', {
              required: true,
              pattern: /^\d+$/,
              validate: (v) => Number.isSafeInteger(+v) && +v > 0,
            })}
            error={!!form.formState.errors.number}
            helperText={form.formState.errors.number ? 'Enter a positive whole number.' : undefined}
          />
          <Button type="submit" disabled={result.isPending}>
            Search
          </Button>
        </Stack>
        {result.isError && <Alert severity="error">{result.error.message}</Alert>}
        {result.data && (
          <>
            <Typography>Sample #{result.data.sampleNumber}</Typography>
            {!result.data.ingredients.length && (
              <Alert severity="info">This sample has no printable ingredients.</Alert>
            )}
            {result.data.ingredients.map((item) => (
              <Stack
                key={item.id}
                direction="row"
                sx={{ alignItems: 'center', justifyContent: 'space-between' }}
              >
                <FormControlLabel
                  label={item.name}
                  control={
                    <Checkbox
                      checked={item.id in selected}
                      onChange={(_, checked) => {
                        const next = { ...selected };
                        if (checked) next[item.id] = 1;
                        else delete next[item.id];
                        setSelected(next);
                      }}
                    />
                  }
                />
                {item.id in selected && (
                  <TextField
                    size="small"
                    type="number"
                    label="Copies"
                    sx={{ width: 92 }}
                    value={selected[item.id] || ''}
                    onChange={(e) =>
                      setSelected({ ...selected, [item.id]: Number(e.target.value) })
                    }
                  />
                )}
              </Stack>
            ))}
            <Button
              variant="contained"
              disabled={Object.keys(selected).length === 0}
              onClick={() => {
                if (!result.data) return;
                add(
                  result.data.ingredients
                    .filter((i) => i.id in selected)
                    .map((i) => ({
                      sampleNumber: result.data.sampleNumber,
                      ingredientId: i.id,
                      ingredient: i.name,
                      original: i.name,
                      quantity: selected[i.id] ?? 0,
                    })),
                );
              }}
            >
              Add to batch
            </Button>
          </>
        )}
      </Stack>
    </Paper>
  );
}

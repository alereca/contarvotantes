import { useId, useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { copy } from '../copy';
import {
  readHandTotals,
  type HandTotals,
  type SchoolMesa,
  type SchoolReport,
} from '../domain/school';

interface HandTotalsDialogProps {
  /** The mesa to correct; none adds one. */
  mesa?: SchoolMesa;
  onClose: () => void;
  onSave: (mesa: string, report: SchoolReport) => void;
  onRemove: (mesa: string) => void;
}

export default function HandTotalsDialog({
  mesa,
  onClose,
  onSave,
  onRemove,
}: HandTotalsDialogProps) {
  const heading = useId();
  const description = useId();
  const [totals, setTotals] = useState<HandTotals>({
    mesa: mesa?.mesa ?? '',
    voted: mesa ? String(mesa.report.voted) : '',
    electors: mesa ? String(mesa.report.electors) : '',
  });
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = readHandTotals(totals, Date.now());
    if ('error' in result) setError(result.error);
    else onSave(result.mesa, result.report);
  };

  return (
    <Dialog
      className="no-print"
      open
      fullWidth
      maxWidth="xs"
      PaperProps={{
        component: 'form',
        onSubmit: submit,
        noValidate: true,
        elevation: 0,
        variant: 'outlined',
      }}
      onClose={onClose}
      aria-labelledby={heading}
      aria-describedby={description}
    >
      <DialogTitle id={heading} sx={{ overflowWrap: 'anywhere' }}>
        {mesa ? copy.mesa(mesa.mesa) : copy.school.type}
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <DialogContentText id={description}>
            {copy.school.typeHint}
          </DialogContentText>
          {(
            [
              ['mesa', copy.mesaField],
              ['voted', copy.school.votedField],
              ['electors', copy.electors],
            ] as const
          )
            .filter(([field]) => !mesa || field !== 'mesa')
            .map(([field, label], index) => (
              <TextField
                key={field}
                label={label}
                autoFocus={index === 0}
                value={totals[field]}
                inputProps={{ inputMode: 'numeric' }}
                onChange={(event) => {
                  setTotals({ ...totals, [field]: event.target.value });
                  setError(null);
                }}
              />
            ))}
          {error && <Alert severity="warning">{error}</Alert>}
          {mesa && (
            <Button
              color="error"
              onClick={() => onRemove(mesa.mesa)}
              sx={{ alignSelf: 'flex-start' }}
            >
              {copy.school.removeMesa}
            </Button>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.cancel}</Button>
        <Button type="submit" variant="contained">
          {copy.save}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

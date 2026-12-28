import { useId, useState, type FormEvent } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControlLabel,
  FormHelperText,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { copy } from '../copy';
import { getConfig, type Tally, type TallyConfig } from '../domain/tally';
import ConfirmDialog from './ConfirmDialog';

interface SettingsDialogProps {
  tally: Tally;
  onSave: (config: Partial<TallyConfig>) => Promise<string | null>;
  onClose: () => void;
  onNewDay: () => Promise<void>;
  multipleMesas: boolean;
  onOpenMesas: () => void;
  onDeleteMesa: () => void;
  wakeLock: {
    enabled: boolean;
    supported: boolean;
    setPreference: (enabled: boolean) => void;
  };
  schoolBoard: {
    enabled: boolean;
    setPreference: (enabled: boolean) => void;
  };
}

export default function SettingsDialog({
  tally,
  onSave,
  onClose,
  onNewDay,
  multipleMesas,
  onOpenMesas,
  onDeleteMesa,
  wakeLock,
  schoolBoard,
}: SettingsDialogProps) {
  const [initialConfig] = useState(() => getConfig(tally));
  const [config, setConfig] = useState(initialConfig);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const heading = useId();
  const description = useId();
  const wakeLockHint = useId();
  const schoolHint = useId();

  const set = (field: keyof TallyConfig, value: string) => {
    setConfig((current) => ({ ...current, [field]: value }));
    setError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const changes: Partial<TallyConfig> = {};
    for (const field of ['mesa', 'electors', 'perPage'] as const) {
      if (config[field] !== initialConfig[field])
        changes[field] = config[field];
    }
    setSaving(true);
    setError(await onSave(changes));
    setSaving(false);
  };

  return (
    <>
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
        sx={{
          '& .MuiDialog-container': {
            alignItems: { xs: 'flex-end', sm: 'center' },
          },
          '& .MuiDialog-paper': {
            m: { xs: 0, sm: 4 },
            width: { xs: '100%', sm: 'calc(100% - 64px)' },
            maxWidth: { xs: 'none', sm: 444 },
            maxHeight: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
            borderBottomLeftRadius: { xs: 0, sm: 1 },
            borderBottomRightRadius: { xs: 0, sm: 1 },
            pb: 'env(safe-area-inset-bottom)',
          },
        }}
      >
        <DialogTitle id={heading}>{copy.settings}</DialogTitle>
        <DialogContent dividers>
          <DialogContentText id={description} sx={{ mb: 2 }}>
            {copy.settingsHint}
          </DialogContentText>
          <Stack spacing={2}>
            <TextField
              label={copy.mesaField}
              value={config.mesa}
              inputProps={{ inputMode: 'numeric' }}
              onChange={(event) => set('mesa', event.target.value)}
            />
            <TextField
              label={copy.electors}
              value={config.electors}
              inputProps={{ inputMode: 'numeric' }}
              onChange={(event) => set('electors', event.target.value)}
            />
            <TextField
              label={copy.perPage}
              value={config.perPage}
              inputProps={{ inputMode: 'numeric' }}
              onChange={(event) => set('perPage', event.target.value)}
            />
            {error && <Alert severity="warning">{error}</Alert>}
          </Stack>
          <Divider sx={{ my: 2 }} />
          <Typography variant="h3" component="h3" sx={{ mb: 1 }}>
            {copy.mesas.title}
          </Typography>
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={1}>
            <Button type="button" variant="outlined" onClick={onOpenMesas}>
              {multipleMesas ? copy.mesas.manage : copy.mesas.add}
            </Button>
            {multipleMesas && (
              <Button type="button" color="error" onClick={onDeleteMesa}>
                {copy.mesas.deleteActive}
              </Button>
            )}
          </Stack>
          <Divider sx={{ my: 2 }} />
          <Box>
            <FormControlLabel
              label={copy.wakeLock}
              control={
                <Switch
                  checked={wakeLock.supported && wakeLock.enabled}
                  disabled={!wakeLock.supported}
                  onChange={(_, enabled) => wakeLock.setPreference(enabled)}
                  inputProps={{
                    role: 'switch',
                    'aria-describedby': wakeLockHint,
                  }}
                />
              }
            />
            <FormHelperText id={wakeLockHint}>
              {wakeLock.supported
                ? copy.wakeLockHint
                : copy.wakeLockUnsupported}
            </FormHelperText>
          </Box>
          <Box sx={{ mt: 1 }}>
            <FormControlLabel
              label={copy.school.toggle}
              control={
                <Switch
                  checked={schoolBoard.enabled}
                  onChange={(_, enabled) => schoolBoard.setPreference(enabled)}
                  inputProps={{
                    role: 'switch',
                    'aria-describedby': schoolHint,
                  }}
                />
              }
            />
            <FormHelperText id={schoolHint}>
              {copy.school.toggleHint}
            </FormHelperText>
          </Box>
          <Divider sx={{ my: 2 }} />
          <Box>
            <Typography variant="body2" color="text.secondary">
              {copy.newDayHint}
            </Typography>
            <Button
              type="button"
              variant="outlined"
              color="error"
              onClick={() => setConfirming(true)}
              sx={{ mt: 1 }}
            >
              {copy.newDay}
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{copy.cancel}</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {copy.save}
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        title={copy.newDay}
        message={copy.newDayConfirm(tally.entries.length)}
        confirmLabel={copy.reset}
        onConfirm={() => {
          setConfirming(false);
          void onNewDay();
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

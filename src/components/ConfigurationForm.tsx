import { useState } from 'react';
import { TextField, Button, Box } from '@mui/material';
import ConfirmDialog from './ConfirmDialog';

interface ConfigurationFormProps {
  voted: number;
  /** Returns why the total was rejected, or null once it is saved. */
  onSave: (electors: string) => string | null;
  onNewDay: () => void;
  onBack: () => void;
}

const ConfigurationForm: React.FC<ConfigurationFormProps> = ({
  voted,
  onSave,
  onNewDay,
  onBack,
}) => {
  const [electors, setElectors] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (electors.trim()) setError(onSave(electors));
  };

  return (
    <form onSubmit={handleSubmit}>
      <Box sx={{ display: 'block', alignItems: 'center', gap: 2, p: 2 }}>
        <TextField
          name="total"
          label="Ingrese numero de electores"
          placeholder="350"
          value={electors}
          onChange={(event) => {
            setElectors(event.target.value);
            setError(null);
          }}
          error={error !== null}
          helperText={error}
        />
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 2,
          }}
        >
          <Button type="button" onClick={onBack} color="error">
            Volver
          </Button>
          <Button type="submit">Guardar</Button>
        </Box>
        <Button
          type="button"
          variant="outlined"
          color="error"
          onClick={() => setConfirming(true)}
          sx={{ mt: 4 }}
        >
          Nueva jornada
        </Button>
      </Box>
      <ConfirmDialog
        open={confirming}
        title="Empezar una nueva jornada"
        message={`Se ${voted === 1 ? 'borrará el votante registrado' : `borrarán los ${voted} votantes registrados`}. El total de electores se mantiene. No se puede deshacer.`}
        confirmLabel="Borrar y empezar"
        onConfirm={onNewDay}
        onCancel={() => setConfirming(false)}
      />
    </form>
  );
};

export default ConfigurationForm;

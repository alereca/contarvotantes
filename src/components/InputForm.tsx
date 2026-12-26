import { useState } from 'react';
import TextField from '@mui/material/TextField';
import Box from '@mui/material/Box';
import Send from '@mui/icons-material/Send';
import { IconButton } from '@mui/material';

interface InputFormProps {
  /** Returns why the number was rejected, or null once it is recorded. */
  onAdd: (orden: string) => string | null;
}

const InputForm: React.FC<InputFormProps> = ({ onAdd }) => {
  const [orden, setOrden] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!orden.trim()) return;
    const rejection = onAdd(orden);
    setError(rejection);
    if (rejection === null) setOrden('');
  };

  return (
    <form onSubmit={handleSubmit}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2 }}>
        <TextField
          name="id"
          label="Ingrese número de orden"
          value={orden}
          onChange={(event) => {
            setOrden(event.target.value);
            setError(null);
          }}
          error={error !== null}
          helperText={error}
          sx={{ flexGrow: 1 }}
        />
        <IconButton type="submit" sx={{ ml: 1 }}>
          <Send />
        </IconButton>
      </Box>
    </form>
  );
};

export default InputForm;

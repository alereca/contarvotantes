import { useState } from 'react';
import { Box, Button, TextField, Typography } from '@mui/material';
import ConfirmDialog from './ConfirmDialog';

interface RecoveryScreenProps {
  raw: string;
  onStartOver: () => void;
}

const RecoveryScreen: React.FC<RecoveryScreenProps> = ({
  raw,
  onStartOver,
}) => {
  const [confirming, setConfirming] = useState(false);

  return (
    <Box p={2}>
      <Typography variant="h6" component="h1" gutterBottom>
        No se pudieron leer los datos guardados
      </Typography>
      <Typography gutterBottom>
        No se borró nada. Copiá el texto de abajo si querés conservarlo antes de
        empezar de nuevo.
      </Typography>
      <TextField
        value={raw}
        label="Datos guardados"
        multiline
        fullWidth
        maxRows={10}
        InputProps={{ readOnly: true }}
        sx={{ my: 2 }}
      />
      <Button
        variant="contained"
        color="error"
        onClick={() => setConfirming(true)}
      >
        Empezar de nuevo
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Empezar de nuevo"
        message="Se borrarán los datos guardados en este dispositivo. No se puede deshacer."
        confirmLabel="Borrar y empezar"
        onConfirm={onStartOver}
        onCancel={() => setConfirming(false)}
      />
    </Box>
  );
};

export default RecoveryScreen;

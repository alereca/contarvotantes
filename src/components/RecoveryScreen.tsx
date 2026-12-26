import { useState, type ReactNode } from 'react';
import { Button, Container, Paper, TextField, Typography } from '@mui/material';
import { copy } from '../copy';
import ConfirmDialog from './ConfirmDialog';

interface RecoveryScreenProps {
  raw: string;
  onStartOver: () => void;
  updateBanner: ReactNode;
}

const RecoveryScreen: React.FC<RecoveryScreenProps> = ({
  raw,
  onStartOver,
  updateBanner,
}) => {
  const [confirming, setConfirming] = useState(false);

  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 2, md: 4 } }}>
      {updateBanner}
      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h2" component="h2" gutterBottom>
          {copy.recovery.title}
        </Typography>
        <Typography gutterBottom>{copy.recovery.hint}</Typography>
        <TextField
          value={raw}
          label={copy.recovery.data}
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
          {copy.recovery.startOver}
        </Button>
        <ConfirmDialog
          open={confirming}
          title={copy.recovery.startOver}
          message={copy.recovery.confirm}
          confirmLabel={copy.reset}
          onConfirm={onStartOver}
          onCancel={() => setConfirming(false)}
        />
      </Paper>
    </Container>
  );
};

export default RecoveryScreen;

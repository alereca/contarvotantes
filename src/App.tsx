// src/components/App.tsx
import React, { useState } from 'react';

import InputForm from './components/InputForm';
import TotalCount from './components/Total';
import IdList from './components/List';
import { Alert, AppBar, Box, Button, Toolbar, Typography } from '@mui/material';
import SettingsIcon from '@mui/icons-material/Settings';
import ConfigurationForm from './components/ConfigurationForm';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import RecoveryScreen from './components/RecoveryScreen';
import {
  addEntry,
  removeEntry,
  setElectors,
  startNewDay,
} from './domain/tally';
import { useTally } from './useTally';

const App: React.FC = () => {
  const { stored, update, startOver } = useTally();
  const [showConfig, setShowConfig] = useState<boolean>(false);

  if (stored.status === 'unreadable') {
    return <RecoveryScreen raw={stored.raw} onStartOver={startOver} />;
  }
  const { tally, saved } = stored;
  const ids = tally.entries.map((entry) => entry.orden);

  const handleAdd = (orden: string) =>
    update((current) => addEntry(current, orden, Date.now()));

  const handleDeleteId = (id: number) => {
    update((current) => removeEntry(current, id));
  };

  const handleOpenConfig = () => {
    setShowConfig(true);
  };

  const handleMainPage = () => {
    setShowConfig(false);
  };

  const handleSaveElectors = (electors: string) => {
    const rejection = update((current) => setElectors(current, electors));
    if (rejection === null) setShowConfig(false);
    return rejection;
  };

  const handleNewDay = () => {
    update(startNewDay);
    setShowConfig(false);
  };

  return (
    <Box>
      <AppBar position="static">
        <Toolbar>
          <Box
            sx={{ flexGrow: 1, display: 'flex', alignItems: 'center' }}
            onClick={handleMainPage}
          >
            <Button color="inherit">
              <HowToVoteIcon />
            </Button>
            <Typography variant="h6" component="div">
              contarvotantes
            </Typography>
          </Box>
          <Button color="inherit" onClick={handleOpenConfig}>
            <SettingsIcon />
          </Button>
        </Toolbar>
      </AppBar>
      {!saved && (
        <Alert severity="warning">
          No se pudo guardar en este dispositivo. Si cerrás la página se pueden
          perder los últimos cambios.
        </Alert>
      )}
      {showConfig ? (
        <ConfigurationForm
          voted={ids.length}
          onSave={handleSaveElectors}
          onNewDay={handleNewDay}
          onBack={handleMainPage}
        />
      ) : (
        <Box>
          <InputForm onAdd={handleAdd} />
          <Box ml={2} mb={1}>
            <TotalCount tally={tally} />
          </Box>
          <Box display="flex" justifyContent="center" alignItems="center">
            <IdList
              ids={ids}
              ordersPerPage={tally.perPage}
              onDeleteId={handleDeleteId}
            />
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default App;

import React from "react";
import { EmptyState, Text, hubspot } from "@hubspot/ui-extensions";

hubspot.extend(() => <CpqCard />);

// Phase 0: leere Karte. Sie beweist nur, dass Upload, Installation und
// Platzierung als Tab am Deal funktionieren.
const CpqCard = () => (
  <EmptyState title="Angebot konfigurieren" layout="vertical">
    <Text>Die Karte ist angebunden. Der Konfigurator folgt.</Text>
  </EmptyState>
);

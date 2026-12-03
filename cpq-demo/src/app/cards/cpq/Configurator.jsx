// Oberfläche des Konfigurators. Nur Bausteine von HubSpot, kein eigenes CSS.
// Die Karte rechnet nicht selbst: Sie zeigt an, was calculate() liefert.

import React, { useEffect, useReducer, useState } from "react";
import {
  Accordion,
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  Flex,
  Heading,
  Link,
  List,
  LoadingSpinner,
  ProgressBar,
  StepIndicator,
  StepperInput,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  Text,
  TextArea,
  Tile,
  ToggleGroup,
} from "@hubspot/ui-extensions";

import { PRODUCTS, EDITIONS, MODULES, MAINTENANCE, GROUP_LABELS } from "./catalog.js";
import { RULES } from "./rules.js";
import { calculate, bundleOffer } from "./pricing.js";
import { STEPS, initialState, previewCreated, reducer } from "./state.js";
import { euro, percent, plural } from "./format.js";

const TAG_VARIANT = { info: "info", ok: "success", warning: "warning", muted: "default" };
const findLine = (result, key) =>
  [...result.lines.once, ...result.lines.monthly].find((line) => line.key === key);

/* ---------- Bausteine, die mehrere Schritte nutzen ---------- */

const Section = ({ title, hint, children }) => (
  <Flex direction="column" gap="small">
    {title ? <Text format={{ fontWeight: "bold" }}>{title}</Text> : null}
    {hint ? <Text variant="microcopy">{hint}</Text> : null}
    {children}
  </Flex>
);

// Drei Kennzahlen als kompakte Kacheln in einer Zeile mit drei gleich breiten
// Spalten. Beschriftung und Zusatz bleiben kurz, sonst brechen sie um und
// die Kacheln werden ungleich hoch. Statistics und AutoGrid stellen in der mittleren Spalte nur zwei
// nebeneinander.
const Stat = ({ id, label, value, note }) => (
  <Box flex={1}>
    <Tile compact>
      <Flex direction="column" gap="flush">
        <Text variant="microcopy">{label}</Text>
        <Heading testId={`stat-${id}`}>{value}</Heading>
        <Text variant="microcopy" testId={`stat-${id}-note`}>{note}</Text>
      </Flex>
    </Tile>
  </Box>
);

const Stats = ({ result }) => {
  const { totals, config } = result;
  return (
    <Flex direction="row" gap="small" align="stretch">
      <Stat
        id="once"
        label="Einmalig"
        value={euro(totals.onceNet)}
        note={totals.discountAmount > 0 ? `${euro(totals.discountAmount)} Rabatt` : "Geräte, Service"}
      />
      <Stat
        id="monthly"
        label="Pro Monat"
        value={euro(totals.monthly, 2)}
        note={`für ${config.termMonths} Monate`}
      />
      <Stat
        id="contract"
        label="Vertragswert"
        value={euro(totals.contractValue)}
        note={totals.savings > 0 ? `${euro(totals.savings)} gespart` : "Listenpreis"}
      />
    </Flex>
  );
};

// Der Titel trägt den Anreiz, rechts steht der Stand. Beide bleiben kurz,
// damit sie nicht gegeneinander umbrechen.
const TierProgress = ({ label, count, tiers, next, rate, one, many }) => {
  const top = tiers[tiers.length - 1].from;
  return (
    <Flex direction="column" gap="extra-small">
      <ProgressBar
        title={
          next
            ? `Noch ${plural(next.missing, one, many)} bis ${percent(next.rate)} Mengenrabatt`
            : "Höchste Staffel erreicht"
        }
        aria-label={label}
        variant="success"
        value={Math.min(count, top)}
        maxValue={top}
        valueDescription={`${count} von ${top}`}
      />
      <Text variant="microcopy">
        {label}: {rate ? `aktuell ${percent(rate)}` : "noch kein Mengenrabatt"}
      </Text>
    </Flex>
  );
};

const RulesLog = ({ result, open, onToggle }) => {
  const rules = result.appliedRules;
  if (rules.length === 0) return null;
  return (
    <Accordion
      title={`Warum dieser Preis? ${plural(rules.length, "Regel", "Regeln")} angewendet`}
      size="sm"
      open={open}
      onClick={onToggle}
    >
      <Flex direction="column" gap="extra-small">
        {rules.map((rule) => (
          <Flex key={rule.id} direction="row" gap="small" align="start">
            <Tag variant={TAG_VARIANT[rule.level]}>{rule.type}</Tag>
            <Box flex={1}>
              <Text>{rule.text}</Text>
            </Box>
          </Flex>
        ))}
      </Flex>
    </Accordion>
  );
};

const Positions = ({ result }) => {
  const { lines, totals, config } = result;
  const rows = (items, suffix) => {
    const out = [];
    let group = null;
    for (const line of items) {
      if (line.group !== group) {
        group = line.group;
        out.push(
          <TableRow key={`group-${line.billing}-${group}`}>
            <TableCell colSpan={4}>
              <Text inline format={{ fontWeight: "demibold" }}>
                {GROUP_LABELS[group]} · {suffix}
              </Text>
            </TableCell>
          </TableRow>,
        );
      }
      out.push(
        <TableRow key={line.key}>
          <TableCell>
            <Text inline>{line.name}</Text>
            {line.note ? <Tag variant="info">{line.note}</Tag> : null}
          </TableCell>
          <TableCell align="right">{line.quantity}</TableCell>
          <TableCell align="right">
            <Text inline>{euro(line.unitPrice)}</Text>
            {line.unitPrice < line.listPrice ? (
              <Tag variant="success">−{percent(line.discountRate)}</Tag>
            ) : null}
          </TableCell>
          <TableCell align="right">{euro(line.total)}</TableCell>
        </TableRow>,
      );
    }
    return out;
  };
  const totalRow = (key, label, value) => (
    <TableRow key={key}>
      <TableCell colSpan={3}>
        <Text inline format={{ fontWeight: "bold" }}>{label}</Text>
      </TableCell>
      <TableCell align="right">
        <Text inline format={{ fontWeight: "bold" }}>{value}</Text>
      </TableCell>
    </TableRow>
  );
  return (
    <Table bordered density="condensed">
      <TableHead>
        <TableRow>
          <TableHeader>Position</TableHeader>
          <TableHeader align="right">Menge</TableHeader>
          <TableHeader align="right">Einzelpreis</TableHeader>
          <TableHeader align="right">Summe</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows(lines.once, "einmalig")}
        {totals.discountAmount > 0 ? (
          <TableRow key="discount">
            <TableCell colSpan={3}>Rabatt {config.discountPercent} % auf Einmalpreise</TableCell>
            <TableCell align="right">−{euro(totals.discountAmount)}</TableCell>
          </TableRow>
        ) : null}
        {totalRow("total-once", "Summe einmalig", euro(totals.onceNet))}
        {rows(lines.monthly, "pro Monat")}
        {totalRow("total-monthly", "Summe pro Monat", euro(totals.monthly, 2))}
      </TableBody>
    </Table>
  );
};

/* ---------- Schritt 1: Hardware ---------- */

// Mengen stehen in einer Tabelle: Name und Beschreibung bekommen die Breite,
// das Mengenfeld bleibt schmal. Als Beschriftung des Felds dient die Spalte.
// Feste Breiten in Pixeln für die drei rechten Spalten, keine Angabe für die
// Position. Im Browser geprüft (Build 5). Nicht ändern, ohne nachzusehen:
// Mit width="min" an der Mengenspalte oder width="max" an der Position
// drückt die Tabelle das Mengenfeld zusammen und die Zahl verschwindet.
const COL = { price: 110, quantity: 130, total: 110 };

// Zahl und Einheit bleiben zusammen: „11 kW“ bricht nicht um.
const keepUnits = (name) => name.replace(/(\d) kW/g, "$1\u00a0kW");

const QuantityTable = ({ children }) => (
  <Table density="condensed">
    <TableHead>
      <TableRow>
        <TableHeader>Position</TableHeader>
        <TableHeader align="right" width={COL.price}>Stückpreis</TableHeader>
        <TableHeader width={COL.quantity}>Menge</TableHeader>
        <TableHeader align="right" width={COL.total}>Summe</TableHeader>
      </TableRow>
    </TableHead>
    <TableBody>{children}</TableBody>
  </Table>
);

const QuantityRow = ({ productKey, value, max, result, dispatch, lockedReason }) => {
  const product = PRODUCTS[productKey];
  const line = findLine(result, productKey);
  return (
    <TableRow>
      <TableCell>
        <Flex direction="column" gap="flush">
          <Text format={{ fontWeight: "demibold" }}>{keepUnits(product.name)}</Text>
          <Text variant="microcopy">{lockedReason ?? product.description}</Text>
          {lockedReason ? <Tag variant="default">Gesperrt</Tag> : null}
        </Flex>
      </TableCell>
      <TableCell align="right" width={COL.price}>
        <Flex direction="column" gap="flush" align="end">
          <Text>{euro(line ? line.unitPrice : product.price)}</Text>
          {line && line.unitPrice < line.listPrice ? (
            <Tag variant="success">−{percent(line.discountRate)}</Tag>
          ) : null}
        </Flex>
      </TableCell>
      <TableCell width={COL.quantity}>
        <StepperInput
          name={`quantity-${productKey}`}
          label=""
          min={0}
          max={max}
          value={value}
          readOnly={Boolean(lockedReason)}
          maxValueReachedTooltip={`Höchstens ${max}`}
          onChange={(next) => dispatch({ type: "setQuantity", key: productKey, value: next })}
        />
      </TableCell>
      <TableCell align="right" width={COL.total}>
        <Text inline format={{ fontWeight: "demibold" }}>{line ? euro(line.total) : "–"}</Text>
      </TableCell>
    </TableRow>
  );
};

const ControllerRow = ({ reasons }) => (
  <TableRow>
    <TableCell>
      <Flex direction="column" gap="flush">
        <Text format={{ fontWeight: "demibold" }}>{PRODUCTS.controller.name}</Text>
        <Text variant="microcopy">{PRODUCTS.controller.description}</Text>
        <Tag variant="info">Automatisch ergänzt</Tag>
        <Text variant="microcopy">{reasons.join(" · ")}</Text>
      </Flex>
    </TableCell>
    <TableCell align="right" width={COL.price}>{euro(PRODUCTS.controller.price)}</TableCell>
    <TableCell width={COL.quantity}>1</TableCell>
    <TableCell align="right" width={COL.total}>
      <Text inline format={{ fontWeight: "demibold" }}>{euro(PRODUCTS.controller.price)}</Text>
    </TableCell>
  </TableRow>
);

const StepHardware = ({ result, dispatch }) => {
  const { config, counts, effective, locks, rates, progress, controllerReasons } = result;
  const q = config.quantities;
  const max = RULES.maxQuantity;
  const row = (key) => (
    <QuantityRow key={key} productKey={key} value={q[key]} max={max[key]} result={result} dispatch={dispatch} />
  );
  return (
    <Flex direction="column" gap="large">
      <Section
        title="Ladepunkte"
        hint="Lege fest, wie viele Ladepunkte der Standort bekommt. Pflichtteile ergänzt die Karte selbst."
      >
        <QuantityTable>
          {row("ac11")}
          {row("ac22")}
          {row("dc50")}
          {row("dc150")}
        </QuantityTable>
        <TierProgress
          label="Mengenstaffel Wallboxen"
          count={counts.wallboxes}
          tiers={RULES.wallboxTiers}
          next={progress.wallbox}
          rate={rates.wallbox}
          one="Wallbox"
          many="Wallboxen"
        />
      </Section>
      <Section title="Zubehör">
        <QuantityTable>
          <QuantityRow
            productKey="stand"
            value={q.stand}
            max={counts.wallboxes}
            result={result}
            dispatch={dispatch}
            lockedReason={locks.standAvailable ? null : "Erst wählbar, wenn eine Wallbox im Angebot ist."}
          />
          {effective.controller ? <ControllerRow reasons={controllerReasons} /> : null}
        </QuantityTable>
        {counts.fastChargers > 0 ? (
          <Alert title="Schnelllader verändern das Angebot" variant="info">
            Installation und Wartung Premium sind jetzt Pflicht. Solar-Überschussladen ist nicht mehr wählbar.
          </Alert>
        ) : null}
      </Section>
    </Flex>
  );
};

/* ---------- Schritt 2: Software ---------- */

const perPointMonth = (price) => `${euro(price)} je Ladepunkt und Monat`;

const ModuleRow = ({ moduleKey, checked, locked, lockedReason, fix, dispatch }) => {
  const product = PRODUCTS[MODULES[moduleKey]];
  return (
    <Flex direction="column" gap="extra-small">
      <Checkbox
        name={`module-${moduleKey}`}
        checked={checked}
        readOnly={locked}
        description={`${product.description} · ${perPointMonth(product.price)}`}
        onChange={(next) => dispatch({ type: "setModule", key: moduleKey, checked: next })}
      >
        {product.name}
      </Checkbox>
      {locked ? (
        <Flex direction="row" gap="small" align="center" wrap>
          <Tag variant="default">Gesperrt</Tag>
          <Text variant="microcopy">{lockedReason}</Text>
          {fix}
        </Flex>
      ) : null}
    </Flex>
  );
};

const StepSoftware = ({ result, dispatch }) => {
  const { config, counts, effective, locks, rates, progress } = result;
  return (
    <Flex direction="column" gap="large">
      <Section>
        <ToggleGroup
          toggleType="radioButtonList"
          name="edition"
          label={`Edition für alle ${plural(counts.chargePoints, "Ladepunkt", "Ladepunkte")}`}
          value={config.edition}
          options={Object.entries(EDITIONS).map(([value, key]) => ({
            value,
            label: `${PRODUCTS[key].name} · ${perPointMonth(PRODUCTS[key].price)}`,
            description: PRODUCTS[key].description,
          }))}
          onChange={(value) => dispatch({ type: "setEdition", value })}
        />
        <TierProgress
          label="Mengenstaffel Software"
          count={counts.chargePoints}
          tiers={RULES.softwareTiers}
          next={progress.software}
          rate={rates.software}
          one="Ladepunkt"
          many="Ladepunkte"
        />
      </Section>
      <Section title="Zusatzmodule">
        <ModuleRow
          moduleKey="public"
          checked={effective.modulePublic}
          locked={locks.modulePublic}
          lockedReason="Braucht die Edition Betrieb oder Flotte."
          dispatch={dispatch}
          fix={
            <Button size="xs" variant="secondary" onClick={() => dispatch({ type: "fixEdition" })}>
              Auf Betrieb wechseln
            </Button>
          }
        />
        <ModuleRow
          moduleKey="pv"
          checked={effective.modulePv}
          locked={locks.modulePv}
          lockedReason="Mit Schnellladern nicht kombinierbar."
          dispatch={dispatch}
        />
      </Section>
    </Flex>
  );
};

/* ---------- Schritt 3: Service ---------- */

const StepService = ({ result, dispatch }) => {
  const { config, effective, locks } = result;
  const offer = bundleOffer(config);
  return (
    <Flex direction="column" gap="large">
      <Section title="Einrichtung">
        <Flex direction="column" gap="extra-small">
          <Checkbox
            name="installation"
            checked={effective.installation}
            readOnly={locks.installationForced}
            description={`Montage, Anschluss und Abnahme aller Ladepunkte · ${euro(PRODUCTS.installAc.price)} je Wallbox, ${euro(PRODUCTS.installDc.price)} je Schnelllader`}
            onChange={(checked) => dispatch({ type: "setInstallation", checked })}
          >
            Installation und Inbetriebnahme
          </Checkbox>
          {locks.installationForced ? (
            <Flex direction="row" gap="small" align="center" wrap>
              <Tag variant="info">Pflicht</Tag>
              <Text variant="microcopy">Schnelllader dürfen nur mit Installation verkauft werden.</Text>
            </Flex>
          ) : null}
        </Flex>
        <Checkbox
          name="training"
          checked={config.training}
          description={`${PRODUCTS.training.description} · ${euro(PRODUCTS.training.price)} einmalig`}
          onChange={(checked) => dispatch({ type: "setTraining", checked })}
        >
          {PRODUCTS.training.name}
        </Checkbox>
      </Section>
      <Section>
        <ToggleGroup
          toggleType="radioButtonList"
          name="maintenance"
          label="Wartung"
          value={effective.maintenance}
          options={Object.entries(MAINTENANCE).map(([value, key]) => {
            const locked = locks.maintenanceForced && value !== effective.maintenance;
            const product = key ? PRODUCTS[key] : null;
            const description = product ? product.description : "Störungen werden nach Aufwand berechnet";
            return {
              value,
              label: product ? `${product.name} · ${perPointMonth(product.price)}` : "Keine Wartung",
              description: locked
                ? `${description} · Gesperrt: Bei Schnellladern ist Wartung Premium Pflicht.`
                : description,
              readOnly: locked,
            };
          })}
          onChange={(value) => dispatch({ type: "setMaintenance", value })}
        />
        {offer ? (
          <Alert title="Empfehlung: Rundum-Paket" variant="tip">
            <Flex direction="column" gap="small" align="start">
              <Text>
                Mit Installation und Wartung Premium gibt es {percent(offer.rate)} auf alle laufenden Preise. Der
                Mehrpreis beträgt dann {euro(offer.monthlyDelta, 2)} pro Monat statt{" "}
                {euro(offer.monthlyDeltaWithoutBundle, 2)}
                {offer.onceDelta > 0 ? `, dazu einmalig ${euro(offer.onceDelta)} für die Installation` : ""}.
              </Text>
              <Button size="sm" variant="secondary" onClick={() => dispatch({ type: "takeBundle" })}>
                Paket übernehmen
              </Button>
            </Flex>
          </Alert>
        ) : null}
        {effective.bundle ? (
          <Alert title="Rundum-Paket aktiv" variant="success">
            Software ab Betrieb, Installation und Wartung Premium: {percent(RULES.bundle.rate)} auf alle laufenden
            Preise.
          </Alert>
        ) : null}
      </Section>
    </Flex>
  );
};

/* ---------- Schritt 4: Konditionen ---------- */

const StepTerms = ({ result, dispatch }) => {
  const { config, totals, approval } = result;
  const { freeLimit, max, minReasonLength } = RULES.discount;
  const level =
    config.discountPercent === 0
      ? ["default", "Kein Rabatt"]
      : approval.needed
        ? ["warning", "Freigabe nötig"]
        : ["success", "Innerhalb der Grenze"];
  return (
    <Flex direction="column" gap="large">
      <Section>
        <ToggleGroup
          toggleType="radioButtonList"
          name="term"
          label="Laufzeit (Nachlass gilt für Software und Wartung)"
          inline
          value={String(config.termMonths)}
          options={Object.entries(RULES.terms).map(([months, rate]) => ({
            value: months,
            label: `${months} Monate`,
            description: rate ? `${percent(rate)} Nachlass` : "Listenpreis",
          }))}
          onChange={(value) => dispatch({ type: "setTerm", value })}
        />
      </Section>
      <Section
        title="Rabatt auf Einmalpreise"
        hint={`Bis ${freeLimit} % darfst du selbst vergeben. Darüber entscheidet die Vertriebsleitung.`}
      >
        <Flex direction="row" gap="small" align="center">
          <StepperInput
            name="discount"
            label=""
            min={0}
            max={max}
            value={config.discountPercent}
            maxValueReachedTooltip={`Höchstens ${max} %`}
            onChange={(value) => dispatch({ type: "setDiscount", value })}
          />
          <Text>%</Text>
          <Tag variant={level[0]}>{level[1]}</Tag>
          {totals.discountAmount > 0 ? <Text>entspricht {euro(totals.discountAmount)}</Text> : null}
        </Flex>
        {approval.needed ? (
          <>
            <Alert title={`${config.discountPercent} % liegen über deiner Grenze von ${freeLimit} %`} variant="warning">
              Das Angebot entsteht als Entwurf und geht erst nach der Freigabe an den Kunden. Die Vertriebsleitung
              bekommt eine Aufgabe mit deiner Begründung.
            </Alert>
            <TextArea
              name="discount-reason"
              label="Begründung für die Vertriebsleitung"
              placeholder="Zum Beispiel: Wettbewerbsangebot liegt vor, Rahmenvertrag über drei Standorte in Aussicht."
              required
              rows={3}
              value={config.discountReason}
              error={!approval.reasonOk && config.discountReason.length > 0}
              validationMessage={
                !approval.reasonOk && config.discountReason.length > 0
                  ? `Mindestens ${minReasonLength} Zeichen.`
                  : undefined
              }
              onInput={(value) => dispatch({ type: "setReason", value })}
              onChange={(value) => dispatch({ type: "setReason", value })}
            />
          </>
        ) : null}
      </Section>
      <Section title="Positionen">
        <Positions result={result} />
      </Section>
    </Flex>
  );
};

/* ---------- Ergebnis ---------- */

const STATUS = {
  ready: {
    title: "Angebot ist erstellt",
    variant: "success",
    tag: "Versandbereit",
    text: "Das Angebot ist veröffentlicht.",
  },
  draft: {
    title: "Angebot liegt als Entwurf am Deal",
    variant: "warning",
    tag: "Entwurf",
    text: "Veröffentlichen kannst du es in HubSpot am Angebot selbst.",
  },
  waiting: {
    title: "Angebot wartet auf Freigabe",
    variant: "warning",
    tag: "Wartet auf Freigabe",
    text: "Der Entwurf liegt am Deal. Veröffentlicht wird er erst nach der Freigabe.",
  },
  none: {
    title: "Positionen und Betrag stehen am Deal, das Angebot fehlt",
    variant: "warning",
    tag: "Ohne Angebot",
    text: "HubSpot hat das Angebot nicht angenommen. Der Grund steht unter Hinweise.",
  },
};

const APPROVED = {
  ...STATUS.ready,
  title: "Angebot ist freigegeben",
  tag: "Freigegeben",
  text: "Die Vertriebsleitung hat den Rabatt freigegeben. Das Angebot ist veröffentlicht.",
};

const ResultView = ({ result, created, busy, onApprove }) => {
  const status = created.approved && created.status === "ready" ? APPROVED : STATUS[created.status] ?? STATUS.draft;
  const warnings = created.warnings ?? [];
  return (
    <Flex direction="column" gap="large">
      {created.preview ? (
        <Alert title="Vorschau: Am Deal ist nichts angelegt" variant="info">
          Die Karte hat keine Verbindung zu HubSpot. Sie zeigt, was beim Erstellen entstehen würde.
        </Alert>
      ) : null}
      <Alert title={status.title} variant={status.variant}>
        <Flex direction="column" gap="small" align="start">
          <Text>{status.text}</Text>
          <Tag variant={status.variant}>{status.tag}</Tag>
          {created.quoteLink ? (
            <Link href={created.quoteLink}>Angebot öffnen</Link>
          ) : created.status === "ready" ? (
            <Text variant="microcopy">Der Link steht am Angebot in der rechten Spalte. Nach dem Neuladen der Seite auch hier.</Text>
          ) : null}
        </Flex>
      </Alert>
      {created.status === "waiting" ? (
        <Alert title="Nur in der Demo" variant="info">
          <Flex direction="column" gap="small" align="start">
            <Text>
              Spiele die Vertriebsleitung und gib den Rabatt frei. Im echten Betrieb sieht diesen Knopf nur, wer
              freigeben darf.
            </Text>
            <Button size="sm" variant="secondary" disabled={busy === "approve"} onClick={onApprove}>
              {busy === "approve" ? "Wird freigegeben …" : "Als Vertriebsleitung freigeben"}
            </Button>
          </Flex>
        </Alert>
      ) : null}
      {warnings.length > 0 ? (
        <Alert title="Hinweise" variant="warning">
          <List variant="unordered-styled">
            {warnings.map((warning) => (
              <Text key={warning}>{warning}</Text>
            ))}
          </List>
        </Alert>
      ) : null}
      <Section title={created.preview ? "Das legt die Karte am Deal an" : "Das hat die Karte am Deal angelegt"}>
        <List variant="unordered-styled">
          <Text>{created.lineItems} Positionen als Line Items, verknüpft mit der Produktbibliothek</Text>
          <Text>
            Deal-Betrag {euro(created.amount)} (Vertragswert über {created.termMonths} Monate)
          </Text>
          {created.status === "none" ? null : (
            <Text>
              Angebot „{created.title}“ {created.status === "ready" ? "mit Link zum Versenden" : "als Entwurf"}
            </Text>
          )}
          {created.taskSubject ? (
            <Text>
              Aufgabe „{created.taskSubject}“ für die Vertriebsleitung{created.approved ? " (erledigt)" : ""}
            </Text>
          ) : null}
          <Text>Konfiguration am Deal gespeichert, damit du sie später ändern kannst</Text>
        </List>
      </Section>
      <Section title="Positionen">
        <Positions result={result} />
      </Section>
    </Flex>
  );
};

const missingText = (setup) => {
  const parts = [];
  const fields = setup.missingProperties ?? (setup.propertyReady ? [] : ["CPQ-Konfiguration"]);
  if (fields.length === 1) parts.push(`das Deal-Feld „${fields[0]}“`);
  if (fields.length > 1) parts.push(`die Deal-Felder ${fields.map((f) => `„${f}“`).join(" und ")}`);
  const products = setup.productsExpected - setup.productsFound;
  if (products > 0) parts.push(`${products} von ${setup.productsExpected} Demo-Produkten`);
  return parts.join(" und ");
};

/* ---------- Karte ---------- */

const STEP_VIEWS = [StepHardware, StepSoftware, StepService, StepTerms];

// backend: { load(), setup(), create(config) }, jeweils mit der Antwort der
// Function. Ohne backend arbeitet die Karte als Vorschau und schreibt nichts.
export const Configurator = ({ backend = null, onChanged = null }) => {
  // Mit Verbindung beginnt die Karte im Ladezustand, damit die Vorbelegung
  // nicht kurz aufblitzt, bevor das Gespeicherte da ist.
  const [state, dispatch] = useReducer(reducer, backend, (connected) => ({
    ...initialState(),
    loading: Boolean(connected),
  }));
  // null = folgt dem Schritt: im letzten Schritt offen, sonst zu.
  const [rulesOpen, setRulesOpen] = useState(null);

  useEffect(() => {
    if (!backend) return undefined;
    let alive = true;
    backend.load().then(
      (body) => alive && dispatch({ type: "loaded", ...body }),
      (error) => alive && dispatch({ type: "failed", error: error?.message }),
    );
    return () => {
      alive = false;
    };
  }, [backend]);

  const { config, step, created, setup, loading, busy, error } = state;
  const result = calculate(config);
  const lastStep = step === STEPS.length - 1;
  const StepView = STEP_VIEWS[step];
  const rulesAreOpen = rulesOpen ?? (lastStep || Boolean(created));
  const setupMissing = Boolean(setup) && !setup.complete;
  const blocker = result.blockers.find(
    (item) => item.id === "no_charge_points" || lastStep,
  );
  const hint = blocker ? blocker.text : lastStep && setupMissing ? "Erst die Demo einrichten." : "";

  const runSetup = async () => {
    dispatch({ type: "busy", what: "setup" });
    try {
      const body = await backend.setup();
      dispatch({ type: "setupDone", setup: body.setup });
    } catch (failure) {
      dispatch({ type: "failed", error: failure?.message });
    }
  };

  const approve = async () => {
    if (!backend) {
      dispatch({ type: "created", created: { ...created, status: "ready", approved: true } });
      return;
    }
    dispatch({ type: "busy", what: "approve" });
    try {
      const body = await backend.approve();
      dispatch({ type: "created", created: body.created });
      if (onChanged) onChanged();
    } catch (failure) {
      dispatch({ type: "failed", error: failure?.message });
    }
  };

  const create = async () => {
    setRulesOpen(null);
    if (!result.canCreate) return;
    if (!backend) {
      dispatch({ type: "created", created: previewCreated(result) });
      return;
    }
    dispatch({ type: "busy", what: "create" });
    try {
      const body = await backend.create(config);
      dispatch({ type: "created", created: body.created });
      if (onChanged) onChanged();
    } catch (failure) {
      dispatch({ type: "failed", error: failure?.message });
    }
  };

  const go = (action) => {
    setRulesOpen(null);
    dispatch(action);
  };

  if (loading) return <LoadingSpinner label="Konfiguration wird geladen" showLabel />;

  return (
    <Flex direction="column" gap="medium">
      {error ? (
        <Alert title="Das hat nicht geklappt" variant="error">
          {error}
        </Alert>
      ) : null}
      {setupMissing ? (
        <Alert title="Die Demo ist in diesem Account noch nicht eingerichtet" variant="warning">
          <Flex direction="column" gap="small" align="start">
            <Text>Es fehlt noch: {missingText(setup)}. Ein Klick legt es an. Alle Daten sind erfunden.</Text>
            <Button size="sm" disabled={busy === "setup"} onClick={runSetup}>
              {busy === "setup" ? "Wird eingerichtet …" : "Demo einrichten"}
            </Button>
          </Flex>
        </Alert>
      ) : null}
      <Flex direction="row" justify="between" align="center" gap="small">
        <Box flex={1}>
          <Text variant="microcopy">Beispielkatalog · alle Daten erfunden · Preise netto</Text>
        </Box>
        <Button variant="secondary" onClick={() => go({ type: "reset" })}>
          Zurücksetzen
        </Button>
      </Flex>
      <StepIndicator
        stepNames={STEPS}
        currentStep={created ? STEPS.length : step}
        circleSize="sm"
        onClick={(index) => go({ type: "goto", step: index })}
      />
      <Stats result={result} />
      <Divider />
      {created ? (
        <ResultView result={result} created={created} busy={busy} onApprove={approve} />
      ) : (
        <StepView result={result} dispatch={dispatch} />
      )}
      <RulesLog result={result} open={rulesAreOpen} onToggle={() => setRulesOpen(!rulesAreOpen)} />
      <Divider />
      {created ? (
        <Flex direction="row" justify="between" align="center" gap="small">
          <Text variant="microcopy">Eine Änderung erzeugt eine neue Version des Angebots.</Text>
          <Button onClick={() => go({ type: "edit" })}>Konfiguration ändern</Button>
        </Flex>
      ) : (
        <Flex direction="row" justify="between" align="center" gap="small">
          <Button disabled={step === 0} onClick={() => go({ type: "back" })}>
            Zurück
          </Button>
          <Text variant="microcopy">{hint}</Text>
          {lastStep ? (
            <Button variant="primary" disabled={!result.canCreate || setupMissing || busy === "create"} onClick={create}>
              {busy === "create" ? "Wird erstellt …" : result.approval.needed ? "Zur Freigabe senden" : "Angebot erstellen"}
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={result.counts.chargePoints === 0}
              onClick={() => go({ type: "next" })}
            >
              Weiter zu {STEPS[step + 1]}
            </Button>
          )}
        </Flex>
      )}
    </Flex>
  );
};

# Dashboard

## Feature Description

Provides an overview of available inventory with device-type counts and drill-down lists.

## Capabilities

- Show a pressable count card for each defined device type, including zero counts.
- List available devices of the selected type in a dialog.

## Decomposition Rules

- Workspace composes the available-devices section and dialog.
- The provider owns inline mock data, derived counts, and selected type.
- Components consume the feature hook; other features retain independent data ownership.

## Data Flow

Device records -> availability filter -> counts by type -> selected card -> device list dialog.

## Constraints

- Availability requires no bundle link and inventory status; disposal records are excluded.
- Card counts and dialog lists must use the same availability rule.
- Supported types come from feature constants, not from loaded records.

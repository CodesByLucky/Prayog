# Curriculum coverage ledger

Baseline: DGT CTS Electrician, revised July 2022.

This prototype covers curriculum topic groups. It does not yet reproduce every numbered official practical. Activities are technically checked by automated content/model tests; none are instructor-reviewed. Guided preparation is not a replacement for physical practice.

Topic groups are listed in teaching order: every Year 1 group precedes Year 2, the industrial control projects follow the motor control workshop they build on, and job records close the course.

## Workshop practice (year 1)

- **Before the first connection** (isolation): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Inspect a cable termination** (workmanship): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Conductors & cables (year 1)

- **Choose from the installation brief** (cable-selection): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Continuity is not insulation** (insulation-evidence): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Circuit foundations (year 1)

- **Two lamps in series** (series): Interactive simulation. Ideal DC resistive lamp model. It does not reproduce filament temperature, inrush or actual brightness.
- **Independent parallel branches** (parallel): Interactive simulation. Ideal DC resistive network; faults and measurement positions are limited to the implemented controls.
- **Current is not always useful power** (ac-power-factor): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Star and delta relationships** (three-phase): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **What makes a contactor move?** (magnetism): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Cells & batteries (year 1)

- **Read a battery-bank diagram** (battery-bank): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Installation wiring (year 1)

- **Control a lamp from two locations** (two-way): Interactive simulation. A simplified switching model. Physical installation, protective arrangements and local wiring requirements are outside this simulation.
- **From room plan to circuit schedule** (distribution-plan): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Earthing & bonding (year 1)

- **An appliance case becomes live** (earth-path): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Illumination (year 1)

- **A replacement lamp still does not work** (lamp-driver): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Instruments & meters (year 1)

- **Choose the measurement first** (meter-selection): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Compare against a reference** (meter-calibration): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Power and energy are different** (smart-meter): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Appliance servicing (year 1)

- **A heater remains cold** (heater-fault): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Transformers (year 1)

- **Predict the secondary voltage** (transformer-ratio): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Check before parallel operation** (transformer-parallel): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Drawings & calculations (year 1)

- **A drawing is missing a rating** (drawing-interpretation): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Input is not output** (efficiency): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## DC machines (year 2)

- **Why does a DC motor need a starter?** (dc-starting): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Compare three- and four-point starters** (dc-starters): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## AC machines (year 2)

- **Calculate induction-motor slip** (induction-slip): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **The fan hums but does not start** (single-phase-motor): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Autotransformer versus rotor resistance** (reduced-voltage-start): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Alternators & synchronisation (year 2)

- **Before closing the synchronising breaker** (synchronisation): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Excitation and power factor** (synchronous-excitation): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Winding & overhaul (year 2)

- **Record before dismantling** (winding-record): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Electronics & waveforms (year 2)

- **Trace a bridge rectifier** (bridge-rectifier): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Read the time axis** (oscilloscope): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Two conditions must be true** (logic-gates): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Motor control workshop (year 2)

- **DOL starter and holding circuit** (dol): Interactive simulation. Discrete control-state model. It does not simulate motor transients, actual coil thresholds or protective-device trip curves.
- **Forward and reverse interlocks** (reverse): Interactive simulation. Discrete operating-state model. Physical interlock construction and actual motor stopping dynamics are not simulated.
- **Automatic star-delta sequence** (star-delta): Interactive simulation. Simplified timed control model. Starting torque, transient current and real changeover performance are not calculated.
- **Three motors, one sequence** (sequential-control): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Industrial control projects (year 2)

- **Momentary motor jogging** (jog). Editable coil path with no seal-in branch. Compare the held and released button states.
- **Timed two-motor sequence** (sequence). Editable timer, permissive, second contactor and separate status circuit. Compare M2 and its indicator when one branch is opened.
- **Automatic tank pump control** (tank). Editable low and high float circuits, holding contact and dry-run trip. Verify start, hold and stop with different input states.

## Electronic drives (year 2)

- **Frequency and motor speed** (drive-frequency): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Backup power (year 2)

- **The UPS has no backup time** (ups-diagnosis): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Keep sources separated** (inverter-changeover): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Solar installations (year 2)

- **Voltage changes with conditions** (solar-string): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Generation & distribution (year 2)

- **Read the path through a substation** (single-line): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.
- **Follow the energy conversion** (generation-chain): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Switchgear & protection (year 2)

- **Overload is not every fault** (protection-functions): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## EV charging (year 2)

- **A charger refuses to start** (ev-ready): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

## Job records & workplace practice (year 2)

- **Write a useful fault report** (job-report): Guided procedure and reasoning. An interactive reasoning exercise, not an electrical simulation. Equipment observations are authored examples. Physical work requires supervised practice.

Each of the 59 lessons contains authored theory, equipment notes, a job scenario, guided observations, a review question and at least two illustrated slides. The nine live labs show the same editable network in 3D and schematic views.

## Expanded guided practicals

- **Circuit foundations**: series RLC resonance and impedance.
- **Machines**: transformer no-load and reduced-voltage records, induction-motor test evidence, DC generator characteristics, auxiliary starting windings and winding-fault evidence.
- **Instruments and electronics**: current-meter shunts and capacitor filter ripple.
- **Renewables and charging**: shading in PV strings and EV charging load proposals.

These activities use supplied data and conceptual visualisations. The separate Build Bench lets learners test their own supported ideal DC topologies.

## Outstanding validation

- Line-by-line mapping to every official practical and assessment criterion.
- Independent electrical instructor review of all scenarios.
- Pilot assessment of transfer to physical training equipment.
- Expanded component/model coverage for advanced machines and power systems.

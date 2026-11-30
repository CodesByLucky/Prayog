# Prayog

Prayog is a voice-enabled ITI Electrician workshop. It contains 59 lessons, nine editable circuit labs and a freeform build bench with layout and orbitable 3D views.

## Run locally

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm test` for the model, curriculum and voice service tests. Run `npm run build` to produce the static site in `dist/`.

## Run with Docker

```sh
docker compose up --build
```

Open `http://localhost:3000`. Set `GROQ_API_KEY` or `WISPR_API_KEY` in `.env` or `.env.local` (see `.env.example`) if you want server-side Groq tutor/transcription or Wispr Flow dictation; both are optional. Override the host port with `PORT=8080 docker compose up`.

## Study and practise

Open **Workshop** and choose a topic. **Learn** includes diagrams with slide controls and hands-on interactions where appropriate. **Practise** guides the learner through observations. **Review** checks their reasoning. The **Progress** page shows saved work and exports the local practice record.

In a circuit lab, isolate the supply before editing. Select two terminals and confirm the connection in the bar above the diagram. Select a wire and drag a pink endpoint to move it, or choose new endpoints in the inspector. Use Delete wire to remove it and Undo to reverse the edit. **Wire list** provides keyboard-accessible selectors. The 3D and schematic views share the same wiring.

The **Build bench** supports DC and AC sources, resistors, lamps, switches, a DC motor, an MCB and a four-terminal transformer. Arrange components in Layout and inspect or connect terminals in 3D. Use the voltmeter to take DC or AC RMS readings. The AC transformer and DC motor + MCB presets are editable. Each board uses one source, up to 40 components and up to 100 wires.

The transformer uses an ideal turns ratio with AC RMS. The motor represents a DC armature load, and the MCB trips against a simplified instantaneous current threshold. These models focus on circuit behaviour. They omit motor speed and torque calculations, transformer heat and saturation, and real breaker time curves.

## Voice and Groq

Click **Voice** or press `M` to activate the selected input. Press `/` to open the command field without starting the microphone. In a lesson, switch between **Control workshop** and **Ask tutor**. You can also speak directly from the tutor panel.

Try “Open workshop”, “Find transformers”, “Next diagram”, “Show schematic”, “Connect P to L one A”, or “Measure current”. The workshop shows a preview for circuit actions and accepts spoken “Confirm”. On the Build Bench, try “Add a resistor”, “Connect B1 a to L1 a” and “Confirm”.

**Voice and tutor settings** supports browser speech recognition, Wispr Flow dictation and the Groq microphone. For Wispr Flow, dictate using your Wispr shortcut in the command or question field and send it. Browser recognition support varies by browser and device.

Select **Connect Groq** in a lesson to enable the context-aware conversational tutor. Paste your Groq API key and save. You can test the key in settings. Study, simulation, the built-in lesson guide and browser or Wispr input do not require a Groq key. Groq usage is subject to your account limits. The key stays in tab memory and clears on disconnect or reload. When the Groq features are enabled, questions with lesson context and Groq mic recordings are sent to Groq. For a public deployment with a shared account, keep service credentials on a server.

The integration uses the [Groq chat API](https://console.groq.com/docs/openai) and [Groq transcription API](https://console.groq.com/docs/speech-to-text).

## Coverage and simulation limits

[CURRICULUM.md](CURRICULUM.md) describes the two-year topic coverage. All published lessons have explanatory diagrams and guided tasks. The editable labs model ideal DC circuits or discrete motor control. Motor AC characteristics, operating transients and physical safety or workmanship are outside the simulator. Course completion is recorded in the current browser. It does not certify workshop competence.


## Deploy to Vercel

1. Push this repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository. Vercel detects Vite automatically (build: `npm run build`, output: `dist`).
3. Optional: add `GROQ_API_KEY` and `WISPR_API_KEY` under **Settings → Environment Variables** (see `.env.example`), then redeploy. The `api/` folder runs as Edge Functions so these keys never reach the browser.

Never commit real keys. `.env` and `.env*.local` are ignored by Git.

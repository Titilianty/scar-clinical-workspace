# AI setup

This application runs with Node.js 18 or later and has no package dependencies.

1. Create an API key in the OpenAI Platform dashboard.
2. In PowerShell, from this folder, set it for the current terminal session:

```powershell
$env:OPENAI_API_KEY = "your_api_key_here"
node server.mjs
```

3. Open `http://localhost:3000`.
4. Paste a de-identified clinical note into **AI-assisted intake**, then select **Extract with AI**.

The key is read only by `server.mjs`; it is never sent to the browser. Do not put it in `index.html`, `app.js`, or a public GitHub repository.

The server calls the OpenAI Responses API with Structured Outputs and `store: false`. Review every extracted field before using the deterministic score. This is clinical decision support, not a diagnostic device.

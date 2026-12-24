# Systems Playground

The explorer groups 240 educational models in 24 sections. Every section has an Add simulator control. The Guide in the top bar includes keyboard shortcuts and the repository format. The browser processes all simulations, history and imports locally. The only external API request made by the app is a user-triggered public GitHub import or refresh.

## Start locally

Extract the archive. The compiled site is in `docs/`. With Go installed, run `go run build.go serve` from the extracted directory and visit http://127.0.0.1:8080. Alternatively serve the existing docs folder with a static server supporting the application/wasm MIME type. Opening index.html directly from disk will prevent worker and WebAssembly loading. Keep the origin and port stable to retain browser data. Hosting the docs folder on HTTPS enables WebGPU on supported devices.

## Rebuild and verify

The reference build uses Go 1.24.4, Rust 1.85.1, rustup target wasm32-unknown-unknown, and Node 24 for tests. No npm or Cargo dependencies are necessary.

1. Run `rustup target add wasm32-unknown-unknown`.
2. Run `go run build.go` from this directory. This regenerates the catalogue, the concatenated model definitions, both WebAssembly binaries and the Go runtime shim.
3. Run `node test.cjs`. The suite runs 4 input profiles per built-in model, checks reference outcomes for six starter labs and validates the extension interpreter and mocked GitHub responses. These checks do not establish full scientific accuracy.

## Adding a simulator

Copy the included `simulator.json` into a new repository root, edit it and push it to your default branch. Paste the public repository root URL into Add simulator or import the JSON file directly. A repository holds one simulator. The application does not execute downloaded programs, install dependencies or ask for a token. Repositories that only contain source code need a compatible JSON manifest.

The required format is systems-playground/1. Use the example's exact field names. All names and labels are plain text. The input limits and validation logic are in docs/extensions.js. In brief:

- Provide a title (1–60 characters), description (1–250), steps (2–500), 1–8 integer inputs bounded within ±1,000,000, 1–12 state variables and 1–5 metrics. Use unique lowercase keys of up to 24 characters, starting with a letter. Underscores and digits are allowed. The name tick is reserved.
- For each state key define a next expression. All updates see the prior state and the current tick, starting at 1. Metrics see the new state. Labels are display text. Labels must be distinct within the input list and within the metric list. Older installed manifests with repeated labels get numbered labels on new runs so exports retain every value.
- Use nested arrays in prefix notation. Binary operations include +, -, *, /, %, min, max, <, > and =. Unary operations include floor, ceil and abs. The conditional form is ["if", test, yes, no]. Zero is false. Division or remainder by zero aborts that run. Maximum expression depth is 14, total node budget 600, literal magnitude 1e9 and result magnitude 1e15. Maximum file size is 64 KiB.
- A dry run must succeed before the IndexedDB transaction starts. Refresh only replaces the saved snapshot after successful validation. Back up individual manifests under My simulators before clearing site data. Private profiles, browsers and origins use independent stores. History retains up to 300 primary runs and can be exported separately. Data does not sync across devices.

## Runtime and model limits

- The native Rust module implements CPU scheduling, page replacement, numerical helpers, extension operations and metric summaries. Go implements 49 models in the messaging, infrastructure, inference, embedded and accelerator sections. The inference batching lab shares an event engine with the service models. Go is loaded on demand. Other models use JavaScript in the same worker, with shared Rust calculations. No Python runtime is used.
- The GPU memory coalescing and bank conflict models optionally compute lane mappings with WGSL and verify them against the CPU. Missing or inconsistent GPU results select the CPU path. A 32-lane dispatch is a demonstration and can be slower than CPU execution.
- The worker cache is bounded to 24 traces and 8 MB of serialized trace data. Long plots preserve extrema per pixel bucket. Input sliders are debounced. The dashboard measures execution through synchronous layout, excluding paint. Its benchmark excludes rendering, warms up first, and can force recomputation. Do not compare cold runtime initialization with warm kernel time. Browser resource timing and heap reporting vary with device support.
- These are small deterministic teaching scenarios, parameter sweeps and analytic estimates. They do not reproduce real operating systems, processor timings, consensus implementations or commercial hardware. Some labs share charts or scheduling models. Exemplary limits include three-node routing, simplified CPU hazard rules, fixed workloads and symbolic protocol steps. Inputs for numeric traces use up to 64 unsigned numbers capped at 999 unless the lab documents tighter limits.
- Source files under docs/models are concatenated by the Go build. Edit the individual files. The Go runtime license accompanies the compiled site.

## Browser-only deployment checks

The UI loads docs/importer.js. This is the only module that calls the GitHub API. The worker imports the JSON validator and numeric interpreter separately. The worker loads only the two fixed same-origin WebAssembly file paths with GET, omitted credentials and no redirects. The worker policy in docs/_headers restricts network destinations to the same origin on hosts supporting this file. The document policy in docs/index.html permits the GitHub API for explicit imports. A Web Worker is a browser thread and does not need a Cloudflare Worker.

Use Node 24 to run node test-local.cjs after changing runtime files. This test checks the real worker with both WebAssembly MIME handling paths, including the local CPU fallback. It does not test a physical GPU or an actual provider deployment. Keep the precompiled docs assets tracked in Git. There is no cloud dependency installation or server runtime.

To package a direct upload, compress the contents of docs so index.html is at the archive root. The individual files under docs/models are build sources. The worker consumes the prebuilt bundle.js, so the direct upload can omit that models directory.

# Developer guide

## Build and test

The included docs directory is ready for static hosting. Rebuild locally after editing the source. The reference toolchain uses Go 1.24.4, Rust 1.85.1 and the wasm32-unknown-unknown target. The test runner uses Node 24 and the Go Wasm test wrapper. Use Linux, macOS or WSL with Bash for the test wrapper. There are no npm packages or third-party Rust or Go dependencies.

~~~sh
rustup target add wasm32-unknown-unknown
go run ./tools test
go run ./tools
go run ./tools serve
~~~

The test command builds the Rust kernel and runs Go tests under WebAssembly. It checks 960 profiles across all 240 built-in labs against recorded metrics at each step. Additional tests cover custom expressions, malformed manifests, GitHub URL validation, cache behavior, lane mappings and Rust summaries. These are regression checks against the prior app. They do not establish hardware accuracy or exercise a physical GPU.

The build command compiles native/kernel.rs to native/kernel.wasm, embeds it along with the catalog, UI shell, shader and icons in the Go application, and writes docs/app.wasm. It copies the matching Go runtime shim, license and sample manifest into docs. Keep all of docs tracked in the Git repository so the hosting service only needs to publish that directory.

## Source map

| Files | Responsibility |
|---|---|
| ui.go, events.go, charts.go, shell.html, icons.json, docs/style.css | UI controls, playback, charts and comparison |
| dashboard.go | Browser measurements, history filters and benchmarks |
| storage.go, custom.go | IndexedDB, public GitHub manifests, validation and numeric interpreter |
| worker.go, lanes.wgsl | Browser worker, trace cache, WebGPU and Rust statistics |
| engine.go, catalog.json | Lab metadata, validation, dispatch, numeric helpers and traces |
| memory.go, parallel.go, cpu.go, system.go | Scheduling, memory, concurrency, hardware and kernel models |
| program.go, services.go, distributed.go, infrastructure.go | Compilers, storage, networking, services, databases, distributed computing and accelerators |
| native/kernel.rs | Rust scheduler, page replacement, expression arithmetic and metric reduction |
| engine_test.go, validation_test.go, testdata | Automated regression suite |

## Adding a simulator

Copy the included `simulator.json` into a new repository root, edit it and push it to your default branch. Paste the public repository root URL into Add simulator or import the JSON file directly. A repository holds one simulator. The application does not execute downloaded programs, install dependencies or ask for a token. Repositories that only contain source code need a compatible JSON manifest.

The required format is systems-playground/1. Use the example's exact field names. All names and labels are plain text. The input limits and validation logic are in custom.go.

- Provide a title (1–60 characters), description (1–250), steps (2–500), 1–8 integer inputs bounded within ±1,000,000, 1–12 state variables and 1–5 metrics. Use unique lowercase keys of up to 24 characters, starting with a letter. Underscores and digits are allowed. The name tick is reserved.
- For each state key define a next expression. All updates see the prior state and the current tick, starting at 1. Metrics see the new state. Labels are display text. Labels must be distinct within the input list and within the metric list. Older installed manifests with repeated labels get numbered labels on new runs so exports retain every value.
- Use nested arrays in prefix notation. Binary operations include +, -, *, /, %, min, max, <, > and =. Unary operations include floor, ceil and abs. The conditional form is ["if", test, yes, no]. Zero is false. Division or remainder by zero aborts that run. Maximum expression depth is 14, total node budget 600, literal magnitude 1e9 and result magnitude 1e15. Maximum file size is 64 KiB.
- A dry run must succeed before the IndexedDB transaction starts. Refresh only replaces the saved snapshot after successful validation. Back up individual manifests under My simulators before clearing site data. Private profiles, browsers and origins use independent stores. History retains up to 300 primary runs and can be exported separately. Data does not sync across devices.

## Runtime and model limits

- The main page and worker instantiate the same compiled Go module with separate memory. The worker instantiates the embedded Rust module. The application uses only browser Web Workers. No Cloudflare Worker is needed.
- The GPU models dispatch 32 lanes, check the result and fall back to CPU if necessary. A small dispatch can take longer than the CPU calculation. WebGPU depends on browser, device and secure-context support.
- The worker keeps at most 24 entries with an 8 MiB combined serialized trace and key budget. Slider changes are debounced. The timing dashboard measures request to synchronous layout and excludes display paint. Compute, GPU and worker stages overlap. Benchmark trials exclude chart rendering. Browser timer resolution and memory reporting vary.
- The labs are deterministic teaching models, sweeps and analytical estimates. Some models share algorithms. Practical limits include simplified CPU hazard rules, three-node routing, fixed workloads and symbolic protocol steps. Most numeric sequences use at most 64 unsigned values capped at 999.
- GitHub imports use the public contents API with no token. Rate limits, private repositories and missing files can prevent loading. Upload the manifest directly if needed. The app never runs downloaded repository code.

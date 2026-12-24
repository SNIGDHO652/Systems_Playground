# Systems Playground

A static web app with 240 systems experiments in 24 sections. Simulation, comparison, benchmarking, GPU work, chart generation and export all run in the visitor’s browser. The repository contains compiled Rust and Go WebAssembly modules. Hosting requires only static file delivery.

## Recommended deployment on Cloudflare Pages Free

Use one deployment route. The Git connection supports automatic updates. The manual option requires no source hosting or cloud build. Cloudflare treats these as different project types, so choose before creating your project.

### Connect a GitHub repository

1. Create an empty GitHub repository, extract the repository ZIP, and enter the directory containing this README. Do not push the ZIP as a single file.
2. Review the files and run the following commands after replacing YOUR_USERNAME and, if necessary, the repository name. Skip initialization if already in a Git repository.

~~~sh
git init -b main
git add .
git status --short
git commit -m "Publish browser-only Systems Playground"
git remote add origin https://github.com/YOUR_USERNAME/Systems-Playground.git
git push -u origin main
~~~

3. In [Cloudflare](https://dash.cloudflare.com/), go to **Workers & Pages → Create application → Continue to Pages → Import an existing Git repository**. Select the GitHub repository. Choose Pages static hosting.
4. Use these settings and deploy.

| Setting | Value |
|---|---|
| Plan | Free |
| Production branch | main |
| Framework preset | None |
| Root directory | Repository root |
| Build command | exit 0 |
| Output directory | docs |
| Secrets, bindings, database, Functions | None |
| Domain | Included pages.dev address |

The host only publishes prebuilt assets. The command exits immediately. Future pushes can update the site without installing a compiler on the host. Expect the site to be public. Keep the default domain and free plan. Skip paid services, web analytics, Functions and Workers scripts. A paid account or a purchased domain falls outside this configuration.

Cloudflare currently lists static asset requests as free and unlimited. Deployments have plan limits. No repository can lock account-level billing settings or future provider terms. See [Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/), [platform limits](https://developers.cloudflare.com/pages/platform/limits/) and [static HTML deployment](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/).

### Direct upload without GitHub

Choose **Continue to Pages → Drag and drop your files** in Cloudflare. Upload the separate **Systems_Playground_Static.zip** or the extracted **docs** directory. The upload root must contain index.html. Use the included pages.dev address. [Direct Upload instructions](https://developers.cloudflare.com/pages/get-started/direct-upload/).

## Other static hosts

- **Netlify Free** can import this repository. The included netlify.toml selects docs and skips compilation. Choose a Free team without paid add-ons. Netlify may pause projects on that team when free credits run out. [Netlify usage limits](https://docs.netlify.com/manage/billing/resume-paused-projects/).
- **GitHub Pages** supports a public educational repository on GitHub Free. Under **Settings → Pages**, deploy from the main branch and /docs folder. [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## Compute and data boundaries

| Activity | Location |
|---|---|
| File delivery | Static HTTPS host. The browser fetches code, styles and WebAssembly. The Go runtime loads on the first Go experiment. |
| Simulation | Dedicated browser Web Worker using JavaScript, Rust/Wasm and Go/Wasm. No server-side fallback. |
| Graphics and metrics | Browser JavaScript and SVG. Two GPU memory models use WebGPU when available and fall back to local CPU execution. |
| Run history and installed models | IndexedDB on this browser profile and origin. Data can be lost if browser storage is cleared. |
| GitHub imports | The interface requests simulator.json from the public GitHub API when you choose to import or refresh a repository. It sends the repository path, never the trace or parameters. Select a local file to avoid this request. |
| Exports | Browser-generated local downloads. There is no analytics endpoint, server database or account sync. |

The host can receive ordinary static-file requests and related request metadata. This app requires network access to download assets that are not already loaded. An installed browser model is not a promise of a fully offline site reload.

## Verify and develop

1. Run **node test.cjs** and **node test-local.cjs** from the repository directory with Node 24. Neither test needs npm packages or an external network. The local audit executes the actual worker in a test harness with local resources and blocks further resource requests after initialization.
2. To serve the files locally, run **go run build.go serve** with Go installed, then open http://127.0.0.1:8080. This optional local file server does no simulation work.
3. Open Round robin, Systolic matrix multiplication, Dashboard and Benchmark. In the browser network panel, change a parameter and inspect the requests. New runtime modules may be fetched on first use. No simulation requests should appear.
4. See [DEVELOPMENT.md](DEVELOPMENT.md) for local rebuilds and the simulator format. The repository root includes a sample simulator.json. Import the public GitHub repository URL in any section to try that example.

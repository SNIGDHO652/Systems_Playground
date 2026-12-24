// Loaded by the UI only. No GitHub client is loaded by the computation worker.
function repoName(link) {
  let m = /^https:\/\/github\.com\/([\w-]{1,39})\/([\w.-]{1,100})\/?$/i.exec(
    link.trim(),
  );
  if (!m || m[2].toLowerCase() === ".git" || /^\.+$/.test(m[2]))
    fail("Use a repository root such as https://github.com/owner/project");
  return m[1] + "/" + m[2].replace(/\.git$/i, "");
}
async function repoFetch(link) {
  let repo = repoName(link),
    r;
  try {
    r = await fetch(
      "https://api.github.com/repos/" + repo + "/contents/simulator.json",
      {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
        headers: { Accept: "application/vnd.github.raw+json" },
      },
    );
  } catch {
    fail(
      "GitHub is unreachable. Check your network or import simulator.json from the file tab.",
    );
  }
  if (!r.ok)
    fail(
      {
        404: "Repository or simulator.json was not found. Use a public repository with the file at its root.",
        403: "GitHub denied access or its rate limit was reached. Retry later or import the file.",
        429: "GitHub rate limit reached. Retry later.",
      }[r.status] || "GitHub request failed (HTTP " + r.status + ")",
    );
  let reader = r.body.getReader(),
    size = 0,
    data = [],
    decoder = new TextDecoder();
  while (true) {
    let { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > 65536) {
      reader.cancel();
      fail("simulator.json exceeds 64 KiB");
    }
    data.push(decoder.decode(value, { stream: true }));
  }
  return data.join("") + decoder.decode();
}

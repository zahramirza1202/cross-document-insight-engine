const fetch = (...args) =>
    import("node-fetch").then(({ default: fetch }) => fetch(...args));
  
  const ALLOWED_EXTENSIONS = [".js", ".ts"];
  
  /**
   * Recursively fetch repository contents
   */
  async function fetchRepoContents(apiUrl, collected = []) {
    const res = await fetch(apiUrl);

    if (!res.ok) {
      throw new Error(`GitHub API failed: ${res.status}`);
    }
    
    const items = await res.json();
  
    for (const item of items) {
      if (["node_modules", "dist", "build"].includes(item.name)) continue;
  
      if (item.type === "file") {
        if (ALLOWED_EXTENSIONS.some(ext => item.name.endsWith(ext))) {
          const fileRes = await fetch(item.download_url);
          const code = await fileRes.text();
  
          collected.push({
            file: item.path,
            code
          });
        }
      }
  
      if (item.type === "dir") {
        await fetchRepoContents(item.url, collected);
      }
    }
  
    return collected;
  }
  
  /**
   * (Optional) Lightweight static signal analysis
   * You can keep or remove this later
   */
  function analyzeFiles(files) {
    const routes = [];
    const models = new Set();
    let usesAuth = false;
    let storageType = "Unknown / In-memory";
  
    for (const f of files) {
      const code = f.code;
  
      // ---- Route detection ----
      const routeRegex = /app\.(get|post|put|delete)\(["'`](.*?)["'`]/g;
      let match;
      while ((match = routeRegex.exec(code)) !== null) {
        routes.push(`${match[1].toUpperCase()} ${match[2]}`);
      }
  
      // ---- Model detection ----
      if (code.includes("mongoose.model") || code.includes("new Schema")) {
        models.add(f.file);
        storageType = "MongoDB (Mongoose)";
      }
  
      // ---- Auth detection ----
      if (
        code.includes("jwt") ||
        code.includes("passport") ||
        code.includes("Authorization") ||
        code.includes("authMiddleware")
      ) {
        usesAuth = true;
      }
  
      // ---- Storage fallback detection ----
      if (code.includes("fs.writeFile") || code.includes("fs.readFile")) {
        storageType = "File-based storage";
      }
    }
  
    return {
      routes,
      models: Array.from(models),
      usesAuth,
      storageType
    };
  }
  
  /**
   * MAIN ENTRY — feeds full repo to Gemini
   */
  async function parseRepo(repoUrl) {
    try {
      const [, , , owner, repo] = repoUrl.split("/");
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents`;
  
      const files = await fetchRepoContents(apiUrl);
  
      // 🔹 Concatenate FULL repo source (every line)
      const repoCodeText = files
        .map(f => `FILE: ${f.file}\n${f.code}`)
        .join("\n\n--------------------\n\n");
  
      // (Optional) keep analysis if you want hybrid AI + static results
      const analysis = analyzeFiles(files);
  
      return `
  Act as a software engineer tasked with reverse-engineering the behavior
  of a backend system based solely on its source code.
  
  The following is the COMPLETE source code of the repository.
  All files were scanned to save engineers from manual inspection.
  
  ====================
  SOURCE CODE
  ====================
  ${repoCodeText}
  
  ====================
  STATIC SIGNALS (OPTIONAL)
  ====================
  ROUTES:
  ${analysis.routes.length ? analysis.routes.join("\n") : "No API routes detected"}
  
  AUTHENTICATION:
  ${analysis.usesAuth ? "Authentication logic detected" : "NO authentication logic detected"}
  
  STORAGE:
  ${analysis.storageType}
  
  DATA MODELS:
  ${analysis.models.length ? analysis.models.join(", ") : "No persistent data models detected"}
  `;
    } catch (err) {
      console.error(err);
      return "Could not analyze repository source code.";
    }
  }
  
  module.exports = { parseRepo };
'use strict';

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");

const { parsePDF } = require("./parsers/pdfParser");
const { parseMeetingNotes } = require("./parsers/notesParser");
const { parseRepo } = require("./parsers/repoParser");
const { runGeminiAnalysis } = require("./geminiService");

const app = express();
const upload = multer({ dest: "uploads/" });

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 🔹 API
// 🔹 API
app.post(
    "/analyze",
    upload.fields([
      { name: "prd", maxCount: 1 },
      { name: "notes", maxCount: 1 }
    ]),
    async (req, res) => {
      try {
  
        // ✅ VALIDATION
        if (!req.files || !req.files.prd || !req.files.notes) {
          return res.status(400).json({
            error: "PRD PDF and Meeting Notes PDF are required"
          });
        }
  
        if (!req.body.repoUrl || req.body.repoUrl.trim() === "") {
          return res.status(400).json({
            error: "GitHub Repo URL is required"
          });
        }
  
        // ✅ DEFINE VARIABLES (YOU WERE MISSING THIS)
        const prdPath = req.files.prd[0].path;
        const notesPath = req.files.notes[0].path;
        const repoUrl = req.body.repoUrl.trim();
  
        // ✅ PARSE FILES
        const prdText = await parsePDF(prdPath);
        const notesText = await parseMeetingNotes(notesPath);
        const repoSummary = await parseRepo(repoUrl);
  
        // 🔍 DEBUG LOGS
        console.log("\n===== PRD TEXT =====");
        console.log(prdText?.substring(0, 500));
  
        console.log("\n===== REPO SUMMARY =====");
        console.log(repoSummary?.substring(0, 500));
  
        console.log("\n===== MEETING NOTES =====");
        console.log(notesText?.substring(0, 500));
  
        // ✅ GEMINI
        const result = await runGeminiAnalysis({
          prdText,
          repoSummary,
          notesText
        });
  
        console.log("\n===== GEMINI RAW RESULT =====");
        console.log(JSON.stringify(result, null, 2));
  
        // ✅ NORMALIZE OUTPUT FOR FRONTEND
        const violations = result.violations || result.analysis || [];
  
        res.json({ violations });
  
      } catch (err) {
        console.error("❌ ERROR IN /analyze:", err);
        res.status(500).json({
          error: err.message || "Internal server error"
        });
      }
    }
  );

// 🔹 Serve frontend
app.use(express.static(path.join(__dirname, "../frontend")));

const PORT = process.env.PORT || 5050;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
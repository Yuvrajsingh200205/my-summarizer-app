import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import fetch from "node-fetch";
import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(bodyParser.json());
app.use(cors());

// =========================
// Environment Variables Check
// =========================
console.log("🔧 Environment Check:");
console.log("✅ RapidAPI Key:", process.env.RAPIDAPI_KEY ? "Loaded" : "❌ MISSING");
console.log("✅ Email:", process.env.EMAIL ? "Loaded" : "❌ MISSING");
console.log("✅ Email Password:", process.env.EMAIL_PASSWORD ? "Loaded" : "❌ MISSING");
console.log("✅ Port:", process.env.PORT || "Using default 5001");

if (process.env.RAPIDAPI_KEY) {
  console.log("🔑 RapidAPI Key Preview:", process.env.RAPIDAPI_KEY.substring(0, 20) + "...");
}

// =========================
// 1. Generate Summary
// =========================
app.post("/generate-summary", async (req, res) => {
  const { transcript, output_percentage } = req.body;

  console.log("\n🚀 === GENERATE SUMMARY REQUEST ===");
  console.log("📥 Incoming body:", req.body);

  if (!transcript || !output_percentage) {
    return res.status(400).json({ 
      error: "Both 'transcript' and 'output_percentage' are required"
    });
  }

  if (!process.env.RAPIDAPI_KEY) {
    return res.status(500).json({ error: "RapidAPI key missing" });
  }

  try {
    console.log("📡 Making request to RapidAPI Text Summarizer...");

    // Check text length and truncate if necessary
    let processedText = transcript.trim();
    
    if (processedText.length > 1000) {
      // Truncate to 1000 characters at word boundary
      processedText = processedText.substring(0, 1000);
      const lastSpace = processedText.lastIndexOf(' ');
      if (lastSpace > 800) { // Only truncate at word boundary if reasonable
        processedText = processedText.substring(0, lastSpace);
      }
      processedText += "...";
    }

    const formData = new URLSearchParams();
    formData.append('text', processedText);
    formData.append('output_percentage', output_percentage);

    console.log("📤 Form data:", formData.toString());

    const response = await fetch("https://text-summarizer-api.p.rapidapi.com/summarizer", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "x-rapidapi-host": "text-summarizer-api.p.rapidapi.com",
        "x-rapidapi-key": process.env.RAPIDAPI_KEY
      },
      body: formData
    });

    console.log("📊 Response status:", response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ RapidAPI Error:", errorText);
      return res.status(response.status).json({ 
        error: "RapidAPI Error", 
        details: errorText,
        status: response.status
      });
    }

    const data = await response.json();
    console.log("✅ RapidAPI Response Data:", data);

    // Handle array response
    let summary = null;
    
    if (Array.isArray(data) && data.length > 0) {
      summary = data[0];
    } else if (data.summary) {
      summary = data.summary;
    } else if (data.summary_text) {
      summary = data.summary_text;
    } else if (data.result) {
      summary = data.result;
    } else if (typeof data === 'string') {
      summary = data;
    } else {
      console.log("🔍 Unknown response structure:", JSON.stringify(data, null, 2));
      return res.status(500).json({ 
        error: "Unknown response format", 
        data: data
      });
    }

    if (!summary || 
        summary.trim() === "" || 
        summary === "No summary generated." ||
        summary.toLowerCase().includes("no summary")) {
      
      return res.status(422).json({ 
        error: "No summary could be generated", 
        debug: data,
        suggestion: "Try with longer text or different content"
      });
    }

    // Add note if text was truncated
    const response_data = { summary: summary.trim() };
    if (transcript.trim().length > 1000) {
      response_data.note = `Text was truncated from ${transcript.trim().length} to ${processedText.length} characters due to API limits.`;
    }

    res.json(response_data);

  } catch (error) {
    console.error("💥 Error generating summary:", error);
    res.status(500).json({ 
      error: "Failed to generate summary", 
      details: error.message
    });
  }
});

// =========================
// 2. Send Summary via Email
// =========================
app.post("/send-summary", async (req, res) => {
  const { summary, recipient } = req.body;

  console.log("\n📧 === SEND EMAIL REQUEST ===");
  console.log("📥 Request body:", req.body);

  if (!summary || !recipient) {
    console.log("❌ Missing required fields for email");
    return res.status(400).json({ 
      error: "Both summary and recipient are required",
      received: { summary: !!summary, recipient: !!recipient }
    });
  }

  if (!process.env.EMAIL || !process.env.EMAIL_PASSWORD) {
    console.log("❌ Email credentials missing from environment variables");
    return res.status(500).json({ error: "Email configuration not found" });
  }

  try {
    // CORRECT METHOD NAME: createTransport (NOT createTransporter)
    let transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL,
        pass: process.env.EMAIL_PASSWORD,
      },
    });

    const mailOptions = {
      from: process.env.EMAIL,
      to: recipient,
      subject: "AI Meeting Summary",
      text: summary,
      html: `
        <h2>Meeting Summary</h2>
        <div style="white-space: pre-wrap; font-family: Arial, sans-serif;">
          ${summary.replace(/\n/g, '<br>')}
        </div>
        <hr>
        <p style="color: #666; font-size: 12px;">
          Generated automatically by AI Meeting Summarizer
        </p>
      `
    };

    const result = await transporter.sendMail(mailOptions);
    console.log("✅ Email sent! Message ID:", result.messageId);
    res.json({ success: true, messageId: result.messageId });
  } catch (error) {
    console.error("💥 Email sending error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to send email",
      details: error.message
    });
  }
});


// =========================
// Start Server
// =========================
const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`\n🚀 Backend running on http://localhost:${PORT}`);
  console.log("🚀 Available endpoints:");
  console.log("🚀   POST /generate-summary");
  console.log("🚀   POST /send-summary");
  console.log("🚀   GET  /health");
});

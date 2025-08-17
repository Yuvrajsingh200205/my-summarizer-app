import { useState } from "react";
const API_BASE = "https://ai-summarizer-backend-gact.onrender.com";

function App() {
  const [transcript, setTranscript] = useState("");
  const [outputPercentage, setOutputPercentage] = useState("30");
  const [summary, setSummary] = useState("");
  const [recipient, setRecipient] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [message, setMessage] = useState("");

  const generateSummary = async () => {
    setLoading(true);
    setMessage("");
    
    if (!transcript.trim()) {
      setMessage("❌ Please enter some text to summarize");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/generate-summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          transcript: transcript.trim(), 
          output_percentage: outputPercentage 
        }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate summary');
      }
      
      if (data.summary && data.summary.trim()) {
        setSummary(data.summary);
        let successMessage = "✅ Summary generated successfully!";
        if (data.note) {
          successMessage += ` Note: ${data.note}`;
        }
        setMessage(successMessage);
      } else {
        setMessage("❌ No summary could be generated.");
      }
      
    } catch (err) {
      setMessage(`❌ Error: ${err.message}`);
    }
    setLoading(false);
  };

  const sendEmail = async () => {
    setEmailLoading(true);
    setMessage("");
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(recipient)) {
      setMessage("❌ Please enter a valid email address");
      setEmailLoading(false);
      return;
    }

    if (!summary.trim()) {
      setMessage("❌ No summary to send");
      setEmailLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/send-summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          summary: summary.trim(), 
          recipient: recipient.trim() 
        }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send email');
      }
      
      if (data.success) {
        setMessage("✅ Email sent successfully!");
      } else {
        setMessage("❌ Failed to send email");
      }
      
    } catch (err) {
      setMessage(`❌ Error sending email: ${err.message}`);
    }
    setEmailLoading(false);
  };

  return (
    <div style={{ padding: "20px", maxWidth: "600px", margin: "auto" }}>
      <h2>AI Meeting Notes Summarizer</h2>

      <div style={{ position: "relative" }}>
        <textarea
          rows="6"
          placeholder="Paste transcript here..."
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          style={{ width: "100%", marginBottom: "5px", padding: "8px" }}
        />
        <div style={{ 
          fontSize: "12px", 
          color: transcript.length > 1000 ? "red" : "#666",
          marginBottom: "10px"
        }}>
          {transcript.length}/1000 characters
          {transcript.length > 1000 && " (Text will be truncated)"}
        </div>
      </div>

      <input
        type="number"
        placeholder="Summary % of original text"
        value={outputPercentage}
        onChange={(e) => setOutputPercentage(e.target.value)}
        min="10"
        max="90"
        style={{ width: "100%", marginBottom: "10px", padding: "8px" }}
      />

      <button 
        onClick={generateSummary} 
        disabled={loading || !transcript.trim()}
        style={{ 
          width: "100%", 
          padding: "10px", 
          marginBottom: "10px",
          backgroundColor: loading || !transcript.trim() ? "#ccc" : "#007bff",
          color: "white",
          border: "none",
          borderRadius: "4px",
          cursor: loading || !transcript.trim() ? "not-allowed" : "pointer"
        }}
      >
        {loading ? "Generating..." : "Generate Summary"}
      </button>

      <h3>Summary</h3>
      <textarea
        rows="6"
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        style={{ width: "100%", marginBottom: "10px", padding: "8px" }}
        placeholder="Generated summary will appear here..."
      />

      <input
        type="email"
        placeholder="Recipient email"
        value={recipient}
        onChange={(e) => setRecipient(e.target.value)}
        style={{ width: "100%", marginBottom: "10px", padding: "8px" }}
      />

      <button 
        onClick={sendEmail} 
        disabled={emailLoading || !summary || !recipient}
        style={{ 
          width: "100%", 
          padding: "10px", 
          backgroundColor: emailLoading || !summary || !recipient ? "#ccc" : "#28a745",
          color: "white",
          border: "none",
          borderRadius: "4px",
          cursor: emailLoading || !summary || !recipient ? "not-allowed" : "pointer"
        }}
      >
        {emailLoading ? "Sending..." : "Send Summary"}
      </button>

      {message && (
        <p style={{ 
          marginTop: "10px", 
          fontWeight: "bold",
          color: message.includes("❌") ? "red" : message.includes("⚠️") ? "orange" : "green"
        }}>
          {message}
        </p>
      )}
    </div>
  );
}

export default App;

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const OpenAI = require("openai");

dotenv.config({ path: "../.env" });

const app = express();

app.use(cors());
app.use(express.json());

const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

app.post("/api/chat", async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({
                error: "Message is required",
            });
        }

        const response = await client.responses.create({
            model: "gpt-5.6",
            instructions:
                "You are CoderPro, an expert AI coding assistant. Help developers write, debug, explain, optimize, and understand code. Give clear and practical answers.",
            input: message,
        });

        res.json({
            reply: response.output_text,
        });

    } catch (error) {
        console.error("OpenAI Error:", error);

        res.status(500).json({
            error: "Failed to get a response from OpenAI.",
        });
    }
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`CoderPro backend running on port ${PORT}`);
});
    console.log(
        "CoderPro backend running on http://localhost:3001"
    );
});
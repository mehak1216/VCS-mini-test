import dotenv from "dotenv";
import express from "express";
import OpenAI from "openai";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
const apiKey = process.env.OPENAI_API_KEY;

const client = apiKey ? new OpenAI({ apiKey }) : null;
const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

app.post("/api/summarize", async (req, res) => {
  if (!client) {
    return res.status(500).json({
      error: "Missing OPENAI_API_KEY. Add it to your .env file before using the app."
    });
  }

  const { text, length = "medium" } = req.body ?? {};

  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({
      error: "Please provide text to summarize."
    });
  }

  const trimmedText = text.trim();
  const inputWordCount = trimmedText.split(/\s+/).filter(Boolean).length;
  const lengthInstructions = {
    short: "Write a concise summary in 1-2 sentences.",
    medium: "Write a balanced summary in 3-4 sentences.",
    long: "Write a detailed summary in 5-6 sentences."
  };

  try {
    const response = await client.responses.create({
      model,
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: "You summarize user-provided text and return valid JSON that matches the schema exactly."
            }
          ]
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text:
                `Summarize the following text.\n` +
                `${lengthInstructions[length] ?? lengthInstructions.medium}\n` +
                `Return 3 to 5 key points.\n\n` +
                `Text:\n${trimmedText}`
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "summary_payload",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              summary: {
                type: "string"
              },
              word_count: {
                type: "integer"
              },
              key_points: {
                type: "array",
                items: {
                  type: "string"
                }
              }
            },
            required: ["summary", "word_count", "key_points"]
          }
        }
      }
    });

    const outputText =
      response.output_text ??
      response.output
        ?.flatMap((item) => item.content ?? [])
        .find((part) => part.type === "output_text")?.text;

    if (!outputText) {
      throw new Error("No text output returned by the model.");
    }

    const output = JSON.parse(outputText);
    output.word_count = inputWordCount;
    return res.json(output);
  } catch (error) {
    const message =
      error?.status === 401
        ? "The OpenAI API key was rejected. Double-check OPENAI_API_KEY in your .env file."
        : "Something went wrong while generating the summary.";

    return res.status(500).json({
      error: message,
      details: error?.message ?? "Unknown error"
    });
  }
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

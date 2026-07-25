import express, { Request, Response } from 'express';
import Groq from 'groq-sdk';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const app = express();
app.use(express.json());

app.get('/health', (req: Request, res: Response) => {
    res.status(200).json({ status: 'OK' });
});

app.post('/webhook/github', async (req: Request, res: Response) => {
    const eventType = req.headers['x-github-event'];
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    if (eventType === 'pull_request') {
        const action = req.body.action;
        if (action === 'opened' || action === 'synchronize') {
            const senderName = req.body.sender?.login || 'Unknown User';
            const repoFullName = req.body.repository?.full_name;
            const prNumber = req.body.pull_request?.number;

            console.log(`\n🚀 [PR DETECTED] Action: '${action}' from ${senderName}`);

            try {
                const response = await fetch(`https://api.github.com/repos/${repoFullName}/pulls/${prNumber}`, {
                    headers: {
                        'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
                        'Accept': 'application/vnd.github.v3.diff'
                    }
                });

                if (response.ok) {
                    const diffCode = await response.text();
                    console.log(`💻 PR Diff retrieved successfully!`);
                    console.log(`🤖 Groq AI (Llama 3.1) is generating the Code Review... please wait.`);

                    const chatCompletion = await groq.chat.completions.create({
                        messages: [
                            {
                                role: "system",
                                content: "You are an expert software engineer. Your task is to perform a Code Review on the provided Pull Request git diff. Analyze the changes, identify potential bugs, and suggest improvements. Keep your response concise, professional, and strictly in English. Format your response using Markdown."
                            },
                            {
                                role: "user",
                                content: `Here is the PR Git Diff:\n\n${diffCode}`
                            }
                        ],
                        model: "llama-3.1-8b-instant",
                        temperature: 0.5,
                    });

                    const aiReview = chatCompletion.choices[0]?.message?.content;
                    console.log(`\n✅ [AI REVIEW GENERATED]\n----------------------------------`);

                    if (aiReview) {
                        console.log(`\n✍️ Pushing the review comment to the Pull Request...`);
                        const commentResponse = await fetch(
                            `https://api.github.com/repos/${repoFullName}/issues/${prNumber}/comments`,
                            {
                                method: 'POST',
                                headers: {
                                    'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
                                    'Accept': 'application/vnd.github.v3+json',
                                    'Content-Type': 'application/json'
                                },
                                body: JSON.stringify({ body: `### 🤖 AI Code Review\n\n${aiReview}` })
                            }
                        );

                        if (commentResponse.ok) {
                            const data = await commentResponse.json();
                            console.log(`🎉 Comment posted to PR! View it here: ${data.html_url}`);
                        } else {
                            const err = await commentResponse.json();
                            console.log(`❌ Failed. Status: ${commentResponse.status}`, err);
                        }
                    }
                } else {
                    console.log(`❌ Error fetching PR diff. Status: ${response.status}`);
                }
            } catch (error) {
                console.log(`❌ Connection error:`, error);
            }
        }
    }

    res.status(200).json({ message: 'Webhook event processed successfully' });
});

export default app;
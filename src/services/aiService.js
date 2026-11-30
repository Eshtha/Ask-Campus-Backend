export async function generateAnswer(question, faqs) {
  if (!process.env.AI_API_KEY) {
    throw new Error('AI_API_KEY is not configured');
  }

  const context = faqs.map((faq, index) =>
    `[FAQ ${index + 1}] ${faq.question}\n${faq.answer}`
  ).join('\n\n');

  const system = `You are AskCampus, a campus FAQ assistant.
Answer only from the supplied FAQ context. Never invent policies, fees, deadlines, contacts, eligibility requirements, or official details.
If the context is insufficient, clearly say that no verified answer was found and recommend contacting the appropriate college department.
Ask for clarification only when the missing detail is necessary. Use clear, student-friendly language.`;

  const response = await fetch(process.env.AI_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.AI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: `Verified FAQ context:\n${context}\n\nStudent question:\n${question}` }
      ],
      temperature: 0.2
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`AI provider error ${response.status}: ${detail.slice(0, 300)}`);
  }

  const data = await response.json();
  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error('AI provider returned an empty answer');
  return answer;
}

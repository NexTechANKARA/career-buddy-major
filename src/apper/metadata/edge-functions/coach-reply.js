apper.serve(async (req) => {
  const send = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  const { question, context } = await req.json();
  if (!question || !String(question).trim()) {
    return send({ success: false, message: 'Question is required' }, 400);
  }

  const key = await apper.getSecret('ANTHROPIC_API_KEY');
  if (!key) {
    return send({ success: false, message: 'Add ANTHROPIC_API_KEY in the app secrets to enable the AI Coach.' }, 400);
  }

  const upstream = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-5-5',
      max_tokens: 400,
      system: 'You are a concise career coach for a software engineer. Answer in 3-5 sentences, use the context given, and end with one concrete next action.',
      messages: [
        {
          role: 'user',
          content: `Context: ${JSON.stringify(context ?? {})}\n\nQuestion: ${String(question).trim()}`,
        },
      ],
    }),
  });

  if (!upstream.ok) {
    return send({ success: false, message: 'AI Coach is unavailable right now' }, 502);
  }

  const data = await upstream.json();
  const reply = (data.content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (!reply) return send({ success: false, message: 'AI Coach returned an empty reply' }, 502);
  return send({ success: true, reply });
});

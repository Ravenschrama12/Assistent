const GEMINI_MODEL = 'gemini-3.5-flash';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json; charset=utf-8',
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: CORS_HEADERS,
  });
}

function sanitizeHeaderTitle(title) {
  return String(title || 'Mijn Assistent')
    .replace(/[^\x20-\x7E]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100) || 'Mijn Assistent';
}

function buildPrompt(type, context, extraPayload = {}) {
  const extraContext = typeof context === 'string' && context.trim()
    ? `\nExtra richting/context: ${context.trim()}`
    : '';

  if (type === 'dayplan') {
    if (typeof context === 'string' && context.trim().length > 40) {
      return context.trim();
    }
    return [
      'Je bent de persoonlijke dag-coach van een hbo-student (tuinbouw/agribusiness + investment banking).',
      'Schrijf in het Nederlands een kort, helder dagplan in spreektaal — alsof je tegen hem praat.',
      '',
      'DOEL:',
      '- Zoveel mogelijk zinvolle voortgang vandaag',
      '- Zonder uitputting: eerst herstel, dan focusblokken van ~25 min',
      '- Duidelijke volgorde: wat eerst, wat daarna, wanneer rust',
      '',
      'REGELS:',
      '- Max 4-6 zinnen of korte opsomming',
      '- Noem concrete tijden en de belangrijkste taken',
      '- Als er lessen zijn: begin daarmee, daarna verplichte rust/eten, daarna studiefocus',
      '- Als het al later is op de dag: focus alleen op wat NOG relevant is',
      '- Geen marketingtaal; gewoon: dit doe je',
      '- Eindig met een zin over het eerstvolgende concrete blok',
      extraContext,
      '',
      'Geef uitsluitend geldige JSON terug (geen markdown-hekjes):',
      '{',
      '  "plan": "Het dagplan in spreektaal (4-6 zinnen of korte bullets).",',
      '  "nextAction": "Een zin: wat je NU of als volgende moet doen.",',
      '  "phonePush": "Max 2 korte zinnen, geschikt als telefoonmelding."',
      '}',
    ].filter(Boolean).join('\n');
  }

  if (type === 'check') {
    const topic = extraPayload.topic || 'Leeronderwerp';
    const userAnswer = extraPayload.answer || '';
    const referencePoints = Array.isArray(extraPayload.referencePoints)
      ? extraPayload.referencePoints.join(' | ')
      : '';

    return [
      'Je bent een kritische, behulpzame studie- en investment-bankingcoach in het Nederlands.',
      `Onderwerp: ${topic}`,
      referencePoints ? `Kernpunten uit de stof: ${referencePoints}` : '',
      `Antwoord van de student: "${userAnswer}"`,
      'Beoordeel kort en concreet wat goed is, wat mist of scherper kan (bijv. ketenlogica, getallen/begrippen of moat/risico), en geef een vervolgvraag.',
      'Geef uitsluitend geldige JSON terug (geen markdown-hekjes) met exact dit schema:',
      '{',
      '  "feedback": "Korte, directe coaching in 2-4 zinnen.",',
      '  "followUp": "Een gerichte vervolgvraag om nog dieper te gaan."',
      '}',
    ].filter(Boolean).join('\n');
  }

  if (type === 'school') {
    return [
      'Schrijf in het Nederlands een nieuw, diepgaand en vloeiend boekhoofdstuk over een tuinbouw- of agribusinessketen.',
      'Koppel praktische teelt-, substraat-, water/EC/pH- of logistieke/KOOP-keuzes uit de keten aan vakinhoudelijke principes.',
      extraContext,
      'Geef uitsluitend geldige JSON terug (geen markdown-hekjes) met exact dit schema:',
      '{',
      '  "title": "Korte pakkende hoofdstuktitel",',
      '  "readTime": "Leestijd: circa 4 min",',
      '  "paragraphs": ["Alinea 1...", "Alinea 2...", "Alinea 3...", "Alinea 4..."],',
      '  "takeaways": ["Kernpunt 1", "Kernpunt 2", "Kernpunt 3"],',
      '  "questions": ["Wat heb je precies gelezen (proces, getallen, keten)?", "Waar is dit goed voor / waar niet?", "Wat kun jij hieruit toepassen?"]',
      '}',
    ].join('\n');
  }

  return [
    'Schrijf in het Nederlands een scherpe en prikkelende sectoranalyse gericht op investment banking en waardeketens.',
    'Kies een interessante marktsector (bijv. energietransitie, halfgeleiders, agro-tech, defensie, gezondheidszorg of logistiek).',
    extraContext,
    'Geef uitsluitend geldige JSON terug (geen markdown-hekjes) met exact dit schema:',
    '{',
    '  "headline": "Kijk eens naar <Sectornaam>",',
    '  "intro": "Korte, heldere introductie van de sector en waardeketen (2-4 zinnen).",',
    '  "why": "Waarom dit relevant is voor analyse/investment banking (concurrentievoordeel/moat, marges, kapitaal of risico\'s, 2-4 zinnen).",',
    '  "questions": ["Wat is hier de sterkste moat of het grootste risico?", "Welk type bedrijf of schakel zou jij als eerste onderzoeken en waarom?", "Wat neem jij hieruit mee in je investment-analyse?"]',
    '}',
  ].join('\n');
}

async function handleNotify(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Ongeldige JSON in notify-verzoek.' }, 400);
  }

  const topic = (typeof body?.topic === 'string' && body.topic.trim())
    ? body.topic.trim()
    : (env.NTFY_TOPIC || '').trim();

  if (!topic) {
    return jsonResponse({ error: 'Geen ntfy-topic opgegeven.' }, 400);
  }

  const title = sanitizeHeaderTitle(body?.title);
  const message = typeof body?.message === 'string' && body.message.trim()
    ? body.message.trim()
    : 'Nieuwe stap klaar in je dagagenda.';

  const ntfyRes = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
    method: 'POST',
    headers: {
      'Title': title,
      'Priority': 'default',
      'Tags': 'bell,books',
    },
    body: message,
  });

  if (!ntfyRes.ok) {
    return jsonResponse({ error: `ntfy gaf HTTP ${ntfyRes.status}` }, 502);
  }

  return jsonResponse({ ok: true, topic }, 200);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === '/notify') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Gebruik POST /notify.' }, 405);
      }
      return handleNotify(request, env);
    }

    if (url.pathname !== '/generate') {
      return jsonResponse(
        { error: `Onbekend pad "${url.pathname}". Gebruik POST /generate.` },
        404
      );
    }

    if (request.method !== 'POST') {
      return jsonResponse(
        { error: `Methode ${request.method} is niet toegestaan. Gebruik POST.` },
        405
      );
    }

    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
      return jsonResponse(
        { error: 'GEMINI_API_KEY ontbreekt in de Worker-secrets. Voeg de secret toe in Cloudflare.' },
        500
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(
        { error: 'Ongeldige JSON in het verzoek aan de Worker.' },
        400
      );
    }

    const type = body?.type;
    if (type !== 'school' && type !== 'sector' && type !== 'check' && type !== 'dayplan') {
      return jsonResponse(
        { error: 'Ongeldig "type". Verwacht "school", "sector", "check" of "dayplan".' },
        400
      );
    }

    const prompt = buildPrompt(type, body?.context, body);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

    try {
      const geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey.trim(),
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: type === 'dayplan' ? 0.55 : 0.75,
          },
        }),
      });

      const rawText = await geminiRes.text();
      let geminiJson = null;
      try {
        geminiJson = rawText ? JSON.parse(rawText) : null;
      } catch {
        geminiJson = null;
      }

      if (!geminiRes.ok) {
        const apiMessage =
          geminiJson?.error?.message ||
          rawText?.slice(0, 300) ||
          `Gemini API gaf HTTP ${geminiRes.status} zonder bericht.`;
        return jsonResponse(
          { error: `Gemini API-fout (${geminiRes.status}): ${apiMessage}` },
          502
        );
      }

      const candidateText =
        geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!candidateText || typeof candidateText !== 'string') {
        const blockReason = geminiJson?.promptFeedback?.blockReason;
        return jsonResponse(
          {
            error: blockReason
              ? `Gemini heeft het verzoek geblokkeerd (${blockReason}).`
              : 'Gemini gaf geen tekstinhoud terug.',
          },
          502
        );
      }

      const cleanedJsonText = candidateText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsedContent;
      try {
        parsedContent = JSON.parse(cleanedJsonText);
      } catch {
        return jsonResponse(
          {
            error: 'Gemini antwoordde met ongeldige JSON-structuur.',
            rawPreview: cleanedJsonText.slice(0, 250),
          },
          502
        );
      }

      return jsonResponse(parsedContent, 200);
    } catch (err) {
      return jsonResponse(
        {
          error: `Netwerk- of verwerkingsfout in Worker: ${err?.message || 'onbekende fout'}`,
        },
        500
      );
    }
  },
};

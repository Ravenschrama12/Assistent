const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const GEMINI_MODEL = "gemini-3.5-flash-lite";

// Vaste schoollessen op basis van de dagagenda (tijden in HH:MM)
const SCHEDULE_LESSONS_BY_ISO = {
  "2026-12-15": [
    { title: "Project Interne Logistiek: Excursie", sub: "Peter van Schie • Extern", start: "08:30", end: "12:00" },
  ],
  "2026-12-16": [
    { title: "Interne logistiek en Kwaliteitsbeheer: HC", sub: "Marinus van Haaften", start: "10:00", end: "11:30" },
    { title: "Project Interne Logistiek: WC", sub: "Peter van Schie", start: "12:00", end: "13:00" },
    { title: "Interne logistiek en Kwaliteitsbeheer: WC", sub: "Peter van Schie", start: "13:00", end: "14:30" },
  ],
  "2026-12-18": [
    { title: "Nederlands extra lessen", sub: "Extra lesblok", start: "08:30", end: "10:00" },
    { title: "Toetsinzage Marketing", sub: "Inzage", start: "10:00", end: "11:00" },
    { title: "Engels 1: WC", sub: "Werkcollege", start: "11:00", end: "12:30" },
    { title: "Bodem, water en bemesting: Practicum", sub: "Practicum", start: "13:00", end: "14:30" },
    { title: "Bodem, water en bemesting: HC", sub: "Hoorcollege", start: "15:00", end: "16:30" },
  ],
  "2027-01-05": [
    { title: "TP individuele gesprekken", sub: "Begeleiding", start: "12:00", end: "13:00" },
    { title: "Bodem, water en bemesting: HC", sub: "Hoorcollege", start: "14:00", end: "15:30" },
    { title: "Interne logistiek en Kwaliteitsbeheer: HC", sub: "Hoorcollege", start: "15:30", end: "17:00" },
    { title: "TP individuele gesprekken", sub: "Begeleiding", start: "17:00", end: "18:00" },
  ],
  "2027-01-06": [
    { title: "Bodem, water en bemesting: HC", sub: "Hoorcollege", start: "09:30", end: "11:00" },
    { title: "Interne logistiek en Kwaliteitsbeheer: WC", sub: "Werkcollege", start: "11:00", end: "12:30" },
    { title: "Project Interne Logistiek: WC", sub: "Werkcollege", start: "13:00", end: "14:00" },
  ],
  "2027-01-07": [
    { title: "TP individuele gesprekken", sub: "Begeleiding", start: "11:00", end: "13:00" },
    { title: "Bodem, water en bemesting: Practicum", sub: "Practicum", start: "13:30", end: "15:00" },
    { title: "Engels 1: WC", sub: "Werkcollege", start: "15:30", end: "17:30" },
  ],
  "2027-01-11": [
    { title: "Toets: Interne logistiek & Kwaliteitsbeheer", sub: "Schriftelijke toets", start: "12:00", end: "14:00" },
  ],
  "2027-01-14": [
    { title: "Engels 1: Hogeschooltaaltoets (BYOD)", sub: "Toets op eigen laptop", start: "12:00", end: "14:00" },
  ],
  "2027-01-15": [
    { title: "Toets: Bodem, water en bemesting (BYOD)", sub: "Toets • 100 punten", start: "12:00", end: "14:00" },
  ],
  "2027-01-18": [
    { title: "Engels 1: Presentaties / Gesprekken", sub: "Mondeling", start: "13:00", end: "16:30" },
  ],
  "2027-01-19": [
    { title: "Engels 1: Presentaties / Gesprekken", sub: "Mondeling", start: "09:00", end: "12:30" },
    { title: "Project Teelt: Introductie", sub: "Nieuw project", start: "13:00", end: "14:30" },
    { title: "Bodem, water en bemesting: Practicum Inhaal", sub: "Inhaalmoment", start: "14:30", end: "15:30" },
  ],
  "2027-01-20": [
    { title: "Project Interne Logistiek: Presentaties", sub: "Eindpresentatie", start: "10:00", end: "13:30" },
    { title: "Symposium trends & Innoveren", sub: "Symposium", start: "14:00", end: "17:00" },
  ],
  "2027-01-22": [
    { title: "Engels 1: Presentaties / Gesprekken", sub: "Sessie 1", start: "08:30", end: "11:00" },
    { title: "Engels 1: Presentaties / Gesprekken", sub: "Sessie 2", start: "11:30", end: "14:00" },
    { title: "Engels 1: Presentaties / Gesprekken", sub: "Sessie 3", start: "15:00", end: "17:30" },
  ],
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

function parseJsonLoose(rawText) {
  const cleaned = String(rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Kon geen geldige JSON uit het Gemini-antwoord halen.");
  }
}

async function callGeminiJson(apiKey, prompt) {
  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.65,
        maxOutputTokens: 1024,
        responseMimeType: "application/json",
      },
    }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error?.message || `Gemini HTTP ${res.status}`);
  }

  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return parseJsonLoose(text);
}

async function sendNtfy(topic, title, message) {
  const cleanTopic = String(topic || "").trim();
  if (!cleanTopic) {
    throw new Error("Geen ntfy-topic opgegeven.");
  }

  const url = `https://ntfy.sh/${encodeURIComponent(cleanTopic)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Title: String(title || "Mijn Assistent").replace(/[^\x20-\x7E]/g, "-").slice(0, 120),
      Priority: "default",
    },
    body: String(message || "").slice(0, 1500),
  });

  if (!res.ok) {
    throw new Error(`ntfy HTTP ${res.status}`);
  }
}

function toMins(hhmm) {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return h * 60 + m;
}

function toHHMM(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function getAmsterdamNowParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt
      .formatToParts(date)
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value])
  );
  const iso = `${parts.year}-${parts.month}-${parts.day}`;
  const currentMins = Number(parts.hour) * 60 + Number(parts.minute);
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekday = weekdayMap[parts.weekday] ?? date.getUTCDay();
  return { iso, currentMins, hhmm: toHHMM(currentMins), weekday };
}

function buildScheduledBlocksForDate(iso, weekday) {
  const isWeekend = weekday === 0 || weekday === 6;
  if (isWeekend) return [];

  const lessons = SCHEDULE_LESSONS_BY_ISO[iso] || [];
  const isFootballDay = weekday === 2 || weekday === 4;
  const blocks = [];
  let lastEnd = 12 * 60;

  if (lessons.length > 0) {
    for (const l of lessons) {
      lastEnd = Math.max(lastEnd, toMins(l.end));
      blocks.push({
        title: l.title,
        sub: l.sub,
        startMins: toMins(l.start),
        endMins: toMins(l.end),
        start: l.start,
        end: l.end,
      });
    }
  } else {
    lastEnd = 17 * 60;
    blocks.push({
      title: "Werk",
      sub: "Vaste werkdag",
      startMins: 360,
      endMins: 1020,
      start: "06:00",
      end: "17:00",
    });
  }

  const breakStart = lastEnd;
  const breakEnd = breakStart + 45;
  blocks.push({
    title: "Rust & opladen (45 min)",
    sub: "Eten, lopen, even niks",
    startMins: breakStart,
    endMins: breakEnd,
    start: toHHMM(breakStart),
    end: toHHMM(breakEnd),
  });

  let cursor = breakEnd;
  const studyItems = [
    { title: "Focusblok 1 — Leerdoel & samenvatting", sub: "25 min gerichte verdieping" },
    { title: "Micro-pauze (8 min)", sub: "Even strekken en water" },
    { title: "Focusblok 2 — Keten / Sector / Toetsvragen", sub: "25 min actief oefenen" },
  ];

  for (const item of studyItems) {
    const dur = item.title.startsWith("Micro-pauze") ? 8 : 25;
    if (isFootballDay && cursor + dur > 19 * 60) break;
    blocks.push({
      title: item.title,
      sub: item.sub,
      startMins: cursor,
      endMins: cursor + dur,
      start: toHHMM(cursor),
      end: toHHMM(cursor + dur),
    });
    cursor += dur;
  }

  if (isFootballDay) {
    blocks.push({
      title: "Voetbal",
      sub: "Vaste trainings- / wedstrijdavond",
      startMins: 19 * 60,
      endMins: 23 * 60,
      start: "19:00",
      end: "23:00",
    });
  }

  return blocks;
}

async function handleGenerate(request, env) {
  if (!env.GEMINI_API_KEY) {
    return jsonResponse(
      { error: "GEMINI_API_KEY ontbreekt in Runtime variables and secrets." },
      500
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Ongeldige JSON in verzoek." }, 400);
  }

  const type = body?.type || "school";
  const context = String(body?.context || "").trim();

  if (type === "dayplan") {
    const prompt = context || "Maak een kort dagplan in het Nederlands.";
    const parsed = await callGeminiJson(env.GEMINI_API_KEY, prompt);
    return jsonResponse(parsed);
  }

  if (type === "check") {
    const topic = String(body?.topic || "Onderwerp");
    const answer = String(body?.answer || "");
    const refPoints = Array.isArray(body?.referencePoints)
      ? body.referencePoints.join(" | ")
      : "";
    const prompt = [
      "Je bent een scherpe, behulpzame studiecoach in het Nederlands.",
      `Onderwerp: ${topic}`,
      refPoints ? `Kernpunten: ${refPoints}` : "",
      `Antwoord van de student: ${answer}`,
      "Geef uitsluitend geldige JSON terug:",
      '{"feedback":"Korte, eerlijke terugkoppeling (2-4 zinnen) wat goed is en wat scherper kan.","followUp":"Eén gerichte vervolgvraag om verder te verdiepen."}',
    ]
      .filter(Boolean)
      .join("\n");
    const parsed = await callGeminiJson(env.GEMINI_API_KEY, prompt);
    return jsonResponse(parsed);
  }

  if (type === "sector") {
    const prompt = [
      "Schrijf in het Nederlands een beknopte, scherpe sectoranalyse voor een student met interesse in investment banking.",
      context ? `Focus: ${context}` : "",
      "Geef uitsluitend geldige JSON terug:",
      '{"headline":"Kijk eens naar <Sectornaam>","intro":"2-3 zinnen over hoe de sector en waardeketen werken.","why":"2-3 zinnen waarom dit interessant is voor analyse (moats, marges, risico\'s).","questions":["Vraag 1","Vraag 2","Vraag 3"]}',
    ]
      .filter(Boolean)
      .join("\n");
    const parsed = await callGeminiJson(env.GEMINI_API_KEY, prompt);
    return jsonResponse(parsed);
  }

  // school (default)
  const prompt = [
    "Schrijf in het Nederlands een boeiend, beknopt hoofdstuk (3 alinea's) voor een hbo-student.",
    context
      ? `Focus: ${context}`
      : "Focus: tuinbouw, agribusiness, logistiek of plant/bodem.",
    "Geef uitsluitend geldige JSON terug:",
    '{"title":"Titel van het hoofdstuk","readTime":"Leestijd: circa 3 min","paragraphs":["Alinea 1...","Alinea 2...","Alinea 3..."],"takeaways":["Kernpunt 1","Kernpunt 2","Kernpunt 3"],"questions":["Terugkoppelvraag 1","Terugkoppelvraag 2","Terugkoppelvraag 3"]}',
  ]
    .filter(Boolean)
    .join("\n");
  const parsed = await callGeminiJson(env.GEMINI_API_KEY, prompt);
  return jsonResponse(parsed);
}

async function handleNotify(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Ongeldige JSON in verzoek." }, 400);
  }

  const topic = String(body?.topic || env.NTFY_TOPIC || "").trim();
  const title = String(body?.title || "Mijn Assistent").trim();
  const message = String(body?.message || "").trim();

  if (!topic) {
    return jsonResponse({ error: "Geen ntfy-topic opgegeven." }, 400);
  }
  if (!message) {
    return jsonResponse({ error: "Geen berichttekst opgegeven." }, 400);
  }

  await sendNtfy(topic, title, message);
  return jsonResponse({ ok: true, topic });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/generate") {
      if (request.method !== "POST") {
        return jsonResponse(
          { error: `Methode ${request.method} is niet toegestaan op /generate.` },
          405
        );
      }
      try {
        return await handleGenerate(request, env);
      } catch (err) {
        return jsonResponse(
          { error: err?.message || "Onbekende fout bij genereren." },
          500
        );
      }
    }

    if (path === "/notify") {
      if (request.method !== "POST") {
        return jsonResponse(
          { error: `Methode ${request.method} is niet toegestaan op /notify.` },
          405
        );
      }
      try {
        return await handleNotify(request, env);
      } catch (err) {
        return jsonResponse(
          { error: err?.message || "Onbekende fout bij /notify." },
          500
        );
      }
    }

    return jsonResponse({
      ok: true,
      service: "assistant-worker",
      endpoints: ["/generate", "/notify"],
    });
  },

  async scheduled(event, env, ctx) {
    const topic = String(env.NTFY_TOPIC || "").trim();
    if (!topic) return;

    const now = getAmsterdamNowParts(new Date(event.scheduledTime || Date.now()));
    const blocks = buildScheduledBlocksForDate(now.iso, now.weekday);
    if (!blocks.length) return;

    // Venster 1..10 min voor aanvang voorkomt dubbele meldingen bij een 10-minuten cron
    const upcoming = blocks.find((b) => {
      const diff = b.startMins - now.currentMins;
      return diff >= 1 && diff <= 10;
    });

    if (upcoming) {
      const minsUntil = upcoming.startMins - now.currentMins;
      ctx.waitUntil(
        sendNtfy(
          topic,
          `Over ${minsUntil} min: ${upcoming.title}`,
          `${upcoming.start}-${upcoming.end} - ${upcoming.sub}`
        )
      );
    }
  },
};
